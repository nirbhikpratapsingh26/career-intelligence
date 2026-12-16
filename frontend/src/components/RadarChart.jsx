import React, { useState, useEffect } from 'react';

const colorForPct = pct => pct >= 75 ? '#4ADE80' : pct >= 45 ? '#FBBF24' : '#F87171';

export default function RadarChart({ skills, animate }) {
  const cx = 130, cy = 130, r = 100;
  const n = skills.length;
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!animate) return;
    let start = null;
    const duration = 1400;
    const raf = requestAnimationFrame(function tick(ts) {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setProgress(p);
      if (p < 1) requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [animate]);

  const ease = t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  const ep = ease(progress);
  const angle = i => (Math.PI * 2 * i / n) - Math.PI / 2;
  const pt = (i, pct) => {
    const a = angle(i);
    const d = (pct / 100) * r * ep;
    return [cx + d * Math.cos(a), cy + d * Math.sin(a)];
  };

  const gridLevels = [25, 50, 75, 100];
  const axes = skills.map((_, i) => { const a = angle(i); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const dataPoints = skills.map((s, i) => pt(i, s.pct));
  const polyPath = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ') + 'Z';

  return (
    <div className="radar-wrap">
      <svg width="260" height="260" viewBox="0 0 260 260" style={{ flexShrink: 0 }}>
        {gridLevels.map(lvl => {
          const pts = skills.map((_, i) => {
            const a = angle(i); const d = (lvl / 100) * r;
            return `${cx + d * Math.cos(a)},${cy + d * Math.sin(a)}`;
          }).join(' ');
          return <polygon key={lvl} points={pts} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />;
        })}
        {axes.map(([x, y], i) => (
          <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
        ))}
        <path d={polyPath} fill="rgba(45,125,210,0.18)" stroke="none" />
        <path d={polyPath} fill="none" stroke="rgba(91,159,232,0.7)" strokeWidth="1.5" strokeLinejoin="round" />
        {dataPoints.map(([x, y], i) => {
          const col = colorForPct(skills[i].pct);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={5} fill={col} stroke="rgba(13,17,23,0.6)" strokeWidth="1.5" />
              <circle cx={x} cy={y} r={9} fill={col} opacity={0.18} />
            </g>
          );
        })}
        {skills.map((s, i) => {
          const a = angle(i);
          const lx = cx + (r + 20) * Math.cos(a);
          const ly = cy + (r + 20) * Math.sin(a);
          const anchor = Math.abs(Math.cos(a)) < 0.1 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
          const col = colorForPct(s.pct);
          return (
            <g key={i}>
              <text x={lx} y={ly - 4} textAnchor={anchor} fill="rgba(240,244,255,0.85)" fontSize="10.5" fontFamily="Inter,sans-serif" fontWeight="600">{s.label}</text>
              <text x={lx} y={ly + 10} textAnchor={anchor} fill={col} fontSize="10" fontFamily="Inter,sans-serif" fontWeight="700">{s.pct}%</text>
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={3} fill="rgba(255,255,255,0.3)" />
      </svg>

      <div style={{ flex: 1 }}>
        <div className="radar-title">Skill match breakdown</div>
        <div className="radar-sub">How your profile maps across the role's requirements. Dots on the outer edge are strong matches — dots near the centre are gaps.</div>
        <div className="radar-legend">
          {skills.map(s => {
            const col = colorForPct(s.pct);
            return (
              <div key={s.label} className="radar-legend-item">
                <div className="radar-legend-dot" style={{ background: col }} />
                <span className="radar-legend-label">{s.label}</span>
                <span className="radar-legend-val" style={{ color: col }}>{s.pct}%</span>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 16, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {[['#4ADE80', 'Strong match (75%+)'], ['#FBBF24', 'Partial (45–74%)'], ['#F87171', 'Gap (below 45%)']].map(([c, l]) => (
            <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: 'rgba(240,244,255,0.5)' }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: c }} />{l}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
