"""Password hashing and JWT token helpers."""

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
from typing import Any

import jwt

from app.config import get_settings

PBKDF2_ITERATIONS = 120_000


def hash_password(password: str) -> str:
    """Hash a plain-text password using PBKDF2-HMAC-SHA256 with a random salt."""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${dk.hex()}"


def verify_password(plain_password: str, stored_hash: str) -> bool:
    """Verify a plain-text password against a stored PBKDF2 hash."""
    try:
        algorithm, iterations_str, salt, expected_hex = stored_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iterations_str)
    except ValueError:
        return False

    dk = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt.encode("utf-8"), iterations)
    return hmac.compare_digest(dk.hex(), expected_hex)


def create_access_token(subject: str, extra_claims: dict[str, Any] | None = None) -> str:
    """Create a signed JWT access token."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload: dict[str, Any] = {
        "sub": subject,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token."""
    settings = get_settings()
    return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])


def generate_otp_code() -> str:
    """Generate a cryptographically secure 6-digit numeric OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp_code(email: str, purpose: str, otp: str) -> str:
    """Compute a keyed HMAC-SHA256 digest of an OTP scoped to normalized email and purpose."""
    settings = get_settings()
    message = f"{email.strip().lower()}:{purpose}:{otp.strip()}".encode("utf-8")
    return hmac.new(settings.jwt_secret_key.encode("utf-8"), message, hashlib.sha256).hexdigest()


def verify_otp_code(email: str, purpose: str, otp: str, stored_hash: str) -> bool:
    """Constant-time verification of a user-submitted OTP against its stored digest."""
    candidate = hash_otp_code(email, purpose, otp)
    return hmac.compare_digest(candidate, stored_hash)


def generate_reset_token() -> str:
    """Generate a cryptographically secure single-use password reset token."""
    return secrets.token_urlsafe(32)


def hash_reset_token(token: str) -> str:
    """Compute a keyed SHA-256 digest for storing single-use password reset tokens."""
    settings = get_settings()
    return hmac.new(
        settings.jwt_secret_key.encode("utf-8"),
        token.strip().encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def verify_reset_token(token: str, stored_hash: str) -> bool:
    """Constant-time comparison for a password recovery reset token."""
    return hmac.compare_digest(hash_reset_token(token), stored_hash)
