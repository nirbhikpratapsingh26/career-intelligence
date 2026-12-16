import requests
from app.config import settings

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent"
def ask_claude(chunks: list, question: str, history: list) -> str:
    context = "\n\n---\n\n".join(chunks)
    
    prompt = f"""You are a Career Intelligence Assistant.
Analyze resumes and job descriptions. Help with:
- Skill gaps
- Experience alignment  
- Resume tailoring
- Interview preparation
Only use info from the uploaded documents. Use bullet points.

Documents:
{context}

Question: {question}"""

    response = requests.post(
        f"{GEMINI_URL}?key={settings.gemini_api_key}",
        json={
            "contents": [{
                "parts": [{"text": prompt}]
            }]
        }
    )
    
    data = response.json()
    
    if "candidates" in data:
        return data["candidates"][0]["content"]["parts"][0]["text"]
    else:
        return f"API Error: {data}"