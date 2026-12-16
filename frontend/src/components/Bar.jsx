import React, { useState, useEffect } from 'react';

export default function Bar({ pct, color, delay = 0 }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setW(pct), delay + 100);
    return () => clearTimeout(t);
  }, [pct, delay]);

  return (
    <div className="bar-track">
      <div className="bar-fill" style={{ width: `${w}%`, background: color, transitionDelay: `${delay}ms` }} />
    </div>
  );
}
