from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from app.services.doc_text import extract_text, split_chunks

router = APIRouter()

VALID_TYPES = {"resume", "job_description"}


def _check_type(doc_type: str):
    if doc_type not in VALID_TYPES:
        raise HTTPException(
            status_code=400, detail="doc_type must be 'resume' or 'job_description'"
        )


# Nothing is stored on the server: the text goes back to the page, and the page
# sends it again with every analyze / chat request (works on Vercel serverless).
@router.post("/upload")
async def upload(
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    session_id: str = Form(""),
):
    _check_type(doc_type)
    file_bytes = await file.read()
    try:
        text = extract_text(file_bytes, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read this file")

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No text found in file (a scanned PDF has no text layer)",
        )

    return {
        "success": True,
        "filename": file.filename,
        "chunks": len(split_chunks(text)),
        "chars": len(text),
        "doc_type": doc_type,
        "text": text,
    }


@router.post("/upload-text")
async def upload_text(
    text: str = Form(...),
    doc_type: str = Form(...),
    session_id: str = Form(""),
):
    """Used when the person pastes text instead of uploading a file."""
    _check_type(doc_type)
    if len(text.strip()) < 50:
        raise HTTPException(status_code=400, detail="Pasted text is too short")

    return {
        "success": True,
        "filename": "pasted text",
        "chunks": len(split_chunks(text)),
        "chars": len(text),
        "doc_type": doc_type,
        "text": text,
    }