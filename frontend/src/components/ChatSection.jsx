import React, { useState, useRef, useEffect } from 'react';
import { SVG, icons } from '../icons';
import { addToast } from '../toast';
import { askBackend } from '../chatApi';

export default function ChatSection() {
  const [msgs, setMsgs] = useState([{
    id: 1, role: 'ai',
    text: 'Ask me anything about your resume and this job description. I answer only from the two documents you gave me.'
  }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, typing]);

  const send = async () => {
    const text = input.trim();
    if (!text || typing) return;
    const history = msgs.slice(1).map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text }));
    setMsgs(p => [...p, { id: Date.now(), role: 'user', text }]);
    setInput('');
    setTyping(true);
    try {
      const answer = await askBackend(text, history);
      setMsgs(p => [...p, { id: Date.now() + 1, role: 'ai', text: answer }]);
    } catch (err) {
      addToast(`Chat failed: ${err.message}`, 'error');
    } finally {
      setTyping(false);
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
            <div className={`msg-av ${m.role}`}>{m.role === 'ai' ? 'AI' : 'NS'}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '90%' }}>
              <div className="msg-bubble">{m.text}</div>
              {m.role === 'ai' && m.id !== 1 && (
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