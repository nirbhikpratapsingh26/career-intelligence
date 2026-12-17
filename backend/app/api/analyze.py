from fastapi import APIRouter, Form
from app.services.vector_store import get_document_text
from app.services.llm_service import analyze_match

router = APIRouter()


# plain "def" on purpose: FastAPI runs it in a worker thread, so the slow
# AI call does not freeze uploads and chat for other requests
@router.post("/analyze")
def analyze_documents(session_id: str = Form(...)):
    resume_text = get_document_text(session_id, "resume")
    jd_text = get_document_text(session_id, "job_description")

    missing = []
    if not resume_text.strip():
        missing.append("resume")
    if not jd_text.strip():
        missing.append("job description")
    if missing:
        return {"error": "Missing " + " and ".join(missing) + ". Upload or paste it first."}

    try:
        return analyze_match(resume_text, jd_text)
    except Exception as e:
        return {"error": str(e)}