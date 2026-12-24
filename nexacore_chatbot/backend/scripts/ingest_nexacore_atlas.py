"""Smart 117-page ingest script for NexaCore_Service_Portfolio.pdf (The AI Automation Atlas).

Groups the PDF into 54 semantically complete chunks:
- 6 overview/playbook chunks (About, Automation Stack, Universal Automations, Index, Heat Map, 30-Day Pilot)
- 48 industry chunks (each 2-page industry spread combined into 1 labeled chunk)

Usage:
    cd backend
    .venv\\Scripts\\python.exe scripts\\ingest_nexacore_atlas.py
"""
import sys
import time
from pathlib import Path
from pypdf import PdfReader

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.database import get_supabase  # noqa: E402
from app.services.embedding_service import embed_text  # noqa: E402

PDF_PATH = BACKEND_DIR.parent / "sample_docs" / "NexaCore_Service_Portfolio.pdf"
DOC_TITLE = "NexaCore IT PRO — The AI Automation Atlas (Edition 2026)"
DOC_FILE_NAME = "NexaCore_Service_Portfolio.pdf"


def clean_text(text: str) -> str:
    return "\n".join(line.strip() for line in text.splitlines() if line.strip())


def build_smart_chunks(reader: PdfReader) -> list[str]:
    pages = [clean_text(p.extract_text() or "") for p in reader.pages]
    chunks: list[str] = []

    # Meta chunks (1-indexed pages converted to 0-indexed)
    chunks.append(f"[NexaCore IT PRO — About the AI Automation Atlas]\n{pages[0]}\n\n{pages[1]}")
    chunks.append(f"[NexaCore IT PRO — The Automation Stack (6 Core AI Capabilities & Guardrails)]\n{pages[2]}")
    chunks.append(f"[NexaCore IT PRO — Universal Automations Across Every Business]\n{pages[3]}")
    chunks.append(f"[NexaCore IT PRO — Full Index of 48 Industries & 11 Sectors]\n{pages[4]}\n\n{pages[5]}")
    chunks.append(f"[NexaCore IT PRO — Automation Heat Map Across Functions]\n{pages[113]}\n\n{pages[114]}")
    chunks.append(f"[NexaCore IT PRO — Getting Started, 30-Day Pilot & Customisation Checklist]\n{pages[115]}\n\n{pages[116]}")

    # Detect all 48 industry 2-page spreads dynamically
    industry_starts = []
    for idx, text in enumerate(pages):
        head = " ".join(text.splitlines()[:4])
        if "INDUSTRY " in head and "/ 48" in head:
            industry_starts.append(idx)

    for start in industry_starts:
        combined = pages[start]
        if start + 1 < len(pages):
            combined = f"{combined}\n\n{pages[start + 1]}"
        chunks.append(combined)

    return chunks


def embed_with_backoff(text: str) -> list[float]:
    for attempt in range(4):
        try:
            return embed_text(text, retries=1, backoff_seconds=2.0)
        except Exception as exc:
            wait = 3.0 * (attempt + 1)
            print(f"  [retry {attempt + 1}] embedding hiccup ({exc}), waiting {wait:.1f}s...")
            time.sleep(wait)
    raise RuntimeError("Failed to embed chunk after retries.")


def main():
    if not PDF_PATH.exists():
        raise FileNotFoundError(f"PDF not found at {PDF_PATH}")

    print(f"Reading {PDF_PATH.name}...")
    reader = PdfReader(str(PDF_PATH))
    chunks = build_smart_chunks(reader)
    print(f"Prepared {len(chunks)} smart chunks from {len(reader.pages)} pages.")

    sb = get_supabase()

    # Replace previous NexaCore Atlas or old Acme Cloud sample docs
    existing = sb.table("documents").select("id, title, file_name").execute().data or []
    for doc in existing:
        if doc["file_name"] in (DOC_FILE_NAME, "acme_cloud_faq.md", "refund_and_sla_policy.md"):
            print(f"Removing old document: {doc['title']}")
            sb.table("documents").delete().eq("id", doc["id"]).execute()

    # Insert parent document record
    doc_row = (
        sb.table("documents")
        .insert(
            {
                "title": DOC_TITLE,
                "file_name": DOC_FILE_NAME,
                "file_type": "pdf",
                "chunk_count": len(chunks),
            }
        )
        .execute()
        .data[0]
    )

    # Embed & insert chunks in batches with gentle pacing (avoids free-tier RPM spikes)
    rows = []
    for idx, content in enumerate(chunks):
        vec = embed_with_backoff(content)
        rows.append(
            {
                "document_id": doc_row["id"],
                "content": content,
                "chunk_index": idx,
                "embedding": vec,
            }
        )
        if (idx + 1) % 10 == 0 or idx + 1 == len(chunks):
            sb.table("document_chunks").insert(rows).execute()
            rows.clear()
            print(f"  Indexed {idx + 1}/{len(chunks)} chunks...")
        time.sleep(0.75)

    print(f"DONE! Indexed '{DOC_TITLE}' with {len(chunks)} chunks into Supabase pgvector.")


if __name__ == "__main__":
    main()
