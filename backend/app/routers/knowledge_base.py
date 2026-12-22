from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from app.auth import require_staff_auth
from app.database import get_supabase
from app.schemas import DocumentItem
from app.services.rag_service import ingest_document

router = APIRouter(prefix="/api/documents", tags=["Knowledge Base"])


@router.get("", response_model=list[DocumentItem])
def list_documents(_staff: dict = Depends(require_staff_auth)):
    supabase = get_supabase()
    res = supabase.table("documents").select("*").order("created_at", desc=True).execute()
    return [DocumentItem(**doc) for doc in (res.data or [])]


@router.post("/upload", response_model=DocumentItem)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    _staff: dict = Depends(require_staff_auth),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="File name is required.")

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        document = ingest_document(title=title, file_name=file.filename, file_bytes=file_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Document ingestion failed: {exc}") from exc

    return DocumentItem(**document)


@router.delete("/{document_id}")
def delete_document(document_id: str, _staff: dict = Depends(require_staff_auth)):
    supabase = get_supabase()
    res = supabase.table("documents").delete().eq("id", document_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"deleted": True, "id": document_id}
