from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from app.services.document_processor import extract_text, split_into_chunks
from app.services.vector_store import save_chunks

router = APIRouter()


@router.post("/upload")
async def upload(
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    session_id: str = Form(...),
):
    file_bytes = await file.read()
    try:
        text = extract_text(file_bytes, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not text.strip():
        raise HTTPException(status_code=400, detail="No text found in file")

    chunks = split_into_chunks(text)
    save_chunks(session_id, chunks, doc_type, file.filename)

    return {
        "success": True,
        "filename": file.filename,
        "chunks": len(chunks),
        "doc_type": doc_type
    }