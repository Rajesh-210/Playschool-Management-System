"""Run Alembic migrations safely, stamping legacy pre-Alembic databases if needed."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.database import engine


def run_migrations() -> None:
    """Apply Alembic migrations to head, handling pre-existing un-stamped tables."""
    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))

    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    # If database already has tables from earlier create_all() without alembic_version, stamp 0001 first
    if "users" in existing_tables and "alembic_version" not in existing_tables:
        if "admission_enquiries" in existing_tables:
            command.stamp(alembic_cfg, "0001_initial_schema")
        else:
            # Ensure any newly added table exists before stamping initial baseline
            from app.database import Base

            Base.metadata.create_all(bind=engine)
            command.stamp(alembic_cfg, "0001_initial_schema")

    command.upgrade(alembic_cfg, "head")
