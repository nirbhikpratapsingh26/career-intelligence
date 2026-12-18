from fastapi import APIRouter, Form
from app.services.llm_service import analyze_match

router = APIRouter()


# plain "def" on purpose: FastAPI runs it in a worker thread
@router.post("/analyze")
def analyze_documents(
    resume_text: str = Form(""),
    jd_text: str = Form(""),
    session_id: str = Form(""),
):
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