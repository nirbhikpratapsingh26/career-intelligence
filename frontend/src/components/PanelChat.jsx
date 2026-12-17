import React, { useState, useRef, useEffect } from 'react';
import { SVG, icons } from '../icons';
import { addToast } from '../toast';
import { askBackend } from '../chatApi';

export default function PanelChat() {
  const [msgs, setMsgs] = useState([]);
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  const send = async () => {
    const t = val.trim();
    if (!t || busy) return;
    const history = msgs.map(m => ({ role: m.r === 'ai' ? 'assistant' : 'user', content: m.t }));
    setMsgs(p => [...p, { r: 'user', t }]);
    setVal('');
    setBusy(true);
    try {
      const answer = await askBackend(t, history);
      setMsgs(p => [...p, { r: 'ai', t: answer }]);
    } catch (err) {
      addToast(`Chat failed: ${err.message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel-mini-chat">
      <div className="panel-mini-label">Quick question</div>
      {msgs.length > 0 && (
        <div className="panel-mini-msgs">
          {msgs.map((m, i) => <div key={i} className={`panel-mini-msg ${m.r}`}>{m.t}</div>)}
          {busy && <div className="panel-mini-msg ai" style={{ opacity: 0.5 }}>Thinking…</div>}
          <div ref={endRef} />
        </div>
      )}
      <div className="panel-mini-row">
        <input
          className="panel-mini-input"
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          placeholder="Ask anything about this role…"
          disabled={busy}
        />
        <button className="panel-mini-send" onClick={send} disabled={busy || !val.trim()} aria-label="Send">
          <SVG paths={icons.send} size={11} stroke="white" sw={2.5} />
        </button>
      </div>
    </div>
  );
}
