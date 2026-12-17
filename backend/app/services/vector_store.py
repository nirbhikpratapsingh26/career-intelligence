import chromadb
from app.config import settings

LABELS = {"resume": "RESUME", "job_description": "JOB DESCRIPTION"}


def get_collection(session_id: str):
    client = chromadb.PersistentClient(path=settings.chroma_persist_dir)
    name = f"session_{session_id}".replace("-", "_").replace(".", "_")[:63]
    return client.get_or_create_collection(name=name)


def save_chunks(session_id: str, chunks: list, doc_type: str, filename: str = ""):
    """Replace whatever is stored for this doc_type with the new chunks."""
    collection = get_collection(session_id)
    old = collection.get(where={"doc_type": doc_type})
    if old["ids"]:
        collection.delete(ids=old["ids"])
    if not chunks:
        return 0
    collection.add(
        documents=list(chunks),
        ids=[f"{doc_type}_{i}" for i in range(len(chunks))],
        metadatas=[
            {"doc_type": doc_type, "idx": i, "filename": filename or ""}
            for i in range(len(chunks))
        ],
    )
    return len(chunks)


def get_document_text(session_id: str, doc_type: str) -> str:
    """Return the whole stored document, chunks in original order."""
    collection = get_collection(session_id)
    data = collection.get(
        where={"doc_type": doc_type}, include=["documents", "metadatas"]
    )
    rows = sorted(
        zip(data["documents"], data["metadatas"]),
        key=lambda row: row[1].get("idx", 0),
    )
    return "\n".join(doc for doc, _ in rows)


def search_chunks(session_id: str, query: str, n: int = 6) -> list:
    """Semantic search used by the chat. Takes chunks from BOTH documents and
    labels each one so the model knows if it is reading the resume or the JD."""
    collection = get_collection(session_id)
    if collection.count() == 0:
        return []
    per_doc = max(n // 2, 1)
    out = []
    for doc_type, label in LABELS.items():
        stored = collection.get(where={"doc_type": doc_type}, include=["metadatas"])
        k = min(per_doc, len(stored["ids"]))
        if k == 0:
            continue
        res = collection.query(
            query_texts=[query], n_results=k, where={"doc_type": doc_type}
        )
        out += [f"[{label}] {doc}" for doc in res["documents"][0]]
    return out