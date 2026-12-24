from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    embedding_model: str = "gemini-embedding-001"
    embedding_dim: int = 384

    # Optional Groq cloud fallback (or primary when llm_primary="groq")
    groq_api_key: str = ""
    groq_model: str = "qwen/qwen3.8-27b"

    # Optional self-hosted Ollama fallback (or primary when llm_primary="ollama")
    llm_primary: str = "gemini"  # "gemini" | "groq" | "ollama"
    ollama_base_url: str = ""    # e.g. http://ollama:11434 or http://127.0.0.1:11434
    ollama_model: str = "qwen2.5:3b"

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
