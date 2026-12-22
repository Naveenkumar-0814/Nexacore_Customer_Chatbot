import json
import math
from io import BytesIO
from pypdf import PdfReader
from app.database import get_supabase
from app.schemas import SourceChunk
from app.services.embedding_service import embed_text, embed_texts


def extract_text_from_upload(file_name: str, file_bytes: bytes) -> tuple[str, str]:
    """Extract plain text from PDF, TXT, or Markdown uploads."""
    lower = file_name.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(BytesIO(file_bytes))
        text = "\n".join((page.extract_text() or "") for page in reader.pages)
        return text.strip(), "pdf"
    if lower.endswith(".md"):
        return file_bytes.decode("utf-8", errors="ignore").strip(), "md"
    if lower.endswith(".txt"):
        return file_bytes.decode("utf-8", errors="ignore").strip(), "txt"
    raise ValueError("Unsupported file type. Upload a .pdf, .txt, or .md file.")


def chunk_text(text: str, chunk_size: int = 600, overlap: int = 100) -> list[str]:
    """Split text into overlapping character chunks without breaking mid-paragraph when possible."""
    cleaned = "\n".join(line.strip() for line in text.splitlines() if line.strip())
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    while start < len(cleaned):
        end = min(len(cleaned), start + chunk_size)
        if end < len(cleaned):
            split_at = cleaned.rfind("\n", start, end)
            if split_at == -1:
                split_at = cleaned.rfind(" ", start, end)
            if split_at > start + chunk_size // 2:
                end = split_at
        chunk = cleaned[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(cleaned):
            break
        start = max(end - overlap, start + 1)
    return chunks


def ingest_document(title: str, file_name: str, file_bytes: bytes) -> dict:
    """Parse, chunk, embed, and save a document and its chunks in Supabase."""
    text, file_type = extract_text_from_upload(file_name, file_bytes)
    chunks = chunk_text(text)
    if not chunks:
        raise ValueError("No readable text could be extracted from the uploaded file.")

    vectors = embed_texts(chunks)
    supabase = get_supabase()

    doc_res = (
        supabase.table("documents")
        .insert(
            {
                "title": title.strip() or file_name,
                "file_name": file_name,
                "file_type": file_type,
                "chunk_count": len(chunks),
            }
        )
        .execute()
    )
    document = doc_res.data[0]

    rows = [
        {
            "document_id": document["id"],
            "content": chunk,
            "chunk_index": idx,
            "embedding": vector,
        }
        for idx, (chunk, vector) in enumerate(zip(chunks, vectors))
    ]
    supabase.table("document_chunks").insert(rows).execute()
    return document


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def retrieve_relevant_chunks(
    query: str,
    match_threshold: float = 0.35,
    match_count: int = 4,
) -> list[SourceChunk]:
    """Embed the user query and run pgvector cosine similarity RPC in Supabase."""
    query_vector = embed_text(query)
    supabase = get_supabase()
    res = supabase.rpc(
        "match_documents",
        {
            "query_embedding": query_vector,
            "match_threshold": match_threshold,
            "match_count": match_count,
        },
    ).execute()

    if res.data:
        return [
            SourceChunk(
                document_id=row["document_id"],
                content=row["content"],
                similarity=float(row["similarity"]),
            )
            for row in res.data
        ]

    # Exact fallback: guards against ivfflat returning 0 rows on small tables (<1000 chunks).
    rows = supabase.table("document_chunks").select("document_id, content, embedding").execute().data or []
    scored: list[SourceChunk] = []
    for row in rows:
        emb = row.get("embedding")
        if isinstance(emb, str):
            emb = json.loads(emb)
        if not emb:
            continue
        sim = _cosine_similarity(query_vector, emb)
        if sim > match_threshold:
            scored.append(
                SourceChunk(
                    document_id=row["document_id"],
                    content=row["content"],
                    similarity=float(sim),
                )
            )
    scored.sort(key=lambda c: c.similarity, reverse=True)
    return scored[:match_count]
