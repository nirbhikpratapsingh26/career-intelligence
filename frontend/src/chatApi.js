import { API, SESSION_ID, DOCS } from './session';

// Real call to the backend. Throws a readable Error on any failure.
export async function askBackend(question, history) {
  let res;
  try {
    res = await fetch(`${API}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, session_id: SESSION_ID, history, resume_text: DOCS.resume, jd_text: DOCS.job_description }),
    });
  } catch {
    throw new Error(`cannot reach the backend at ${API}`);
  }
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) throw new Error(data?.detail || `server error ${res.status}`);
  const answer = data?.answer ?? data?.response ?? data?.reply;
  if (typeof answer !== 'string' || !answer) throw new Error('empty answer from backend');
  if (answer.startsWith('Error:')) throw new Error(answer.slice(6).trim());
  return answer;
}
