import React, { useState, useEffect } from 'react';

export default function ScoreRing({ score, animate }) {
  const [display, setDisplay] = useState(0);
  const C = 2 * Math.PI * 48;
  const offset = C - (score / 100) * C;

  useEffect(() => {
    if (!animate) return;
    let cur = 0;
    const step = () => {
      cur = Math.min(cur + 2, score);
      setDisplay(cur);
      if (cur < score) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [animate, score]);

  return (
    <div className="ring-wrap">
      <svg width="120" height="120" viewBox="0 0 120 120">
        <circle className="ring-track" cx="60" cy="60" r="48" />
        <circle
          className="ring-fill"
          cx="60" cy="60" r="48"
          strokeDasharray={C}
          strokeDashoffset={animate ? offset : C}
          style={{ transition: animate ? 'stroke-dashoffset 1.5s cubic-bezier(0.4,0,0.2,1)' : 'none' }}
        />
      </svg>
      <div className="ring-center">
        <div className="ring-num">{display}</div>
        <div className="ring-denom">/ 100</div>
      </div>
    </div>
  );
}
