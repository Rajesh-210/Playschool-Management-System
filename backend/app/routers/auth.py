"""Authentication, Email OTP Login, Password Recovery & Auth Policy routes."""

from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import time

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_roles
from app.config import get_settings
from app.database import get_db
from app.models import AuthAuditLog, AuthSettings, EmailOtp, HomepageConfig, User
from app.schemas import (
    AuthAuditLogOut,
    AuthPolicyAdminOut,
    AuthPolicyPublicOut,
    AuthPolicyUpdate,
    ChangePasswordRequest,
    ForgotPasswordResetPayload,
    ForgotPasswordVerifyOtpPayload,
    ForgotPasswordVerifyOtpResponse,
    LoginRequest,
    OtpPurpose,
    OtpRequestPayload,
    OtpRequestResponse,
    OtpVerifyLoginPayload,
    TokenResponse,
    UserOut,
)
from app.security import (
    create_access_token,
    generate_otp_code,
    generate_reset_token,
    hash_otp_code,
    hash_password,
    hash_reset_token,
    verify_otp_code,
    verify_password,
    verify_reset_token,
)
from app.services.email_service import EmailDeliveryError, is_smtp_configured, send_otp_email

router = APIRouter(prefix="/auth", tags=["Authentication"])

RATE_LIMIT_MAX_ATTEMPTS = 60
RATE_LIMIT_WINDOW_SECONDS = 60
RESET_TOKEN_EXPIRY_MINUTES = 10
GENERIC_OTP_REQUEST_MESSAGE = (
    "If an active account is registered with this email, a 6-digit verification code has been sent."
)

_login_attempts: dict[str, deque[float]] = defaultdict(deque)
_otp_ip_requests: dict[str, deque[float]] = defaultdict(deque)
_otp_ip_verifies: dict[str, deque[float]] = defaultdict(deque)
_otp_resend_history: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded[:64]
    return request.client.host if request.client else "unknown"


def _check_sliding_limit(
    store: dict,
    key,
    max_hits: int,
    window_seconds: int,
    detail: str,
) -> None:
    now = time.monotonic()
    bucket = store[key]
    while bucket and now - bucket[0] > window_seconds:
        bucket.popleft()
    if len(bucket) >= max_hits:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=detail)
    bucket.append(now)


def _check_account_resend_limit(
    normalized_email: str,
    purpose: OtpPurpose,
    cooldown_seconds: int,
    max_resends: int,
    window_minutes: int,
) -> None:
    """Enforce cooldown & window cap uniformly for every email to prevent user enumeration."""
    now = time.monotonic()
    key = (normalized_email, purpose)
    bucket = _otp_resend_history[key]
    window_seconds = window_minutes * 60
    while bucket and now - bucket[0] > window_seconds:
        bucket.popleft()

    if bucket:
        elapsed = now - bucket[-1]
        if elapsed < cooldown_seconds:
            remaining = max(1, int(cooldown_seconds - elapsed + 0.99))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {remaining}s before requesting another verification code.",
            )

    if len(bucket) >= max_resends:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum OTP request limit reached for this account. Please try again later.",
        )

    bucket.append(now)


def ensure_auth_settings(db: Session) -> AuthSettings:
    """Return singleton OTP & authentication policy settings, initializing defaults if absent."""
    cfg = db.get(AuthSettings, 1)
    if cfg is not None:
        return cfg
    cfg = AuthSettings(
        id=1,
        enable_email_otp_login=True,
        enable_otp_password_reset=True,
        otp_expiry_minutes=5,
        resend_cooldown_seconds=60,
        max_verification_attempts=5,
        max_resend_requests_per_window=5,
        resend_window_minutes=15,
    )
    db.add(cfg)
    db.flush()
    return cfg


def _get_school_branding(db: Session) -> tuple[str, str]:
    """Fetch live school name & logo URL dynamically from School Settings."""
    hp = db.get(HomepageConfig, 1)
    if hp is not None:
        return hp.school_name, hp.logo_url
    return get_settings().app_name, "/edu-vedha-logo.png"


def _record_audit(
    db: Session,
    *,
    user_id: int | None,
    email: str,
    event_type: str,
    purpose: str,
    success: bool,
    ip_address: str,
    detail: str,
) -> None:
    """Persist a non-sensitive authentication audit event."""
    db.add(
        AuthAuditLog(
            user_id=user_id,
            email=email[:180],
            event_type=event_type[:60],
            purpose=purpose[:30],
            success=success,
            ip_address=ip_address[:64],
            detail=detail[:255],
        )
    )


def _issue_token_for_user(user: User) -> TokenResponse:
    token = create_access_token(
        subject=str(user.id),
        extra_claims={
            "role": user.role,
            "email": user.email,
            "tv": user.token_version,
        },
    )
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


def _verify_otp_challenge(
    db: Session,
    *,
    normalized_email: str,
    otp_code: str,
    purpose: OtpPurpose,
    ip_address: str,
) -> tuple[User, EmailOtp]:
    """Validate an active OTP for exact email & purpose with attempt tracking and reuse prevention."""
    user = db.scalar(select(User).where(User.email == normalized_email))
    otp_row = db.scalar(
        select(EmailOtp)
        .where(EmailOtp.email == normalized_email, EmailOtp.purpose == purpose)
        .order_by(EmailOtp.id.desc())
    )

    if not user or not otp_row:
        _record_audit(
            db,
            user_id=user.id if user else None,
            email=normalized_email,
            event_type="OTP_VERIFY_FAILED",
            purpose=purpose,
            success=False,
            ip_address=ip_address,
            detail="No matching active verification challenge",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification code.",
        )

    if otp_row.verified_at is not None:
        _record_audit(
            db,
            user_id=user.id,
            email=normalized_email,
            event_type="OTP_REUSE_BLOCKED",
            purpose=purpose,
            success=False,
            ip_address=ip_address,
            detail="Blocked attempt to reuse a verified OTP",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This verification code has already been used. Please request a new code.",
        )

    if otp_row.attempts >= otp_row.max_attempts:
        if otp_row.invalidated_at is None:
            otp_row.invalidated_at = _utc_now()
        _record_audit(
            db,
            user_id=user.id,
            email=normalized_email,
            event_type="OTP_ATTEMPTS_EXHAUSTED",
            purpose=purpose,
            success=False,
            ip_address=ip_address,
            detail="OTP rejected after exceeding maximum attempts",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum verification attempts exceeded. Please request a new verification code.",
        )

    if otp_row.invalidated_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification code.",
        )

    now = _utc_now()
    if _as_utc(otp_row.expires_at) <= now:
        otp_row.invalidated_at = now
        _record_audit(
            db,
            user_id=user.id,
            email=normalized_email,
            event_type="OTP_EXPIRED",
            purpose=purpose,
            success=False,
            ip_address=ip_address,
            detail="Verification code expired before verification",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please request a new code.",
        )

    if not verify_otp_code(normalized_email, purpose, otp_code, otp_row.otp_hash):
        otp_row.attempts += 1
        remaining = max(0, otp_row.max_attempts - otp_row.attempts)
        if remaining == 0:
            otp_row.invalidated_at = now
        _record_audit(
            db,
            user_id=user.id,
            email=normalized_email,
            event_type="OTP_VERIFY_FAILED",
            purpose=purpose,
            success=False,
            ip_address=ip_address,
            detail=f"Incorrect OTP submitted ({otp_row.attempts}/{otp_row.max_attempts} attempts)",
        )
        db.commit()
        if remaining == 0:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Maximum verification attempts exceeded. Please request a new verification code.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid verification code. {remaining} attempt(s) remaining.",
        )

    if not user.is_active:
        otp_row.invalidated_at = now
        _record_audit(
            db,
            user_id=user.id,
            email=normalized_email,
            event_type="OTP_BLOCKED_INACTIVE",
            purpose=purpose,
            success=False,
            ip_address=ip_address,
            detail="Inactive account blocked during OTP verification",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    otp_row.verified_at = now
    return user, otp_row


@router.get("/policy", response_model=AuthPolicyPublicOut)
def get_public_auth_policy(db: Session = Depends(get_db)) -> AuthPolicyPublicOut:
    """Expose non-sensitive OTP capability flags and timers to the Login page."""
    cfg = ensure_auth_settings(db)
    db.commit()
    return AuthPolicyPublicOut(
        enable_email_otp_login=cfg.enable_email_otp_login,
        enable_otp_password_reset=cfg.enable_otp_password_reset,
        otp_expiry_minutes=cfg.otp_expiry_minutes,
        resend_cooldown_seconds=cfg.resend_cooldown_seconds,
        max_verification_attempts=cfg.max_verification_attempts,
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate a user by email and password and return a JWT token."""
    client_ip = _client_ip(request)
    _check_sliding_limit(
        _login_attempts,
        client_ip,
        RATE_LIMIT_MAX_ATTEMPTS,
        RATE_LIMIT_WINDOW_SECONDS,
        "Too many login attempts. Please wait a minute and try again.",
    )

    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if not user or not verify_password(payload.password, user.password_hash):
        _record_audit(
            db,
            user_id=user.id if user else None,
            email=normalized_email,
            event_type="PASSWORD_LOGIN_FAILED",
            purpose="login",
            success=False,
            ip_address=client_ip,
            detail="Incorrect email or password",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    if not user.is_active:
        _record_audit(
            db,
            user_id=user.id,
            email=normalized_email,
            event_type="PASSWORD_LOGIN_BLOCKED",
            purpose="login",
            success=False,
            ip_address=client_ip,
            detail="User account is inactive",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    _record_audit(
        db,
        user_id=user.id,
        email=normalized_email,
        event_type="PASSWORD_LOGIN_SUCCESS",
        purpose="login",
        success=True,
        ip_address=client_ip,
        detail=f"Password login succeeded ({user.role})",
    )
    db.commit()
    return _issue_token_for_user(user)


@router.post("/otp/request", response_model=OtpRequestResponse)
def request_email_otp(
    payload: OtpRequestPayload,
    request: Request,
    db: Session = Depends(get_db),
) -> OtpRequestResponse:
    """Generate and email a 6-digit OTP without revealing whether an email is registered."""
    client_ip = _client_ip(request)
    _check_sliding_limit(
        _otp_ip_requests,
        client_ip,
        RATE_LIMIT_MAX_ATTEMPTS,
        RATE_LIMIT_WINDOW_SECONDS,
        "Too many verification code requests from this IP. Please wait a minute and try again.",
    )

    cfg = ensure_auth_settings(db)
    if payload.purpose == "login" and not cfg.enable_email_otp_login:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email OTP sign-in is currently disabled by the administrator.",
        )
    if payload.purpose == "password_reset" and not cfg.enable_otp_password_reset:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="OTP-based password recovery is currently disabled by the administrator.",
        )

    normalized_email = payload.email
    _check_account_resend_limit(
        normalized_email=normalized_email,
        purpose=payload.purpose,
        cooldown_seconds=cfg.resend_cooldown_seconds,
        max_resends=cfg.max_resend_requests_per_window,
        window_minutes=cfg.resend_window_minutes,
    )

    user = db.scalar(select(User).where(User.email == normalized_email))
    if not user or not user.is_active:
        _record_audit(
            db,
            user_id=user.id if user else None,
            email=normalized_email,
            event_type="OTP_REQUEST_IGNORED",
            purpose=payload.purpose,
            success=False,
            ip_address=client_ip,
            detail="OTP request suppressed for unregistered or inactive email",
        )
        db.commit()
        return OtpRequestResponse(
            message=GENERIC_OTP_REQUEST_MESSAGE,
            cooldown_seconds=cfg.resend_cooldown_seconds,
            expires_in_minutes=cfg.otp_expiry_minutes,
        )

    now = _utc_now()
    prior_otps = db.scalars(
        select(EmailOtp).where(
            EmailOtp.user_id == user.id,
            EmailOtp.purpose == payload.purpose,
            EmailOtp.invalidated_at.is_(None),
        )
    ).all()
    for prev in prior_otps:
        prev.invalidated_at = now

    otp_code = generate_otp_code()
    otp_record = EmailOtp(
        user_id=user.id,
        email=normalized_email,
        otp_hash=hash_otp_code(normalized_email, payload.purpose, otp_code),
        purpose=payload.purpose,
        expires_at=now + timedelta(minutes=cfg.otp_expiry_minutes),
        attempts=0,
        max_attempts=cfg.max_verification_attempts,
        request_ip=client_ip,
    )
    db.add(otp_record)

    school_name, logo_url = _get_school_branding(db)
    try:
        send_otp_email(
            to_email=normalized_email,
            otp=otp_code,
            school_name=school_name,
            logo_url=logo_url,
            expiry_minutes=cfg.otp_expiry_minutes,
            purpose=payload.purpose,
        )
    except EmailDeliveryError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    _record_audit(
        db,
        user_id=user.id,
        email=normalized_email,
        event_type="OTP_REQUESTED",
        purpose=payload.purpose,
        success=True,
        ip_address=client_ip,
        detail=f"Issued 6-digit {payload.purpose} OTP ({user.role})",
    )
    db.commit()

    return OtpRequestResponse(
        message=GENERIC_OTP_REQUEST_MESSAGE,
        cooldown_seconds=cfg.resend_cooldown_seconds,
        expires_in_minutes=cfg.otp_expiry_minutes,
    )


@router.post("/otp/verify-login", response_model=TokenResponse)
def verify_otp_login(
    payload: OtpVerifyLoginPayload,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Verify a 6-digit login OTP and return a role-bound JWT session."""
    client_ip = _client_ip(request)
    _check_sliding_limit(
        _otp_ip_verifies,
        client_ip,
        RATE_LIMIT_MAX_ATTEMPTS,
        RATE_LIMIT_WINDOW_SECONDS,
        "Too many OTP verification attempts. Please wait a minute and try again.",
    )

    cfg = ensure_auth_settings(db)
    if not cfg.enable_email_otp_login:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email OTP sign-in is currently disabled by the administrator.",
        )

    user, otp_row = _verify_otp_challenge(
        db,
        normalized_email=payload.email,
        otp_code=payload.otp,
        purpose="login",
        ip_address=client_ip,
    )
    otp_row.invalidated_at = _utc_now()
    _record_audit(
        db,
        user_id=user.id,
        email=user.email,
        event_type="OTP_VERIFIED_LOGIN",
        purpose="login",
        success=True,
        ip_address=client_ip,
        detail=f"Email OTP login succeeded ({user.role})",
    )
    db.commit()
    return _issue_token_for_user(user)


@router.post("/forgot-password/verify-otp", response_model=ForgotPasswordVerifyOtpResponse)
def verify_forgot_password_otp(
    payload: ForgotPasswordVerifyOtpPayload,
    request: Request,
    db: Session = Depends(get_db),
) -> ForgotPasswordVerifyOtpResponse:
    """Verify a 6-digit password reset OTP and issue a short-lived single-use reset token."""
    client_ip = _client_ip(request)
    _check_sliding_limit(
        _otp_ip_verifies,
        client_ip,
        RATE_LIMIT_MAX_ATTEMPTS,
        RATE_LIMIT_WINDOW_SECONDS,
        "Too many OTP verification attempts. Please wait a minute and try again.",
    )

    cfg = ensure_auth_settings(db)
    if not cfg.enable_otp_password_reset:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="OTP-based password recovery is currently disabled by the administrator.",
        )

    user, otp_row = _verify_otp_challenge(
        db,
        normalized_email=payload.email,
        otp_code=payload.otp,
        purpose="password_reset",
        ip_address=client_ip,
    )
    reset_token = generate_reset_token()
    otp_row.reset_token_hash = hash_reset_token(reset_token)
    otp_row.reset_token_expires_at = _utc_now() + timedelta(minutes=RESET_TOKEN_EXPIRY_MINUTES)
    otp_row.reset_token_used_at = None

    _record_audit(
        db,
        user_id=user.id,
        email=user.email,
        event_type="OTP_VERIFIED_RESET",
        purpose="password_reset",
        success=True,
        ip_address=client_ip,
        detail="Password recovery OTP verified; single-use reset token issued",
    )
    db.commit()

    return ForgotPasswordVerifyOtpResponse(
        message="Verification code confirmed. You may now set your new password.",
        reset_token=reset_token,
        expires_in_minutes=RESET_TOKEN_EXPIRY_MINUTES,
    )


@router.post("/forgot-password/reset")
def complete_forgot_password_reset(
    payload: ForgotPasswordResetPayload,
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Verify server-issued reset token, set new password, and invalidate existing sessions."""
    client_ip = _client_ip(request)
    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirm password do not match.",
        )

    cfg = ensure_auth_settings(db)
    if not cfg.enable_otp_password_reset:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="OTP-based password recovery is currently disabled by the administrator.",
        )

    user = db.scalar(select(User).where(User.email == payload.email))
    otp_row = db.scalar(
        select(EmailOtp)
        .where(
            EmailOtp.email == payload.email,
            EmailOtp.purpose == "password_reset",
            EmailOtp.verified_at.is_not(None),
        )
        .order_by(EmailOtp.id.desc())
    )

    if (
        not user
        or not otp_row
        or not otp_row.reset_token_hash
        or otp_row.reset_token_used_at is not None
        or otp_row.invalidated_at is not None
        or not otp_row.reset_token_expires_at
        or _as_utc(otp_row.reset_token_expires_at) <= _utc_now()
        or not verify_reset_token(payload.reset_token, otp_row.reset_token_hash)
    ):
        _record_audit(
            db,
            user_id=user.id if user else None,
            email=payload.email,
            event_type="PASSWORD_RESET_FAILED",
            purpose="password_reset",
            success=False,
            ip_address=client_ip,
            detail="Invalid, expired, or already-used reset verification token",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset session is invalid or expired. Please verify a new OTP.",
        )

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive")

    now = _utc_now()
    user.password_hash = hash_password(payload.new_password)
    user.token_version += 1
    otp_row.reset_token_used_at = now
    otp_row.invalidated_at = now

    _record_audit(
        db,
        user_id=user.id,
        email=user.email,
        event_type="PASSWORD_RESET_SUCCESS",
        purpose="password_reset",
        success=True,
        ip_address=client_ip,
        detail="Password reset via Email OTP; prior sessions invalidated",
    )
    db.commit()
    return {"message": "Password reset successfully. Please sign in with your new password."}


@router.get("/me", response_model=UserOut)
def read_me(current_user: User = Depends(get_current_user)) -> UserOut:
    """Return the currently authenticated user profile."""
    return UserOut.model_validate(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Allow an authenticated user to change their own password using current password."""
    if payload.confirm_password is not None and payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirm password do not match.",
        )
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    current_user.password_hash = hash_password(payload.new_password)
    _record_audit(
        db,
        user_id=current_user.id,
        email=current_user.email,
        event_type="PASSWORD_CHANGED",
        purpose="password_change",
        success=True,
        ip_address=_client_ip(request),
        detail=f"Password updated by user ({current_user.role})",
    )
    db.commit()
    return {"message": "Password updated successfully"}


@router.get("/admin/settings", response_model=AuthPolicyAdminOut)
def get_admin_auth_settings(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> AuthPolicyAdminOut:
    """Return OTP & authentication policy settings for Admin configuration (no SMTP secrets)."""
    cfg = ensure_auth_settings(db)
    db.commit()
    db.refresh(cfg)
    settings = get_settings()
    return AuthPolicyAdminOut(
        id=cfg.id,
        enable_email_otp_login=cfg.enable_email_otp_login,
        enable_otp_password_reset=cfg.enable_otp_password_reset,
        otp_expiry_minutes=cfg.otp_expiry_minutes,
        resend_cooldown_seconds=cfg.resend_cooldown_seconds,
        max_verification_attempts=cfg.max_verification_attempts,
        max_resend_requests_per_window=cfg.max_resend_requests_per_window,
        resend_window_minutes=cfg.resend_window_minutes,
        smtp_configured=is_smtp_configured(settings),
        updated_at=cfg.updated_at,
    )


@router.put("/admin/settings", response_model=AuthPolicyAdminOut)
def update_admin_auth_settings(
    payload: AuthPolicyUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN")),
) -> AuthPolicyAdminOut:
    """Update OTP & authentication policy settings (ADMIN only)."""
    cfg = ensure_auth_settings(db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(cfg, field, value)
    cfg.updated_by = current_user.id

    _record_audit(
        db,
        user_id=current_user.id,
        email=current_user.email,
        event_type="AUTH_SETTINGS_UPDATED",
        purpose="settings",
        success=True,
        ip_address=_client_ip(request),
        detail="Admin updated Email OTP policy configuration",
    )
    db.commit()
    db.refresh(cfg)
    settings = get_settings()
    return AuthPolicyAdminOut(
        id=cfg.id,
        enable_email_otp_login=cfg.enable_email_otp_login,
        enable_otp_password_reset=cfg.enable_otp_password_reset,
        otp_expiry_minutes=cfg.otp_expiry_minutes,
        resend_cooldown_seconds=cfg.resend_cooldown_seconds,
        max_verification_attempts=cfg.max_verification_attempts,
        max_resend_requests_per_window=cfg.max_resend_requests_per_window,
        resend_window_minutes=cfg.resend_window_minutes,
        smtp_configured=is_smtp_configured(settings),
        updated_at=cfg.updated_at,
    )


@router.get("/admin/audit-logs", response_model=list[AuthAuditLogOut])
def list_auth_audit_logs(
    limit: int = Query(default=40, ge=1, le=200),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[AuthAuditLogOut]:
    """Return recent non-sensitive authentication audit events (ADMIN only)."""
    rows = db.scalars(
        select(AuthAuditLog).order_by(AuthAuditLog.id.desc()).limit(limit)
    ).all()
    return [AuthAuditLogOut.model_validate(row) for row in rows]
