from langchain_community.embeddings import SentenceTransformerEmbeddings
from langchain_chroma import Chroma
from app.config import settings


embeddings = SentenceTransformerEmbeddings(model_name="all-MiniLM-L6-v2")


def get_store(session_id: str):
    return Chroma(
        collection_name=f"session_{session_id}",
        embedding_function=embeddings,
        persist_directory=settings.chroma_persist_dir,
    )


def save_chunks(session_id: str, chunks: list, doc_type: str, filename: str):
    store = get_store(session_id)
    metadatas = [{"type": doc_type, "source": filename} for _ in chunks]
    store.add_texts(texts=chunks, metadatas=metadatas)


def search_chunks(session_id: str, question: str) -> list:
    store = get_store(session_id)
    results = store.similarity_search(question, k=5)
    return [doc.page_content for doc in results]