from typing import List, Optional
from fastapi import APIRouter
from pydantic import BaseModel
from app.services.doc_text import retrieve
from app.services.llm_service import ask_claude

router = APIRouter()


class ChatRequest(BaseModel):
    question: str
    session_id: Optional[str] = ""
    resume_text: Optional[str] = ""
    jd_text: Optional[str] = ""
    history: Optional[List[dict]] = []


@router.post("/chat")
def chat(req: ChatRequest):
    if not (req.resume_text or "").strip() and not (req.jd_text or "").strip():
        return {"answer": "Error: no documents found. Upload or paste your resume and job description first."}
    chunks = retrieve(req.resume_text or "", req.jd_text or "", req.question, n_each=4)
    answer = ask_claude(chunks, req.question, req.history or [])
    return {"answer": answer, "response": answer, "reply": answer}