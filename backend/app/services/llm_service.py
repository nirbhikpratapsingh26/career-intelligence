import json
import re
import datetime
import requests
from app.config import settings

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL = "openai/gpt-oss-120b"
MAX_DOC_CHARS = 30000

GREEN, AMBER, RED = "#4ADE80", "#FBBF24", "#F87171"


# ------------------------- Groq call -------------------------
def _groq(messages, temperature=0.2, max_tokens=1200, json_mode=False):
    payload = {
        "model": GROQ_MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens + 2000,  # extra room, this model thinks before it answers
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    payload["seed"] = 42
    if "gpt-oss" in GROQ_MODEL:
        payload["reasoning_effort"] = "low"

    resp = requests.post(
        GROQ_URL,
        headers={
            "Authorization": f"Bearer {settings.groq_api_key}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=90,
    )
    try:
        data = resp.json()
    except ValueError:
        raise RuntimeError(f"Groq returned a non-JSON reply (HTTP {resp.status_code})")

    if resp.status_code != 200 or "choices" not in data:
        err = data.get("error", {}) if isinstance(data, dict) else {}
        raise RuntimeError(
            f"Groq API error (HTTP {resp.status_code}): {err.get('message', str(data)[:200])}"
        )
    return data["choices"][0]["message"]["content"]


# ------------------------- Chat -------------------------
def ask_claude(chunks: list, question: str, history: list) -> str:
    context = "\n\n---\n\n".join(chunks) if chunks else "(no documents uploaded yet)"
    system = (
        "You are a career assistant. Answer ONLY from the documents provided. "
        "Each excerpt is labelled [RESUME] or [JOB DESCRIPTION]. "
        "If the documents do not contain the answer, say so plainly. "
        "Never invent skills, employers, dates or numbers."
    )
    messages = [{"role": "system", "content": system}]
    for h in (history or [])[-6:]:
        if (
            isinstance(h, dict)
            and h.get("role") in ("user", "assistant")
            and isinstance(h.get("content"), str)
        ):
            messages.append({"role": h["role"], "content": h["content"]})
    messages.append(
        {"role": "user", "content": f"DOCUMENTS:\n{context}\n\nQUESTION: {question}"}
    )
    try:
        return _groq(messages, temperature=0.3, max_tokens=900)
    except Exception as e:
        return f"Error: {e}"


# --------------------- Text matching helpers ---------------------
_STOP = set(
    """a an and or the of to in for with on at by as is are be this that these those
from using use used strong good basic working knowledge familiarity understanding
exposure experience experienced ability able skills skill proficiency proficient
expertise related relevant including such etc via per into over under across more
least years year plus new""".split()
)


def _stem(t):
    return t[:-1] if len(t) > 3 and t.endswith("s") and not t.endswith("ss") else t


def _tokens(text):
    out = []
    for m in re.findall(r"[a-z0-9][a-z0-9+#]*(?:[-.][a-z0-9+#]+)*", text.lower()):
        parts = re.split(r"[-.]", m)
        for t in [m] + parts if len(parts) > 1 else [m]:
            if len(t) > 1 and t not in _STOP:
                out.append(_stem(t))
    return out


def _tokset(text):
    return set(_tokens(text))


def _cov(needle, hay_set):
    toks = _tokens(needle)
    return sum(t in hay_set for t in toks) / len(toks) if toks else 0.0


def _norm(text):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9+#]+", " ", text.lower())).strip()


def _snippet(resume_text, skill):
    """The resume line that mentions the skill most - real text, not model text."""
    toks = set(_tokens(skill))
    best, best_hits = "", 0
    for line in resume_text.splitlines():
        hits = len(toks & _tokset(line))
        if hits > best_hits:
            best, best_hits = line.strip(), hits
    return best[:160] if best_hits else ""


# --------------------- Build + verify the result ---------------------
BAR_FIELDS = [
    ("years_of_experience", "Years of experience"),
    ("industry_relevance", "Industry relevance"),
    ("role_level_match", "Role level match"),
    ("technical_stack", "Technical stack"),
    ("domain_knowledge", "Domain knowledge"),
]
WEIGHT = {"required": 2, "preferred": 1}
VALUE = {"full": 1.0, "partial": 0.5, "none": 0.0}
RADAR_PCT = {"full": 92, "partial": 55, "none": 12}
QTYPES = {
    "behavioral": ("behavioral", "Behavioural"),
    "behavioural": ("behavioral", "Behavioural"),
    "technical": ("technical", "Technical"),
    "gap": ("gap", "Gap area"),
}


_EDU_RE = re.compile(r"bachelor|master|b\.?\s?sc|b\.?\s?s\.?\b|b\.?\s?tech|b\.?\s?e\.?\b|m\.?\s?sc|degree|ph\.?d|diploma|university|college", re.I)


def _num(v):
    try:
        x = float(v)
        return x if x >= 0 else None
    except (TypeError, ValueError):
        return None


_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
_MON = "(?:" + "|".join(_MONTHS) + ")[a-z]*\\.?"
_RANGE_RE = re.compile(
    r"(?:(" + _MON + r")\s+)?((?:19|20)\d{2})\s*(?:-|\u2013|\u2014|to)\s*"
    r"(?:(?:(" + _MON + r")\s+)?((?:19|20)\d{2})|(present|current|now|today|ongoing))",
    re.I,
)


def _career_years(text):
    """Total years covered by all dated ranges in the resume (overlaps merged).
    Used only as an upper limit for the AI's own estimate."""
    today = datetime.date.today()
    now = today.year + (today.month - 1) / 12.0

    def pos(mon, year):
        m = _MONTHS.index(mon[:3].lower()) if mon else 0
        return int(year) + m / 12.0

    spans = []
    for m in _RANGE_RE.finditer(text):
        m1, y1, m2, y2, pres = m.groups()
        start = pos(m1, y1)
        end = now if pres else pos(m2, y2) + (1 / 12.0 if m2 else 1.0)
        if end > now:
            end = now
        if end > start:
            spans.append((start, end))
    if not spans:
        return None
    spans.sort()
    total, cur_s, cur_e = 0.0, spans[0][0], spans[0][1]
    for a, b in spans[1:]:
        if a <= cur_e:
            cur_e = max(cur_e, b)
        else:
            total += cur_e - cur_s
            cur_s, cur_e = a, b
    return total + (cur_e - cur_s)


def _color(p):
    return GREEN if p >= 75 else AMBER if p >= 45 else RED


def _build_result(raw, resume_text, jd_text, jd_thr=0.6):
    if not isinstance(raw, dict) or not isinstance(raw.get("requirements"), list):
        raise ValueError("The model did not return a requirements list")

    resume_set, jd_set = _tokset(resume_text), _tokset(jd_text)
    resume_norm = _norm(resume_text)

    reqs, seen, not_in_jd, downgraded, not_verifiable = [], set(), [], [], []
    soft_pool = []
    cand_years = _num(raw.get("candidate_years"))
    career = _career_years(resume_text)
    if career is not None:
        if cand_years is None or cand_years > career + 0.5:
            # the AI cannot claim more years than the resume dates cover
            cand_years = round(career, 1)
    years_ev = str(raw.get("years_evidence") or "").strip()[:200]
    if years_ev and not (
        _norm(years_ev) in resume_norm or _cov(years_ev, resume_set) >= 0.7
    ):
        years_ev = ""

    for r in raw["requirements"][:20]:
        if not isinstance(r, dict):
            continue
        skill = str(r.get("skill") or "").strip()
        if not skill or skill.lower() in seen:
            continue
        seen.add(skill.lower())

        kind = str(r.get("kind") or "technical").lower()
        if re.search(r"onsite|on-site|hybrid|relocat|in office|in-office|work authori|visa|salary|days per week|complying|comply with|laws and regulations|code of conduct|equal opportunity", skill, re.I):
            kind = "logistics"
        if re.search(r"willingness|eager|motivated|passion", skill, re.I):
            kind = "logistics"
        if kind == "technical" and re.search(r"dataset|data set|big data|large data|data volume", skill, re.I):
            kind = "capability"
        if kind not in ("technical", "capability", "soft", "experience", "education", "logistics", "other"):
            kind = "technical"
        req_years = _num(r.get("required_years")) if kind == "experience" else None
        if kind == "experience" and req_years is None:
            kind = "technical"

        # 1) a requirement must really appear in the job description
        if kind == "experience":
            in_jd = re.search(r"\b%d\b" % int(req_years), jd_text) is not None
        else:
            in_jd = _cov(skill, jd_set) >= (min(0.5, jd_thr) if kind == "capability" else jd_thr)
        if not in_jd:
            not_in_jd.append(skill)
            continue

        importance = "required" if str(r.get("importance")).lower() == "required" else "preferred"
        match = str(r.get("match")).lower()
        if match not in VALUE:
            match = "none"
        evidence = str(r.get("evidence") or "").strip()[:200]
        ev_ok = bool(evidence) and (
            _norm(evidence) in resume_norm
            or (len(_tokens(evidence)) >= 3 and _cov(evidence, resume_set) >= 0.75)
        )

        if kind == "experience":
            # 2a) years are compared as NUMBERS: candidate years vs required years
            if cand_years is not None:
                before = match
                if cand_years >= req_years:
                    match = "full"
                elif False:  # years are pass or fail: fewer than required is a gap
                    match = "partial"
                else:
                    match = "none"
                if match != before:
                    downgraded.append(skill)
                evidence = (
                    f"{cand_years:g} years in your resume vs {req_years:g}+ required"
                    + (f" - {years_ev}" if years_ev else "")
                )
            else:
                match, evidence = "none", ""
        elif kind == "education":
            # 2b) a degree is checked by evidence, not by word overlap
            if match != "none" and not ev_ok:
                snip = _snippet(resume_text, "bachelor master degree university college diploma")
                if snip and _EDU_RE.search(resume_text):
                    match, evidence = "partial", snip
                    downgraded.append(skill)
                else:
                    match, evidence = "none", ""
                    downgraded.append(skill)
            if match == "none":
                evidence = ""
        elif kind == "logistics":
            not_verifiable.append(skill)
            continue
        elif kind == "capability":
            # 2c) an ability described in words (large datasets, cross-functional work...):
            # the quote from the resume must be real text, wording may differ
            if match != "none" and not ev_ok:
                snip = _snippet(resume_text, skill)
                match, evidence = ("partial", snip) if snip else ("none", "")
                downgraded.append(skill)
            elif match == "none":
                evidence = ""
        elif kind == "soft":
            # 2c) soft skills cannot be proven from a resume: only keep them
            # when the resume actually shows something, never count them as a gap
            if match == "none" or not ev_ok:
                soft_pool.append({"skill": skill, "label": (str(r.get("label") or skill).strip() or skill)[:14], "importance": importance, "match": match if ev_ok else "none", "evidence": evidence if ev_ok else ""})
                not_verifiable.append(skill)
                continue
        elif match != "none":
            # 2d) tools and skills: the claim needs real text in the resume
            cov = _cov(skill, resume_set)
            before = match
            if match == "full":
                if not ((bool(r.get("related_match")) and ev_ok) or (ev_ok and cov >= 0.5) or cov >= 0.8):
                    match = "partial" if (ev_ok or cov >= 0.4) else "none"
            elif not (ev_ok or cov >= 0.4):
                match = "none"
            if match != before:
                downgraded.append(skill)
            if match == "none":
                evidence = ""
            elif not ev_ok:
                evidence = _snippet(resume_text, skill)
        else:
            evidence = ""

        label = (str(r.get("label") or skill).strip() or skill)[:14]
        reqs.append(
            {
                "skill": skill,
                "label": label,
                "importance": importance,
                "match": match,
                "evidence": evidence,
            }
        )

    low_conf = False
    if len(reqs) < 5 and soft_pool:
        # a job description made almost only of soft skills: score those too, but say so
        reqs.extend(soft_pool)
        names = {c["skill"] for c in soft_pool}
        not_verifiable[:] = [n for n in not_verifiable if n not in names]
        low_conf = True
    if len(reqs) < 3:
        raise ValueError(
            "Could not find enough requirements in the job description. "
            f"Is the second document really a job description? (model listed {len(raw['requirements'])}, "
            f"not found in the job description: {len(not_in_jd)}, not scored: {len(not_verifiable)})"
        )

    # score is computed, not guessed: required = 2 points, preferred = 1 point,
    # full match counts 100%, partial 50%, none 0%
    total = sum(WEIGHT[c["importance"]] for c in reqs)
    got = sum(WEIGHT[c["importance"]] * VALUE[c["match"]] for c in reqs)
    score = round(100 * got / total)

    def imp(c):
        return c["importance"].capitalize()

    matched = [[c["skill"], imp(c), c["evidence"]] for c in reqs if c["match"] == "full"]
    gap_src = sorted(
        [c for c in reqs if c["match"] != "full"],
        key=lambda c: (c["importance"] != "required", c["match"] != "none"),
    )
    gaps = [
        [
            c["skill"],
            f"Partial - {imp(c)}" if c["match"] == "partial" else imp(c),
            "red" if (c["importance"] == "required" and c["match"] == "none") else "amber",
        ]
        for c in gap_src
    ]

    req_none = [c["skill"] for c in reqs if c["importance"] == "required" and c["match"] == "none"]
    req_part = [c["skill"] for c in reqs if c["importance"] == "required" and c["match"] == "partial"]
    pref_gap = [c["skill"] for c in reqs if c["importance"] == "preferred" and c["match"] != "full"]
    if req_none:
        alert = "Required, with no evidence in your resume: " + ", ".join(req_none[:4]) + "."
    elif req_part:
        alert = "Required but only partly shown: " + ", ".join(req_part[:4]) + "."
    elif pref_gap:
        alert = "All required items are covered. Missing preferred: " + ", ".join(pref_gap[:4]) + "."
    else:
        alert = "Every requirement found in the job description has evidence in your resume."

    title = (
        "Strong match" if score >= 85
        else "Good match with gaps" if score >= 70
        else "Partial match" if score >= 50
        else "Weak match"
    )

    bars_raw = raw.get("experience_bars") if isinstance(raw.get("experience_bars"), dict) else {}
    bars = []
    for key, name in BAR_FIELDS:
        try:
            p = max(0, min(100, int(round(float(bars_raw[key])))))
        except (KeyError, TypeError, ValueError):
            continue
        bars.append({"name": name, "pct": p, "color": _color(p)})

    ordered = sorted(reqs, key=lambda c: c["importance"] != "required")[:8]
    radar = [{"label": c["label"], "pct": RADAR_PCT[c["match"]]} for c in ordered]

    questions = []
    for q in (raw.get("interview_questions") or [])[:6]:
        if isinstance(q, dict) and str(q.get("text") or "").strip():
            cls, label = QTYPES.get(str(q.get("type")).lower(), ("behavioral", "Behavioural"))
            questions.append({"cls": cls, "label": label, "text": str(q["text"]).strip()})
    questions = questions[:4]

    n_full = len(matched)
    return {
        "score": score,
        "score_title": title,
        "score_desc": str(raw.get("summary") or "").strip(),
        "score_tags": (["Low confidence: few verifiable requirements"] if low_conf else []) + [
            f"{n_full}/{len(reqs)} requirements matched",
            f"{len(req_none) + len(req_part)} required gap(s)",
            f"{len(pref_gap)} preferred gap(s)",
        ],
        "matched_skills": matched,
        "gap_skills": gaps,
        "gap_alert": alert,
        "experience_bars": bars,
        "interview_questions": questions,
        "radar_skills": radar,
        "verification": {
            "requirements": len(reqs),
            "evidence_verified": sum(1 for c in reqs if c["match"] != "none"),
            "downgraded": downgraded,
            "dropped_not_in_jd": not_in_jd,
            "not_verifiable": not_verifiable,
            "low_confidence": low_conf,
            "resume_chars": len(resume_text),
            "jd_chars": len(jd_text),
            "model": GROQ_MODEL,
        },
    }


# ------------------------- Analysis -------------------------
_PROMPT_HEAD = """You compare a RESUME with a JOB DESCRIPTION. Use only the text provided below. Today's date is __TODAY__.

Step 1. List the distinct requirements stated in the JOB DESCRIPTION (skills, tools, degree, years of experience, certifications). Maximum 16. Go through the job description line by line and include EVERY requirement, also items described as a plus, preferred or nice to have. Do not skip any. Each one must be something the job description actually says. Never add requirements from your own knowledge of this kind of role. Ignore company boilerplate: about-the-company text, benefits, equal opportunity statements, and generic clauses such as complying with laws, regulations, policies or the code of conduct. Do include the main domain areas the responsibilities centre on (for example credit strategy, lending, clinical, fleet operations) as "capability" items. If a requirement offers alternatives (for example "audience segmentation or marketing mix modeling"), the candidate meets it with ANY one of them, so make it ONE item. A list introduced by "such as" or "e.g." is ONE item, not one item per tool. Judge capabilities by meaning, not exact words: building executive dashboards, presenting to stakeholders or explaining findings to business teams counts as data storytelling; analysing email, paid search, social or partner campaign results counts as cross-channel performance; a degree in analytics, data science, business analytics, statistics, economics, engineering or finance counts as a quantitative degree. Hedged wording such as "often", "typically", "common plus" or "nice to have" means preferred.
Give each requirement a "kind":
- "technical": a NAMED tool, language or platform (for example Python, SQL, Tableau, Databricks).
- "capability": an ability or activity described in words (for example working with large datasets (record or row counts such as 1M+ records or 50M rows are concrete proof), translating business questions into reports, cross-functional work, building dashboards). Mark it "full" when the resume shows a concrete example of doing it (a project, a number, a result).
- "soft": communication, teamwork, organisational, leadership, problem-solving and similar personal qualities.
- "experience": a number of years of experience (also fill "required_years" with that number, e.g. 3 for "3+ years").
- "education": a degree or academic qualification.
- "logistics": working conditions that a resume cannot show: office location, onsite or remote days, travel, salary, contract length, work authorization, schedule.
- "other": anything else (certification, language).
Step 2. For each requirement decide how the RESUME matches:
- "full": the resume explicitly names this skill, tool or credential (or an obvious synonym). Also "full" when the job description names a CATEGORY (for example cloud platforms, BI tools, SIEM, databases, data warehouses, CI/CD tools) or gives examples or says "or similar", and the resume shows ANY tool of that category (Azure or AWS or GCP for cloud; Power BI or Tableau or Looker for BI), or when the resume has a clearly equivalent tool of the same category as the one named (Azure for AWS, Power BI for Tableau, GitHub Actions for Jenkins, Terraform for CloudFormation). In those cases set "related_match" to true and quote the resume text that shows the tool. Programming languages are NOT interchangeable. For education: the resume shows that degree level or higher in the same or a closely related field.
- "partial": the resume shows something adjacent but not the thing itself (for example "machine learning" does not prove "scikit-learn"), or the credential is still in progress.
- "none": nothing in the resume supports it.
For "full" and "partial" copy a short evidence quote (max 15 words) EXACTLY as written in the resume. For "none" use an empty string. For soft skills use "none" unless the resume states a concrete example. Choose "full" whenever the resume contains a concrete example of the requirement; choose "partial" only when the resume covers just a small part of it.
Importance: if the item itself says preferred, plus, beneficial, nice to have or bonus, it is "preferred", even when it sits under a Required heading. Otherwise items under Required, Requirements or Qualifications headings are "required". Never mark an item "required" when its own wording says it is only preferred.
Step 3. Work out "candidate_years": the total years of professional work experience in roles relevant to this job, calculated from the dates in the RESUME (treat "Present" as today's date). Give the exact resume text with the dates as "years_evidence".

The summary must talk only about skills, tools and experience. Do not comment on location, visa, salary or personal circumstances. Only mention gaps that appear in your requirements list with match partial or none; never call soft skills gaps.

Return ONE JSON object with exactly these keys:
{
  "requirements": [
    {"skill": "short name, max 6 words", "label": "max 14 characters", "kind": "technical or capability or soft or experience or education or logistics or other", "required_years": number or null, "importance": "required or preferred", "match": "full or partial or none", "evidence": "exact quote from the resume or empty", "related_match": true or false}
  ],
  "candidate_years": number,
  "years_evidence": "exact text from the resume showing the dates used",
  "summary": "2 sentences about the fit that name concrete strengths and gaps found in these documents",
  "experience_bars": {"years_of_experience": 0-100, "industry_relevance": 0-100, "role_level_match": 0-100, "technical_stack": 0-100, "domain_knowledge": 0-100},
  "interview_questions": [{"type": "behavioral or technical or gap", "text": "question"}]
}
interview_questions: exactly 4 - one behavioral, one technical, one about a real gap you found, one more behavioral. Each must refer to something specific in the documents.
"""


def analyze_match(resume_text: str, jd_text: str) -> dict:
    resume_text = resume_text.strip()[:MAX_DOC_CHARS]
    jd_text = jd_text.strip()[:MAX_DOC_CHARS]

    prompt = (
        _PROMPT_HEAD.replace("__TODAY__", datetime.date.today().isoformat())
        + "\nRESUME:\n<<<\n" + resume_text + "\n>>>\n"
        + "\nJOB DESCRIPTION:\n<<<\n" + jd_text + "\n>>>\n"
    )
    content = _groq(
        [
            {"role": "system", "content": "You output only a valid JSON object."},
            {"role": "user", "content": prompt},
        ],
        temperature=0,
        max_tokens=2500,
        json_mode=True,
    )

    try:
        raw = json.loads(content)
    except ValueError:
        m = re.search(r"\{.*\}", content, re.S)
        if not m:
            raise RuntimeError("The model reply was not JSON")
        raw = json.loads(m.group(0))

    try:
        return _build_result(raw, resume_text, jd_text)
    except ValueError:
        return _build_result(raw, resume_text, jd_text, jd_thr=0.34)
