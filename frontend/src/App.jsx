import React, { useState } from 'react';
import { SVG, icons } from './icons';
import { ToastContainer, addToast } from './toast';
import ScoreRing from './components/ScoreRing';
import Bar from './components/Bar';
import RadarChart from './components/RadarChart';
import PanelChat from './components/PanelChat';
import ChatSection from './components/ChatSection';
import {
  LOAD_STEPS, MATCH_BARS, RADAR_SKILLS,
  INTERVIEW_QUESTIONS, MATCHED_SKILLS, GAP_SKILLS,
} from './data';

export const SESSION_ID = 'sess_' + Math.random().toString(36).substr(2, 9);
export const API = 'http://localhost:8000';

export default function App() {
  const [phase, setPhase] = useState('hero');
  const [loadStep, setLoadStep] = useState(0);
  const [resumeTab, setResumeTab] = useState('upload');
  const [resumeName, setResumeName] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [jdTab, setJdTab] = useState('paste');
  const [jdName, setJdName] = useState('');
  const [jdText, setJdText] = useState('');
  const [focus, setFocus] = useState('gaps');
  const [ringAnimate, setRingAnimate] = useState(false);

  const handleResume = async e => {
    if (!e.target.files?.[0]) return;
    const file = e.target.files[0];
    const name = file.name;
    setResumeName(name.length > 24 ? name.slice(0, 22) + '…' : name);
    addToast('Uploading resume…', 'info');
    const form = new FormData();
    form.append('file', file);
    form.append('doc_type', 'resume');
    form.append('session_id', SESSION_ID);
    try {
      const res = await fetch(`${API}/api/upload`, { method: 'POST', body: form });
      const data = await res.json();
      if (data.success) addToast(`✅ Resume ready! (${data.chunks} chunks)`, 'success');
      else addToast('❌ Upload failed', 'error');
    } catch { addToast('❌ Backend not running on port 8000', 'error'); }
  };

  const handleJdFile = async e => {
    if (!e.target.files?.[0]) return;
    const file = e.target.files[0];
    const name = file.name;
    setJdName(name.length > 24 ? name.slice(0, 22) + '…' : name);
    addToast('Uploading job description…', 'info');
    const form = new FormData();
    form.append('file', file);
    form.append('doc_type', 'job_description');
    form.append('session_id', SESSION_ID);
    try {
      const res = await fetch(`${API}/api/upload`, { method: 'POST', body: form });
      const data = await res.json();
      if (data.success) addToast(`✅ JD ready! (${data.chunks} chunks)`, 'success');
      else addToast('❌ Upload failed', 'error');
    } catch { addToast('❌ Backend not running on port 8000', 'error'); }
  };

  const run = () => {
    setPhase('loading');
    setLoadStep(0);
    let i = 0;
    const iv = setInterval(() => {
      i++;
      if (i < LOAD_STEPS.length) setLoadStep(i);
      else clearInterval(iv);
    }, 420);
    setTimeout(() => {
      clearInterval(iv);
      setPhase('results');
      setTimeout(() => setRingAnimate(true), 150);
    }, 2700);
  };

  const downloadPDF = () => addToast('PDF report saved to your downloads', 'success');
  const copyReport = () => {
    const r = `Career Intel Analysis\nMatch Score: 72/100\n\nStrengths: Python, REST APIs, PostgreSQL, Git/CI/CD, Agile, Team leadership\nGaps: Kubernetes (Required), Terraform (Required), GraphQL (Preferred), Redis (Preferred)\n\nRecommendation: Strong candidate. Address Kubernetes and Terraform gaps first.`;
    try { navigator.clipboard.writeText(r); addToast('Report copied to clipboard', 'success'); }
    catch { addToast('Could not copy report', 'error'); }
  };

  const focusItems = [
    { key: 'gaps',       label: 'Skill gaps',     icon: icons.gap   },
    { key: 'experience', label: 'Experience fit', icon: icons.brief  },
    { key: 'interview',  label: 'Interview prep', icon: icons.chat   },
  ];

  return (
    <>
      <ToastContainer />
      {phase === 'loading' && (
        <div className="loading-overlay">
          <div className="spinner" />
          <div className="loading-label">Analysing your application</div>
          <div className="loading-step">{LOAD_STEPS[loadStep]}</div>
        </div>
      )}
      <header className="topbar">
        <div className="logo">
          <div className="logo-mark">
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
              <path d="M6 1L10.5 3.5V8.5L6 11L1.5 8.5V3.5L6 1Z" fill="white" opacity="0.9" />
            </svg>
          </div>
          <span className="logo-text">Career<span>Intel</span></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div className="status-pill"><div className="status-dot" />Online</div>
          <div className="avatar">JK</div>
        </div>
      </header>
      <div className="layout">
        <aside className="left-panel">
          <div className="panel-section">
            <div className="panel-label">Your Resume</div>
            <div className="tab-toggle">
              <button className={`tab-btn ${resumeTab === 'upload' ? 'active' : ''}`} onClick={() => setResumeTab('upload')}>
                <SVG paths={icons.upload} size={12} stroke="currentColor" sw={2} /> Upload PDF
              </button>
              <button className={`tab-btn ${resumeTab === 'paste' ? 'active' : ''}`} onClick={() => setResumeTab('paste')}>
                <SVG paths={icons.edit} size={12} stroke="currentColor" sw={2} /> Paste text
              </button>
            </div>
            {resumeTab === 'upload' ? (
              <div className={`upload-zone ${resumeName ? 'has-file' : ''}`}>
                <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleResume} />
                <div className="upload-icon">
                  <SVG paths={icons.upload} size={17} stroke={resumeName ? '#4ADE80' : '#5B9FE8'} sw={1.75} />
                </div>
                <div className="upload-title">{resumeName || 'Drop resume here'}</div>
                <div className="upload-sub">{resumeName ? '✓ Ready to analyse' : 'PDF, Word, or plain text'}</div>
              </div>
            ) : (
              <textarea className="job-textarea" style={{ height: 120 }} value={resumeText}
                onChange={e => setResumeText(e.target.value)} placeholder="Paste your resume text here…" />
            )}
          </div>
          <div className="panel-section">
            <div className="panel-label">Job Description</div>
            <div className="tab-toggle">
              <button className={`tab-btn ${jdTab === 'upload' ? 'active' : ''}`} onClick={() => setJdTab('upload')}>
                <SVG paths={icons.upload} size={12} stroke="currentColor" sw={2} /> Upload PDF
              </button>
              <button className={`tab-btn ${jdTab === 'paste' ? 'active' : ''}`} onClick={() => setJdTab('paste')}>
                <SVG paths={icons.edit} size={12} stroke="currentColor" sw={2} /> Paste text
              </button>
            </div>
            {jdTab === 'upload' ? (
              <div className={`upload-zone ${jdName ? 'has-file' : ''}`}>
                <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleJdFile} />
                <div className="upload-icon">
                  <SVG paths={icons.upload} size={17} stroke={jdName ? '#4ADE80' : '#5B9FE8'} sw={1.75} />
                </div>
                <div className="upload-title">{jdName || 'Drop job description here'}</div>
                <div className="upload-sub">{jdName ? '✓ Ready to analyse' : 'PDF or Word file'}</div>
              </div>
            ) : (
              <textarea className="job-textarea" value={jdText}
                onChange={e => setJdText(e.target.value)}
                placeholder="Paste the job description here — the full posting works best…" />
            )}
          </div>
          <div className="panel-section">
            <div className="panel-label">Analysis Focus</div>
            {focusItems.map(({ key, label, icon }) => (
              <button key={key} className={`action-btn ${focus === key ? 'active' : ''}`} onClick={() => setFocus(key)}>
                <SVG paths={icon} size={14} stroke="currentColor" sw={2} />{label}
              </button>
            ))}
            <PanelChat />
          </div>
          <div className="panel-section">
            <button className="run-btn" onClick={run} disabled={phase === 'loading'}>
              <SVG paths={icons.sparkle} size={14} stroke="white" sw={2.5} />
              Analyse application
            </button>
          </div>
        </aside>
        <main className="workspace">
          {phase === 'hero' && (
            <div className="hero-state">
              <h1 className="hero-headline">Know exactly where you <em>fit</em></h1>
              <p className="hero-sub">Upload your resume and a job description to see your match score, what's missing, and how to close the gap.</p>
              <div className="hero-steps">
                {[
                  { icon: icons.upload, label: 'Upload your resume' },
                  { icon: icons.edit,   label: 'Paste the job description' },
                  { icon: icons.signal, label: 'Get your analysis' },
                ].map(({ icon, label }, idx) => (
                  <React.Fragment key={idx}>
                    <div className="hero-step">
                      <div className="step-bubble"><SVG paths={icon} size={19} stroke="#2D7DD2" sw={1.75} /></div>
                      <div className="step-label">{label}</div>
                    </div>
                    {idx < 2 && <div className="step-connector" />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
          {phase === 'results' && (
            <div className="results">
              <div className="score-card">
                <ScoreRing score={72} animate={ringAnimate} />
                <div className="score-meta">
                  <div className="score-eyebrow">Overall match</div>
                  <div className="score-title">Strong candidate with key gaps</div>
                  <div className="score-desc">Your background aligns well with core requirements. Two technical skills are missing, but your experience level and domain knowledge are a solid fit.</div>
                  <div className="score-tags">
                    <span className="score-tag">Senior-level match</span>
                    <span className="score-tag">Domain relevant</span>
                    <span className="score-tag">2 skill gaps</span>
                  </div>
                  <div className="score-actions">
                    <button className="btn-outline" onClick={downloadPDF}>
                      <SVG paths={icons.download} size={12} stroke="currentColor" sw={2} /> Download PDF
                    </button>
                    <button className="btn-outline" onClick={copyReport}>
                      <SVG paths={icons.copy} size={12} stroke="currentColor" sw={2} /> Copy report
                    </button>
                  </div>
                </div>
              </div>
              <div className="three-col">
                <div className="card">
                  <div className="card-header">
                    <div className="card-title">Skills you have</div>
                    <span className="badge badge-green">8 matched</span>
                  </div>
                  <div className="skill-list">
                    {MATCHED_SKILLS.map(([n, w], i) => (
                      <div key={n} className="skill-item" style={{ animationDelay: `${i * 0.06}s` }}>
                        <div className="skill-dot dot-green" />{n}
                        <span className="skill-weight">{w}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card">
                  <div className="card-header">
                    <div className="card-title">Gaps to address</div>
                    <span className="badge badge-red">2 missing</span>
                  </div>
                  <div className="skill-list">
                    {GAP_SKILLS.map(([n, w, c], i) => (
                      <div key={n} className="skill-item" style={{ animationDelay: `${i * 0.06}s` }}>
                        <div className={`skill-dot dot-${c}`} />{n}
                        <span className="skill-weight">{w}</span>
                      </div>
                    ))}
                  </div>
                  <div className="gap-alert">Kubernetes and Terraform are in the job title context — prioritise these two.</div>
                </div>
                <div className="card">
                  <div className="card-header">
                    <div className="card-title">Experience fit</div>
                    <span className="badge badge-amber">73%</span>
                  </div>
                  <div className="bar-list">
                    {MATCH_BARS.map(({ name, pct, color }, i) => (
                      <div key={name} className="bar-item">
                        <div className="bar-meta">
                          <span className="bar-name">{name}</span>
                          <span className="bar-pct">{pct}%</span>
                        </div>
                        <Bar pct={pct} color={color} delay={i * 100} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="gap-chart-card">
                <RadarChart skills={RADAR_SKILLS} animate={ringAnimate} />
              </div>
              <div className="interview-card">
                <div className="card-header">
                  <div className="card-title">Likely interview questions</div>
                  <span className="badge badge-blue">4 questions</span>
                </div>
                <div className="q-list">
                  {INTERVIEW_QUESTIONS.map(({ cls, label, text }, i) => (
                    <div key={i} className={`q-item q-${cls}`}>
                      <div className="q-type">{label}</div>
                      <div className="q-text">{text}</div>
                    </div>
                  ))}
                </div>
              </div>
              <ChatSection />
            </div>
          )}
        </main>
      </div>
    </>
  );
}