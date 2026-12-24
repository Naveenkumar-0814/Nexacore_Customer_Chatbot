from functools import lru_cache
import time
from typing import Iterable
from google import genai
from google.genai import types
from app.config import get_settings


@lru_cache
def _get_client() -> genai.Client:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is missing in backend/.env.")
    return genai.Client(api_key=settings.gemini_api_key)


@lru_cache(maxsize=256)
def _embed_cached(normalized_text: str, model: str, dim: int, retries: int = 1) -> tuple[float, ...]:
    client = _get_client()
    last_error: Exception | None = None
    for attempt in range(retries + 1):
        try:
            response = client.models.embed_content(
                model=model,
                contents=normalized_text,
                config=types.EmbedContentConfig(output_dimensionality=dim),
            )
            return tuple(float(x) for x in response.embeddings[0].values)
        except Exception as exc:  # pragma: no cover - network retry path
            last_error = exc
            if attempt < retries:
                time.sleep(1.0)
    raise RuntimeError(f"Gemini embedding request failed: {last_error}") from last_error


def embed_text(text: str, retries: int = 1, backoff_seconds: float = 1.0) -> list[float]:
    """Compute a cached 384-dim embedding using Gemini gemini-embedding-001."""
    settings = get_settings()
    normalized = " ".join(text.strip().split())
    return list(_embed_cached(normalized, settings.embedding_model, settings.embedding_dim, retries))


def embed_texts(texts: Iterable[str]) -> list[list[float]]:
    """Embed multiple chunks sequentially (without caching bulk ingestion texts)."""
    settings = get_settings()
    client = _get_client()
    results: list[list[float]] = []
    for text in texts:
        last_error: Exception | None = None
        for attempt in range(2):
            try:
                response = client.models.embed_content(
                    model=settings.embedding_model,
                    contents=text,
                    config=types.EmbedContentConfig(output_dimensionality=settings.embedding_dim),
                )
                results.append([float(x) for x in response.embeddings[0].values])
                break
            except Exception as exc:  # pragma: no cover
                last_error = exc
                if attempt == 0:
                    time.sleep(1.5)
        else:
            raise RuntimeError(f"Gemini embedding request failed: {last_error}") from last_error
    return results
