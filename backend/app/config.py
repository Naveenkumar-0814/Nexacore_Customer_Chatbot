from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    hf_api_token: str = ""
    hf_embedding_model: str = "BAAI/bge-small-en-v1.5"

    n8n_webhook_url: str = ""
    dashboard_url: str = "http://localhost:5173/dashboard"
    cors_origins: str = "http://localhost:5173"
    company_name: str = "Acme Cloud Support"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
