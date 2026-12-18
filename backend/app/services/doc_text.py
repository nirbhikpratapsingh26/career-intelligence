"""Plain-text extraction and a tiny in-memory retriever. No database needed."""
import io
import re


def extract_text(data: bytes, filename: str) -> str:
    name = (filename or "").lower()
    if name.endswith(".pdf"):
        import fitz  # PyMuPDF
        doc = fitz.open(stream=data, filetype="pdf")
        try:
            return "\n".join(page.get_text() for page in doc)
        finally:
            doc.close()
    if name.endswith(".docx"):
        import docx  # python-docx
        d = docx.Document(io.BytesIO(data))
        parts = [p.text for p in d.paragraphs]
        for table in d.tables:
            for row in table.rows:
                parts.append(" | ".join(c.text for c in row.cells))
        return "\n".join(parts)
    if name.endswith((".txt", ".md")):
        return data.decode("utf-8", errors="ignore")
    raise ValueError("Unsupported file type. Use PDF, DOCX or TXT.")


def split_chunks(text: str, size: int = 900) -> list:
    chunks, cur = [], ""
    for line in re.split(r"\n+", text):
        line = line.strip()
        if not line:
            continue
        if cur and len(cur) + len(line) + 1 > size:
            chunks.append(cur)
            cur = ""
        cur = (cur + " " + line).strip()
    if cur:
        chunks.append(cur)
    return chunks


def _tokens(s: str) -> set:
    return set(re.findall(r"[a-z0-9+#.]{3,}", s.lower()))


def retrieve(resume_text: str, jd_text: str, question: str, n_each: int = 4) -> list:
    """Return the chunks of each document that best match the question."""
    q = _tokens(question)
    out = []
    for label, text in (("[RESUME]", resume_text), ("[JOB DESCRIPTION]", jd_text)):
        chunks = split_chunks(text or "")
        scored = sorted(
            ((len(q & _tokens(c)), -i, c) for i, c in enumerate(chunks)),
            reverse=True,
        )
        for _, _, c in scored[:n_each]:
            out.append(f"{label} {c}")
    return out