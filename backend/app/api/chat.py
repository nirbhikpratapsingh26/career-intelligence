from fastapi import APIRouter
from pydantic import BaseModel
from app.services.vector_store import search_chunks
from app.services.llm_service import ask_claude

router = APIRouter()


class ChatRequest(BaseModel):
    question: str
    session_id: str
    chat_history: list = []


@router.post("/chat")
async def chat(req: ChatRequest):
    chunks = search_chunks(req.session_id, req.question)
    if not chunks:
        return {
            "answer": "Please upload your resume and a job description first!"
        }
    answer = ask_claude(chunks, req.question, req.chat_history)
    return {"answer": answer}