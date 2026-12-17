from typing import List, Optional
from fastapi import APIRouter
from pydantic import BaseModel
from app.services.vector_store import search_chunks
from app.services.llm_service import ask_claude

router = APIRouter()


class ChatRequest(BaseModel):
    question: str
    session_id: str
    history: Optional[List[dict]] = []


# plain "def": FastAPI runs it in a worker thread, so a slow AI call does not block the server
@router.post("/chat")
def chat(req: ChatRequest):
    chunks = search_chunks(req.session_id, req.question, n=8)
    if not chunks:
        return {"answer": "Error: no documents found. Upload or paste your resume and job description first."}
    answer = ask_claude(chunks, req.question, req.history or [])
    # same text under three names so any older frontend code keeps working
    return {"answer": answer, "response": answer, "reply": answer}