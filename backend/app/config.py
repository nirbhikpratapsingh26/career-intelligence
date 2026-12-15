from pydantic_settings import BaseSettings
import os


class Settings(BaseSettings):
    gemini_api_key: str
    chroma_persist_dir: str = "./chroma_db"

    class Config:
        env_file = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")


settings = Settings()