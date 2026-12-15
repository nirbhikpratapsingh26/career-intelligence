from google import genai
from app.config import settings

client = genai.Client(api_key=settings.gemini_api_key)

def ask_claude(chunks: list, question: str, history: list) -> str:
    context = "\n\n---\n\n".join(chunks)
    prompt = f"""You are a Career Intelligence Assistant.
Analyze resumes and job descriptions. Help with skill gaps, 
alignment, resume tailoring, and interview prep.
Only use info from uploaded documents. Use bullet points.

Documents:
{context}

Question: {question}"""

    response = client.models.generate_content(
        model="gemini-2.0-flash",
        contents=prompt
    )
    return response.text