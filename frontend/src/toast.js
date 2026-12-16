import { useState, useEffect } from 'react';
import { SVG, icons } from './icons';

let _toastSet = null;
export function addToast(msg, type = 'info') {
  _toastSet && _toastSet(p => [...p, { id: Date.now() + Math.random(), msg, type }]);
}

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  useEffect(() => { _toastSet = setToasts; return () => { _toastSet = null; }; }, []);
  useEffect(() => {
    if (!toasts.length) return;
    const t = toasts[toasts.length - 1];
    const timer = setTimeout(() => setToasts(p => p.filter(x => x.id !== t.id)), 3200);
    return () => clearTimeout(timer);
  }, [toasts]);

  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}
          onClick={() => setToasts(p => p.filter(x => x.id !== t.id))}>
          {t.type === 'success' && <SVG paths={icons.check} size={13} sw={2.5} />}
          {t.type === 'info'    && <SVG paths={icons.info}  size={13} sw={2.5} />}
          {t.type === 'error'   && <SVG paths={icons.gap}   size={13} sw={2.5} />}
          {t.msg}
        </div>
      ))}
    </div>
  );
}
