import time
from typing import Iterable
from huggingface_hub import InferenceClient
from app.config import get_settings


def _normalize_vector(raw) -> list[float]:
    """Flatten nested HuggingFace feature-extraction output into a 1D float list."""
    if hasattr(raw, "tolist"):
        raw = raw.tolist()
    if isinstance(raw, list) and raw and isinstance(raw[0], list):
        # Mean-pool token vectors if the API returns 2D token embeddings.
        length = len(raw)
        dim = len(raw[0])
        return [sum(token[i] for token in raw) / length for i in range(dim)]
    return [float(x) for x in raw]


def embed_text(text: str, retries: int = 1, backoff_seconds: float = 1.5) -> list[float]:
    """Compute a 384-dim embedding using HuggingFace Inference API (with 1-time retry)."""
    settings = get_settings()
    if not settings.hf_api_token:
        raise RuntimeError("HF_API_TOKEN is missing in backend/.env.")

    client = InferenceClient(token=settings.hf_api_token)
    last_error: Exception | None = None

    for attempt in range(retries + 1):
        try:
            raw = client.feature_extraction(text, model=settings.hf_embedding_model)
            return _normalize_vector(raw)
        except Exception as exc:  # pragma: no cover - network retry path
            last_error = exc
            if attempt < retries:
                time.sleep(backoff_seconds)

    raise RuntimeError(f"HuggingFace embedding request failed: {last_error}") from last_error


def embed_texts(texts: Iterable[str]) -> list[list[float]]:
    """Embed multiple chunks sequentially (safe for free-tier rate limits)."""
    return [embed_text(text) for text in texts]
