"""Provider-agnostic transactional email service with Gmail SMTP implementation."""

from __future__ import annotations

from email.mime.image import MIMEImage
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
import html
import logging
from pathlib import Path
import smtplib
import ssl
from typing import Protocol

from app.config import Settings, get_settings

logger = logging.getLogger(__name__)

EMAIL_VERIFICATION_SUBJECT = "Your School Account Verification Code"
_PLACEHOLDER_USERS = {"", "your-email@gmail.com"}
_PLACEHOLDER_PASSWORDS = {"", "your-google-app-password"}


class EmailDeliveryError(Exception):
    """Raised when an external email provider fails to deliver a message."""


class EmailProvider(Protocol):
    """Interface for pluggable email providers (SMTP now; SES/SendGrid/Resend later)."""

    def send(
        self,
        *,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str,
        inline_images: dict[str, tuple[bytes, str]] | None = None,
    ) -> None:
        """Send an email message."""


def is_smtp_configured(settings: Settings) -> bool:
    """Return True when real SMTP host, username, and app password are present."""
    return (
        bool(settings.smtp_host.strip())
        and settings.smtp_user.strip().lower() not in _PLACEHOLDER_USERS
        and settings.resolved_smtp_password.strip() not in _PLACEHOLDER_PASSWORDS
    )


class SmtpEmailProvider:
    """SMTP email provider supporting STARTTLS (587) and implicit SSL (465)."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def send(
        self,
        *,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str,
        inline_images: dict[str, tuple[bytes, str]] | None = None,
    ) -> None:
        from_addr = (self.settings.smtp_from or self.settings.smtp_user).strip()
        alt = MIMEMultipart("alternative")
        alt.attach(MIMEText(text_body, "plain", "utf-8"))
        alt.attach(MIMEText(html_body, "html", "utf-8"))

        if inline_images:
            root = MIMEMultipart("related")
            root.attach(alt)
            for cid, (payload, subtype) in inline_images.items():
                img = MIMEImage(payload, _subtype=subtype)
                img.add_header("Content-ID", f"<{cid}>")
                img.add_header("Content-Disposition", "inline", filename=f"{cid}.{subtype}")
                root.attach(img)
        else:
            root = alt

        root["Subject"] = subject
        root["From"] = from_addr
        root["To"] = to_email

        password = self.settings.resolved_smtp_password
        tls_context = ssl.create_default_context()
        try:
            if self.settings.smtp_secure or self.settings.smtp_port == 465:
                with smtplib.SMTP_SSL(
                    self.settings.smtp_host.strip(),
                    self.settings.smtp_port,
                    timeout=15,
                    context=tls_context,
                ) as server:
                    server.login(self.settings.smtp_user.strip(), password)
                    server.sendmail(from_addr, [to_email], root.as_string())
            else:
                with smtplib.SMTP(
                    self.settings.smtp_host.strip(),
                    self.settings.smtp_port,
                    timeout=15,
                ) as server:
                    server.ehlo()
                    server.starttls(context=tls_context)
                    server.ehlo()
                    server.login(self.settings.smtp_user.strip(), password)
                    server.sendmail(from_addr, [to_email], root.as_string())
        except Exception as exc:  # pragma: no cover - mapped cleanly to delivery error
            logger.error("SMTP email dispatch failed for recipient domain=%s", to_email.split("@")[-1])
            raise EmailDeliveryError("Failed to deliver verification email via SMTP") from exc


def get_email_provider(settings: Settings | None = None) -> EmailProvider | None:
    """Resolve the configured email provider without exposing provider logic to routers."""
    cfg = settings or get_settings()
    provider_name = cfg.email_provider.strip().lower()
    if provider_name == "smtp":
        if not is_smtp_configured(cfg):
            return None
        return SmtpEmailProvider(cfg)
    raise EmailDeliveryError(f"Unsupported email provider: {provider_name}")


def _resolve_logo_for_email(
    logo_url: str,
    settings: Settings,
) -> tuple[str, dict[str, tuple[bytes, str]]]:
    """Resolve School Settings logo_url to inline CID bytes (preferred for Gmail) or public URL."""
    clean = (logo_url or "").strip()
    if not clean:
        return "", {}
    if clean.startswith("http://") or clean.startswith("https://"):
        return clean, {}

    rel_name = clean.lstrip("/")
    if rel_name and ".." not in rel_name:
        candidates = [
            Path(settings.media_dir) / rel_name,
            Path(__file__).resolve().parents[3] / "frontend" / "public" / rel_name,
        ]
        for path in candidates:
            if path.is_file():
                ext = path.suffix.lower().lstrip(".")
                subtype = "jpeg" if ext in {"jpg", "jpeg"} else (ext or "png")
                if subtype in {"png", "jpeg", "gif", "webp"}:
                    return "cid:school-logo", {"school-logo": (path.read_bytes(), subtype)}

    base = settings.public_app_url.strip().rstrip("/")
    if not base:
        for origin in settings.cors_origin_list:
            if origin.startswith("https://") or (origin.startswith("http://") and "localhost" not in origin):
                base = origin.rstrip("/")
                break
    if base:
        return f"{base}/{rel_name}", {}
    return "", {}


def build_otp_email_content(
    *,
    otp: str,
    school_name: str,
    logo_url: str,
    expiry_minutes: int,
    purpose: str,
    settings: Settings,
) -> tuple[str, str, dict[str, tuple[bytes, str]]]:
    """Build mobile-friendly HTML and plain-text OTP email bodies using School Settings."""
    safe_school = html.escape(school_name)
    purpose_note = (
        "signing in to your school portal"
        if purpose == "login"
        else "resetting your school portal password"
    )
    img_src, inline_images = _resolve_logo_for_email(logo_url, settings)

    text_body = (
        "Hello,\n\n"
        "We received a request to verify your school account.\n\n"
        "Your verification code is:\n"
        f"{otp}\n\n"
        f"This code is valid for {expiry_minutes} minutes.\n"
        "For your security, do not share this code with anyone.\n\n"
        "If you did not request this verification, please ignore this email.\n\n"
        "Regards,\n"
        f"{school_name}\n"
        "School Management System\n"
    )

    logo_block = (
        f'<img src="{html.escape(img_src)}" alt="{safe_school}" '
        'width="64" height="64" style="display:block;margin:0 auto 12px;border-radius:50%;'
        'border:2px solid #bae6fd;object-fit:cover;background:#ffffff;" />'
        if img_src
        else ""
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>{EMAIL_VERIFICATION_SUBJECT}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef6ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#eef6ff;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:20px;border:1px solid #dbeafe;overflow:hidden;box-shadow:0 12px 30px rgba(15,23,42,0.08);">
          <tr>
            <td align="center" style="background:linear-gradient(135deg,#0f172a 0%,#1d4ed8 60%,#0284c7 100%);padding:28px 24px;color:#ffffff;">
              {logo_block}
              <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">{safe_school}</h1>
              <p style="margin:6px 0 0;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#bae6fd;">School Management System</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 22px;">
              <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1e293b;">Hello,</p>
              <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#334155;">
                We received a request to verify your school account for {purpose_note}.
              </p>
              <p style="margin:0 0 10px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#0369a1;">
                Your verification code is:
              </p>
              <div style="margin:0 0 20px;padding:18px 16px;text-align:center;background-color:#f0f9ff;border:2px dashed #38bdf8;border-radius:14px;">
                <span style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:8px;color:#0f172a;">{html.escape(otp)}</span>
              </div>
              <p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#0f172a;font-weight:600;">
                This code is valid for {expiry_minutes} minutes.
              </p>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#b91c1c;font-weight:600;">
                For your security, do not share this code with anyone.
              </p>
              <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#64748b;">
                If you did not request this verification, please ignore this email.
              </p>
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
              <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
                Regards,<br />
                <strong style="color:#0f172a;">{safe_school}</strong><br />
                <span style="font-size:12px;color:#64748b;">School Management System</span>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    return text_body, html_body, inline_images


def send_otp_email(
    *,
    to_email: str,
    otp: str,
    school_name: str,
    logo_url: str,
    expiry_minutes: int,
    purpose: str,
    provider: EmailProvider | None = None,
) -> bool:
    """Render and dispatch an OTP verification email. Never logs the OTP value."""
    settings = get_settings()
    active_provider = provider or get_email_provider(settings)
    if active_provider is None:
        logger.info("Email provider not configured; OTP email dispatch skipped without logging secret")
        return False

    text_body, html_body, inline_images = build_otp_email_content(
        otp=otp,
        school_name=school_name,
        logo_url=logo_url,
        expiry_minutes=expiry_minutes,
        purpose=purpose,
        settings=settings,
    )
    active_provider.send(
        to_email=to_email,
        subject=EMAIL_VERIFICATION_SUBJECT,
        text_body=text_body,
        html_body=html_body,
        inline_images=inline_images,
    )
    return True
