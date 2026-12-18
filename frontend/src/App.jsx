import React, { useState, useRef, useEffect } from 'react';
import { SVG, icons } from './icons';
import { ToastContainer, addToast } from './toast';
import ScoreRing from './components/ScoreRing';
import Bar from './components/Bar';
import RadarChart from './components/RadarChart';
import PanelChat from './components/PanelChat';
import ChatSection from './components/ChatSection';
import { SESSION_ID, API, DOCS } from './session';


const short = n => (n.length > 24 ? n.slice(0, 22) + '…' : n);
const hashStr = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
const errMsg = e => (e instanceof TypeError ? `cannot reach the backend at ${API}` : e.message);

async function postForm(path, form) {
  const res = await fetch(`${API}${path}`, { method: 'POST', body: form });
  let data = null;
  try { data = await res.json(); } catch { /* not json */ }
  if (!res.ok) throw new Error(data?.detail || `server error ${res.status}`);
  return data;
}

function reportText(a) {
  const lines = [
    'Career Intel report',
    `Match score: ${a.score}/100 (${a.score_title})`,
    a.score_desc,
    '',
    'Skills you have:',
    ...a.matched_skills.map(([n, w, ev]) => `  + ${n} (${w})${ev ? ` - "${ev}"` : ''}`),
    '',
    'Gaps:',
    ...a.gap_skills.map(([n, w]) => `  - ${n} (${w})`),
    '',
    a.gap_alert,
  ];
  return lines.join('\n');
}

export default function App() {
  const [phase, setPhase] = useState('hero'); // hero | loading | results
  const [loadLabel, setLoadLabel] = useState('');
  const [resumeTab, setResumeTab] = useState('upload');
  const [resume, setResume] = useState({ name: '', status: 'idle', chunks: 0 });
  const [resumeText, setResumeText] = useState('');
  const [jdTab, setJdTab] = useState('upload');
  const [jd, setJd] = useState({ name: '', status: 'idle', chunks: 0 });
  const [jdText, setJdText] = useState('');
  const [focus, setFocus] = useState('gaps');
  const [ringAnimate, setRingAnimate] = useState(false);
  const [analysisData, setAnalysisData] = useState(null);
  const [online, setOnline] = useState(null);

  // what the backend currently holds, so we only re-send when the source changed
  const files = useRef({ resume: null, job_description: null });
  const indexed = useRef({ resume: null, job_description: null });

  // real backend status (no hard-coded "Online")
  useEffect(() => {
    let alive = true;
    const ping = async () => {
      try { const r = await fetch(`${API}/health`); if (alive) setOnline(r.ok); }
      catch { if (alive) setOnline(false); }
    };
    ping();
    const id = setInterval(ping, 10000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // send the active source (file or pasted text) to the backend if it is not there yet
  const ensureIndexed = async (docType, tab, text) => {
    const f = files.current[docType];
    const sig = tab === 'upload'
      ? (f ? `f:${f.name}:${f.size}:${f.lastModified}` : null)
      : `t:${text.length}:${hashStr(text)}`;
    if (!sig) throw new Error('no file selected');
    if (indexed.current[docType] === sig) return null;
    const form = new FormData();
    form.append('doc_type', docType);
    form.append('session_id', SESSION_ID);
    let data;
    if (tab === 'upload') {
      form.append('file', f);
      data = await postForm('/api/upload', form);
    } else {
      form.append('text', text);
      data = await postForm('/api/upload-text', form);
    }
    indexed.current[docType] = sig;
    DOCS[docType] = (data && data.text) || '';
    return data;
  };

  const onPick = (docType, setDoc, label) => async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';
    files.current[docType] = f;
    indexed.current[docType] = null;
    setPhase('hero');
    setAnalysisData(null);
    setDoc({ name: f.name, status: 'uploading', chunks: 0 });
    try {
      const data = await ensureIndexed(docType, 'upload', '');
      setDoc({ name: f.name, status: 'ready', chunks: data.chunks });
      addToast(`${label} indexed: ${data.chars.toLocaleString()} characters in ${data.chunks} chunks`, 'success');
    } catch (err) {
      setDoc({ name: f.name, status: 'error', chunks: 0 });
      addToast(`${label} upload failed: ${errMsg(err)}`, 'error');
    }
  };

  const resumeReady = resumeTab === 'upload' ? !!resume.name : resumeText.trim().length >= 50;
  const jdReady = jdTab === 'upload' ? !!jd.name : jdText.trim().length >= 50;

  const run = async () => {
    if (phase === 'loading') return;
    if (!resumeReady) {
      addToast(resumeTab === 'upload' ? 'Choose your resume file first.' : 'Paste your resume text first (at least 50 characters).', 'error');
      return;
    }
    if (!jdReady) {
      addToast(jdTab === 'upload' ? 'Choose the job description file first.' : 'Paste the job description first (at least 50 characters).', 'error');
      return;
    }
    setAnalysisData(null);
    setRingAnimate(false);
    setPhase('loading');
    try {
      setLoadLabel('Sending your resume to the backend…');
      await ensureIndexed('resume', resumeTab, resumeText);
      setLoadLabel('Sending the job description to the backend…');
      await ensureIndexed('job_description', jdTab, jdText);
      setLoadLabel('AI is comparing both documents (10–30 s)…');
      const form = new FormData();
      form.append('session_id', SESSION_ID);
      form.append('resume_text', DOCS.resume);
      form.append('jd_text', DOCS.job_description);
      const data = await postForm('/api/analyze', form);
      if (data.error) throw new Error(data.error);
      setAnalysisData(data);
      setPhase('results');
      setTimeout(() => setRingAnimate(true), 150);
    } catch (err) {
      setPhase('hero');
      addToast(`Analysis failed: ${errMsg(err)}`, 'error');
    }
  };

  const copyReport = async () => {
    try { await navigator.clipboard.writeText(reportText(analysisData)); addToast('Report copied to clipboard', 'success'); }
    catch { addToast('Could not copy report', 'error'); }
  };
  const downloadReport = () => {
    const url = URL.createObjectURL(new Blob([reportText(analysisData)], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'career-intel-report.txt'; link.click();
    URL.revokeObjectURL(url);
  };

  const sectionOf = { gaps: 'sec-gaps', experience: 'sec-exp', interview: 'sec-interview' };
  const pickFocus = key => {
    setFocus(key);
    if (phase !== 'results') { addToast('Run the analysis first, then this jumps to that section.', 'info'); return; }
    document.getElementById(sectionOf[key])?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const focusItems = [
    { key: 'gaps',       label: 'Skill gaps',     icon: icons.gap   },
    { key: 'experience', label: 'Experience fit', icon: icons.brief },
    { key: 'interview',  label: 'Interview prep', icon: icons.chat  },
  ];

  const zoneSub = (d, idleText) =>
    d.status === 'ready' ? `✓ ${d.chunks} chunks indexed`
    : d.status === 'uploading' ? 'Uploading and indexing…'
    : d.status === 'error' ? '✗ Failed - choose the file again'
    : idleText;

  const a = analysisData;
  const barAvg = a && a.experience_bars.length
    ? Math.round(a.experience_bars.reduce((s, b) => s + b.pct, 0) / a.experience_bars.length) : null;

  return (
    <>
      <ToastContainer />

      {phase === 'loading' && (
        <div className="loading-overlay">
          <div className="spinner" />
          <div className="loading-label">Analysing your application</div>
          <div className="loading-step">{loadLabel}</div>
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
          <div className="status-pill" style={online === false ? { color: '#F87171', borderColor: 'rgba(248,113,113,.4)', background: 'rgba(248,113,113,.1)' } : undefined}>
            <div className="status-dot" style={online === false ? { background: '#F87171' } : undefined} />
            {online === null ? 'Checking…' : online ? 'Backend online' : 'Backend offline'}
          </div>
          <div className="avatar">NS</div>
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
              <div className={`upload-zone ${resume.status === 'ready' ? 'has-file' : ''}`}>
                <input type="file" accept=".pdf,.docx,.txt" onChange={onPick('resume', setResume, 'Resume')} />
                <div className="upload-icon">
                  <SVG paths={icons.upload} size={17} stroke={resume.status === 'ready' ? '#4ADE80' : '#5B9FE8'} sw={1.75} />
                </div>
                <div className="upload-title">{resume.name ? short(resume.name) : 'Drop resume here'}</div>
                <div className="upload-sub">{zoneSub(resume, 'PDF or Word (.docx)')}</div>
              </div>
            ) : (
              <textarea className="job-textarea" style={{ height: 120 }} value={resumeText}
                onChange={e => { setResumeText(e.target.value); setPhase('hero'); setAnalysisData(null); }}
                placeholder="Paste your resume text here…" />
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
              <div className={`upload-zone ${jd.status === 'ready' ? 'has-file' : ''}`}>
                <input type="file" accept=".pdf,.docx,.txt" onChange={onPick('job_description', setJd, 'Job description')} />
                <div className="upload-icon">
                  <SVG paths={icons.upload} size={17} stroke={jd.status === 'ready' ? '#4ADE80' : '#5B9FE8'} sw={1.75} />
                </div>
                <div className="upload-title">{jd.name ? short(jd.name) : 'Drop job description here'}</div>
                <div className="upload-sub">{zoneSub(jd, 'PDF or Word (.docx)')}</div>
              </div>
            ) : (
              <textarea className="job-textarea" value={jdText}
                onChange={e => { setJdText(e.target.value); setPhase('hero'); setAnalysisData(null); }}
                placeholder="Paste the job description here — the full posting works best…" />
            )}
          </div>

          <div className="panel-section">
            <div className="panel-label">Analysis Focus</div>
            {focusItems.map(({ key, label, icon }) => (
              <button key={key} className={`action-btn ${focus === key ? 'active' : ''}`} onClick={() => pickFocus(key)}>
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
              <p className="hero-sub">Upload or paste your resume and a job description to see your match score, what's missing, and how to close the gap.</p>
              <div className="hero-steps">
                {[
                  { icon: icons.upload, label: 'Add your resume' },
                  { icon: icons.edit,   label: 'Add the job description' },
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

          {phase === 'results' && a && (
            <div className="results">

              <div className="score-card">
                <ScoreRing score={a.score} animate={ringAnimate} />
                <div className="score-meta">
                  <div className="score-eyebrow">Overall match</div>
                  <div className="score-title">{a.score_title}</div>
                  <div className="score-desc">{a.score_desc}</div>
                  <div className="score-tags">
                    {a.score_tags.map((t, i) => <span key={i} className="score-tag">{t}</span>)}
                  </div>
                  <div className="score-desc" style={{ fontSize: 12, opacity: 0.7, marginTop: 10 }}>
                    Checked against your documents: {a.verification.requirements} job requirements found,{' '}
                    {a.verification.evidence_verified} backed by text from your resume
                    {a.verification.downgraded.length > 0 && `, ${a.verification.downgraded.length} claim(s) downgraded for missing evidence`}
                    {a.verification.dropped_not_in_jd.length > 0 && `, ${a.verification.dropped_not_in_jd.length} invented requirement(s) removed`}
                    {(a.verification.not_verifiable || []).length > 0 && `, ${a.verification.not_verifiable.length} soft skill(s) (${a.verification.not_verifiable.slice(0, 2).join(", ")}) cannot be proven from a resume and were not scored`}
                    . Read {a.verification.resume_chars.toLocaleString()} characters of resume and {a.verification.jd_chars.toLocaleString()} of job description.
                  </div>
                  <div className="score-actions">
                    <button className="btn-outline" onClick={downloadReport}>
                      <SVG paths={icons.download} size={12} stroke="currentColor" sw={2} /> Download report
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
                    <span className="badge badge-green">{a.matched_skills.length} matched</span>
                  </div>
                  <div className="skill-list">
                    {a.matched_skills.length === 0 && <div className="skill-item">No job requirement is evidenced in your resume.</div>}
                    {a.matched_skills.map(([n, w, ev], i) => (
                      <div key={i} className="skill-item" title={ev ? `From your resume: ${ev}` : ''} style={{ animationDelay: `${i * 0.06}s` }}>
                        <div className="skill-dot dot-green" />{n}
                        <span className="skill-weight">{w}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card" id="sec-gaps">
                  <div className="card-header">
                    <div className="card-title">Gaps to address</div>
                    <span className="badge badge-red">{a.gap_skills.length} missing</span>
                  </div>
                  <div className="skill-list">
                    {a.gap_skills.length === 0 && <div className="skill-item">No gaps found.</div>}
                    {a.gap_skills.map(([n, w, c], i) => (
                      <div key={i} className="skill-item" style={{ animationDelay: `${i * 0.06}s` }}>
                        <div className={`skill-dot dot-${c}`} />{n}
                        <span className="skill-weight">{w}</span>
                      </div>
                    ))}
                  </div>
                  <div className="gap-alert">{a.gap_alert}</div>
                </div>

                <div className="card" id="sec-exp">
                  <div className="card-header">
                    <div className="card-title">Experience fit</div>
                    {barAvg !== null && <span className="badge badge-amber">{barAvg}% (AI estimate)</span>}
                  </div>
                  <div className="bar-list">
                    {a.experience_bars.map(({ name, pct, color }, i) => (
                      <div key={i} className="bar-item">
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
                <RadarChart skills={a.radar_skills} animate={ringAnimate} />
              </div>

              {a.interview_questions.length > 0 && (
                <div className="interview-card" id="sec-interview">
                  <div className="card-header">
                    <div className="card-title">Likely interview questions</div>
                    <span className="badge badge-blue">{a.interview_questions.length} questions</span>
                  </div>
                  <div className="q-list">
                    {a.interview_questions.map(({ cls, label, text }, i) => (
                      <div key={i} className={`q-item q-${cls}`}>
                        <div className="q-type">{label}</div>
                        <div className="q-text">{text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <ChatSection />
            </div>
          )}
        </main>
      </div>
    </>
  );
}
