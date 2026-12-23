from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. All values can be overridden with env vars."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "NiyamSetu X API"
    environment: str = "development"
    # SQLite by default for local demo. Set DATABASE_URL to a PostgreSQL DSN
    # (postgresql+psycopg://user:pass@host:5432/niyamsetu) in production.
    database_url: str = "sqlite:///./niyamsetu.db"
    cors_origins: str = "http://127.0.0.1:5173,http://localhost:5173"
    ruleset_version: str = "fssai-general-demo@2.1.0"
    # Optional external providers. Absent credentials => deterministic demo mode.
    bhashini_api_key: str = ""
    llm_api_key: str = ""
    object_storage_url: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
