from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.api.upload import router as upload_router
from app.api.chat import router as chat_router
from app.api.analyze import router as analyze_router
app = FastAPI(title="Career Intelligence Assistant")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload_router, prefix="/api")
app.include_router(chat_router, prefix="/api")
app.include_router(analyze_router, prefix="/api")

@app.get("/health")
def health():
    return {"status": "running ✅"}

@app.get("/")
def dashboard():
    return FileResponse("static/index.html")