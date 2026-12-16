import React, { useState, useRef, useEffect } from 'react';
import { SVG, icons } from '../icons';
import { addToast } from '../toast';
import { SESSION_ID, API } from '../App';

export default function ChatSection() {
  const [msgs, setMsgs] = useState([{
    id: 1, role: 'ai',
    text: "I've finished reviewing your application. Your strongest assets are your Python experience and team leadership history. Want me to suggest how to frame the Kubernetes gap in a cover letter?"
  }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [history, setHistory] = useState([]);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, typing]);

  const send = async () => {
    const text = input.trim();
    if (!text || typing) return;
    setMsgs(p => [...p, { id: Date.now(), role: 'user', text }]);
    setInput('');
    setTyping(true);
    const newHistory = [...history, { role: 'user', content: text }];
    try {
      const res = await fetch(`${API}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          session_id: SESSION_ID,
          history: history,
        }),
      });
      const data = await res.json();
      const answer = data.answer || 'Sorry, no response.';
      setTyping(false);
      setMsgs(p => [...p, { id: Date.now() + 1, role: 'ai', text: answer }]);
      setHistory([...newHistory, { role: 'assistant', content: answer }]);
    } catch {
      setTyping(false);
      setMsgs(p => [...p, { id: Date.now() + 1, role: 'ai', text: '❌ Backend not running. Start it on port 8000.' }]);
    }
  };

  const copy = text => {
    try { navigator.clipboard.writeText(text); addToast('Copied to clipboard', 'success'); }
    catch { addToast('Could not copy', 'error'); }
  };

  return (
    <div className="chat-card">
      <div className="chat-head">
        <SVG paths={icons.info} size={15} stroke="#2D7DD2" />
        <span className="chat-head-title">Ask about your application</span>
      </div>
      <div className="chat-msgs">
        {msgs.map(m => (
          <div key={m.id} className={`msg ${m.role}`}>
            <div className={`msg-av ${m.role}`}>{m.role === 'ai' ? 'AI' : 'JK'}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '90%' }}>
              <div className="msg-bubble">{m.text}</div>
              {m.role === 'ai' && (
                <button className="copy-btn" onClick={() => copy(m.text)}>
                  <SVG paths={icons.copy} size={11} stroke="currentColor" sw={2} />
                  Copy answer
                </button>
              )}
            </div>
          </div>
        ))}
        {typing && (
          <div className="msg ai">
            <div className="msg-av ai">AI</div>
            <div className="typing-indicator">
              <div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div className="chat-input-row">
        <input
          className="chat-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          placeholder="Ask about skill gaps, interview prep, cover letter…"
          disabled={typing}
        />
        <button className="send-btn" onClick={send} disabled={typing || !input.trim()} aria-label="Send">
          <SVG paths={icons.send} size={13} stroke="white" sw={2.5} />
        </button>
      </div>
    </div>
  );
}