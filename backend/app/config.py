"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for the Playschool API."""

    app_name: str = "Edu Vedha International Play School"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./playschool.db"
    jwt_secret_key: str = "dev-secret-key-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 720
    cors_origins: str = "http://localhost:3000,http://localhost:5173"
    seed_on_startup: bool = True
    media_dir: str = "uploads"
    public_app_url: str = ""
    email_provider: str = "smtp"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_secure: bool = False
    smtp_user: str = ""
    smtp_pass: str = ""
    smtp_password: str = ""
    smtp_from: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def resolved_smtp_password(self) -> str:
        """Support both SMTP_PASS (primary) and SMTP_PASSWORD (legacy alias)."""
        return self.smtp_pass or self.smtp_password

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
