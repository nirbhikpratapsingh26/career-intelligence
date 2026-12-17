from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from app.services.document_processor import extract_text, split_into_chunks
from app.services.vector_store import save_chunks

router = APIRouter()

VALID_TYPES = {"resume", "job_description"}


def _check_type(doc_type: str):
    if doc_type not in VALID_TYPES:
        raise HTTPException(
            status_code=400, detail="doc_type must be 'resume' or 'job_description'"
        )


@router.post("/upload")
async def upload(
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    session_id: str = Form(...),
):
    _check_type(doc_type)
    file_bytes = await file.read()
    try:
        text = extract_text(file_bytes, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No text found in file (a scanned PDF has no text layer)",
        )

    chunks = split_into_chunks(text)
    save_chunks(session_id, chunks, doc_type, file.filename)

    return {
        "success": True,
        "filename": file.filename,
        "chunks": len(chunks),
        "chars": len(text),
        "doc_type": doc_type,
    }


@router.post("/upload-text")
async def upload_text(
    text: str = Form(...),
    doc_type: str = Form(...),
    session_id: str = Form(...),
):
    """Used when the person pastes text instead of uploading a file."""
    _check_type(doc_type)
    if len(text.strip()) < 50:
        raise HTTPException(status_code=400, detail="Pasted text is too short")

    chunks = split_into_chunks(text)
    save_chunks(session_id, chunks, doc_type, "pasted text")

    return {
        "success": True,
        "filename": "pasted text",
        "chunks": len(chunks),
        "chars": len(text),
        "doc_type": doc_type,
    }