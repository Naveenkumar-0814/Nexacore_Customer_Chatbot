import time
from typing import Iterable
from google import genai
from google.genai import types
from app.config import get_settings


def _get_client() -> genai.Client:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is missing in backend/.env.")
    return genai.Client(api_key=settings.gemini_api_key)


def embed_text(text: str, retries: int = 1, backoff_seconds: float = 1.5) -> list[float]:
    """Compute a 384-dim embedding using Gemini gemini-embedding-001 (matches Supabase vector(384))."""
    settings = get_settings()
    client = _get_client()

    last_error: Exception | None = None
    for attempt in range(retries + 1):
        try:
            response = client.models.embed_content(
                model=settings.embedding_model,
                contents=text,
                config=types.EmbedContentConfig(output_dimensionality=settings.embedding_dim),
            )
            return [float(x) for x in response.embeddings[0].values]
        except Exception as exc:  # pragma: no cover - network retry path
            last_error = exc
            if attempt < retries:
                time.sleep(backoff_seconds)

    raise RuntimeError(f"Gemini embedding request failed: {last_error}") from last_error


def embed_texts(texts: Iterable[str]) -> list[list[float]]:
    """Embed multiple chunks sequentially."""
    return [embed_text(text) for text in texts]
