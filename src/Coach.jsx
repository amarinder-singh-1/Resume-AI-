import React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Brain,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Copy,
  Download,
  FileCheck2,
  FilePenLine,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  PencilLine,
  RotateCcw,
  Sparkles,
  Telescope,
} from "lucide-react";
import { rewrite } from "./api.js";

function downloadText(e, t) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([e], {
      type: "text/plain;charset=utf-8",
    }),
  );
  a.download = t;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function ReportNav({ section, go }) {
  return (
    <div className="report-nav" role="group" aria-label="Report sections">
      {[
        ["overview", "Overview", LayoutDashboard],
        ["meaning", "Semantic match", Brain],
        ["writing", "Writing coach", FilePenLine],
        ["career", "Career plan", GraduationCap],
        ["kit", "Application kit", BriefcaseBusiness],
      ].map(([a, n, Icon]) => (
        <button key={a} aria-pressed={section === a} onClick={() => go(a)}>
          <Icon size={17} />
          {n}
        </button>
      ))}
    </div>
  );
}
function SemanticMatch({ data, guide }) {
  const [selected, setSelected] = React.useState(0),
    match = data.pairs[selected];
  return match ? (
    <div className="semantic-grid">
      <section className="panel match-list">
        <div className="panel-head">
          <h2>
            <ListChecks size={20} />
            {" Job requirements"}
          </h2>
          <span className="small-count">
            {data.pairs.length}
            {" passages"}
          </span>
        </div>
        <p className="caption">
          Choose a passage to see the closest line in your resume.
        </p>
        <div className="pair-list">
          {data.pairs.map((s, r) => (
            <button
              aria-pressed={selected === r}
              key={r}
              onClick={() => setSelected(r)}
            >
              <span>{s.job}</span>
              <b>{s.score}%</b>
              <ChevronRight size={17} />
            </button>
          ))}
        </div>
        {data.limited && (
          <p className="caption">
            Showing up to 32 job passages and comparing up to 64 resume
            passages.
          </p>
        )}
      </section>
      <div>
        <section className="panel meaning-summary">
          <div>
            <div className="eyebrow">Semantic match</div>
            <strong>{data.score}%</strong>
          </div>
          <p>
            {"Average similarity across "}
            {data.pairs.length}
            {" job"} {data.pairs.length === 1 ? "passage" : "passages"}. MiniLM
            compared each with {data.lines}
            {" resume "}
            {data.lines === 1 ? "passage" : "passages"}.
          </p>
        </section>
        <section className="panel mt-4 match-detail" aria-live="polite">
          <div className="panel-head">
            <h2>
              <Telescope size={20} />
              {" Closest evidence"}
            </h2>
            <span className="pill">{match.score}% similarity</span>
          </div>
          <h3>Job posting</h3>
          <p>{match.job}</p>
          <h3>Resume</h3>
          <p className="excerpt">{match.evidence}</p>
          <div className="caption flex items-start gap-2">
            <CircleAlert size={16} />
            <span>
              {match.shared.length
                ? "Both passages mention " +
                  match.shared.join(", ") +
                  ". Check the wording to see how the tools or skills were used."
                : "These passages have no recognized skill names in common. Related topics alone can give a match."}
            </span>
          </div>
          <button className="mini-action mt-4" onClick={guide}>
            {"How this is calculated "}
            <ArrowUpRight size={16} />
          </button>
        </section>
      </div>
    </div>
  ) : (
    <section className="panel">
      <h2>{data.available ? "No passages to compare" : "Model unavailable"}</h2>
      <p className="muted mt-2">
        {data.available
          ? "Add more detail to both texts, including a short description of your work."
          : "Check the models folder and Python dependencies, then restart the app. Other report features still work."}
      </p>
    </section>
  );
}
function WritingChecks({ checks, issues }) {
  const a = checks.filter((n) => n.ok).length;
  return (
    <aside>
      <section className="panel review-summary">
        <div className="panel-head">
          <h2>
            <FileCheck2 size={20} />
            {" Resume quality"}
          </h2>
          <span className="pill">
            {a}/{checks.length}
            {" checks"}
          </span>
        </div>
        <div className="quality-bar">
          {checks.map((n) => (
            <i key={n.label} className={n.ok ? "pass" : ""} />
          ))}
        </div>
        {checks.map((n) => (
          <div className="review-item" key={n.label}>
            {n.ok ? (
              <CircleCheck size={17} />
            ) : (
              <CircleAlert className="warning" size={17} />
            )}
            <div>
              <b>{n.label}</b>
              {!n.ok && <p>{n.tip}</p>}
            </div>
          </div>
        ))}
      </section>
      <section className="panel mt-4 review-summary">
        <div className="panel-head">
          <h2>
            <BookOpen size={19} />
            {" Grammar & spelling"}
          </h2>
          <span className="small-count">
            {issues.length}
            {" flagged"}
          </span>
        </div>
        {!issues.length && (
          <p className="caption">
            No issues flagged by the basic English checks. Review names and
            technical terms manually.
          </p>
        )}
        {issues.map((n, o) => (
          <div className="correction" key={o}>
            <span>
              {n.kind}
              {" · Line "}
              {n.line}
            </span>
            <div>
              <del>{n.source}</del>
              <ArrowRight size={14} />
              <b>{n.fix}</b>
            </div>
          </div>
        ))}
        {issues.length > 0 && (
          <p className="caption">
            Up to 12 possible issues from the original text. Check names and
            technical terms before editing.
          </p>
        )}
      </section>
    </aside>
  );
}
function WritingCoach({ data, pair, onReview }) {
  const { bullets } = data,
    [selected, setSelected] = React.useState(bullets.length ? "0" : "custom"),
    [text, setText] = React.useState(bullets[0]?.text || ""),
    [edits, setEdits] = React.useState({}),
    [result, setResult] = React.useState(null),
    [error, setError] = React.useState(""),
    [busy, setBusy] = React.useState(false),
    [copied, setCopied] = React.useState(""),
    current = bullets[selected],
    count = Object.keys(edits).length;
  function selectBullet(w) {
    setSelected(w);
    setText(w === "custom" ? "" : edits[bullets[w].index] || bullets[w].text);
    setResult(null);
    setCopied("");
    setError("");
  }
  function updateText(w) {
    setText(w);
    setResult(null);
    setCopied("");
    setError("");
  }
  async function suggest() {
    setError("");
    setBusy(true);
    setResult(null);
    setCopied("");
    try {
      setResult(await rewrite(text.trim(), pair.role));
    } catch (w) {
      setError(w.message);
    } finally {
      setBusy(false);
    }
  }
  async function copy(w) {
    try {
      await navigator.clipboard.writeText(w);
      setCopied(w);
    } catch {
      setError("Copy is unavailable. Select the text and copy it manually.");
    }
  }
  function useEdit(w) {
    const F = {
      ...edits,
    };
    if (
      (w === current.text ? delete F[current.index] : (F[current.index] = w),
      w.length > 450 || /[\r\n]/.test(w))
    ) {
      setError("Keep this edit to one line of up to 450 characters.");
      return;
    }
    if (draftText(F).length > 40000) {
      setError(
        "This would take the draft over 40,000 characters. Shorten the edit and try again.",
      );
      return;
    }
    setError("");
    setEdits(F);
    setText(w);
    setResult(null);
    setCopied("");
  }
  function draftText(w = edits) {
    return pair.resume
      .split("\n")
      .map((F, z) => {
        if (!w[z]) return F;
        const R = bullets.find((ye) => ye.index === z);
        return F.replace(R.text, () => w[z]);
      })
      .join("\n");
  }
  return (
    <div className="coach-grid">
      <section className="panel editor-panel">
        <div className="panel-head">
          <h2>
            <PencilLine size={20} />
            {" Bullet rewriter"}
          </h2>
          <span className="pill">
            <Brain size={15} />
            {" Local MiniLM"}
          </span>
        </div>
        <p className="caption">
          Choose a resume bullet or try a line of your own. Check every
          suggestion for accuracy.
        </p>
        <label className="form-label" htmlFor="bullet">
          Choose a line
        </label>
        <select
          id="bullet"
          disabled={busy}
          value={selected}
          onChange={(w) => selectBullet(w.target.value)}
        >
          {bullets.map((w, F) => (
            <option key={F} value={String(F)}>
              {edits[w.index] ? "✓ " : ""}
              {"Line "}
              {w.index + 1}
              {" · "}
              {w.text.slice(0, 65)}
              {w.text.length > 65 ? "…" : ""}
            </option>
          ))}
          <option value="custom">Write a custom bullet</option>
        </select>
        <label htmlFor="bullet-text" className="form-label">
          Text to improve
        </label>
        <textarea
          id="bullet-text"
          className="bullet-input"
          maxLength={450}
          value={text}
          disabled={busy}
          onChange={(w) => updateText(w.target.value)}
          placeholder="I was responsible for building a dashboard using Python."
        />
        <div className="editor-controls">
          <div className="caption">{text.length}/450</div>
          <button
            className="button primary compact"
            disabled={!text.trim() || busy}
            onClick={suggest}
          >
            {busy ? <span className="spinner" /> : <Sparkles size={16} />}
            {busy ? "Comparing edits…" : "Suggest rewrites"}
          </button>
        </div>
        {current &&
          (edits[current.index] ||
            (text.trim() && text.trim() !== current.text)) &&
          !busy && (
            <div className="edit-tools">
              {edits[current.index] && (
                <button
                  className="mini-action"
                  onClick={() => useEdit(current.text)}
                >
                  <RotateCcw size={14} />
                  {" Undo saved edit"}
                </button>
              )}
              {text.trim() &&
                text.trim() !== current.text &&
                text.trim() !== edits[current.index] && (
                  <button
                    className="mini-action"
                    onClick={() => useEdit(text.trim())}
                  >
                    <Check size={16} />
                    {" Save my wording"}
                  </button>
                )}
            </div>
          )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div aria-live="polite">
          {result && (
            <React.Fragment>
              {result.notes.length > 0 && (
                <div className="fix-list">
                  {result.notes.map((w, F) => (
                    <span key={F}>
                      {w.source}
                      {" → "}
                      {w.fix}
                    </span>
                  ))}
                </div>
              )}
              {result.choices.length > 0 ? (
                <React.Fragment>
                  <div className="form-label">
                    {result.ranked
                      ? "Edits ranked by MiniLM"
                      : "Rule-based suggestions"}
                  </div>
                  {result.choices.map((w, F) => (
                    <div className="rewrite-choice" key={F}>
                      <p>{w.text}</p>
                      <p className="caption">{w.why}</p>
                      <div className="edit-tools">
                        <button
                          className="mini-action"
                          onClick={() => copy(w.text)}
                        >
                          {copied === w.text ? (
                            <Check size={15} />
                          ) : (
                            <Copy size={15} />
                          )}
                          {copied === w.text ? "Copied" : "Copy"}
                        </button>
                        {current && (
                          <button
                            className="mini-action"
                            onClick={() => useEdit(w.text)}
                          >
                            {"Use in draft "}
                            <ArrowRight size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </React.Fragment>
              ) : (
                <p className="caption notice">
                  No close rewrite found. Try starting with an action verb and
                  spelling out what you built or measured.
                </p>
              )}
            </React.Fragment>
          )}
        </div>
        {count > 0 && (
          <div className="edited-preview">
            <h3>
              <BadgeCheck size={18} /> {count} {count === 1 ? "edit" : "edits"}
              {" in your draft"}
            </h3>
            <p className="caption">
              Your original file is unchanged. Review the full draft before
              running a new comparison.
            </p>
            <details>
              <summary>Preview updated text</summary>
              <pre>{draftText()}</pre>
            </details>
            <div className="actions mt-4">
              <button
                className="button secondary compact"
                onClick={() => downloadText(draftText(), "ResumeIQ-Draft.txt")}
              >
                <Download size={16} />
                {" Save TXT"}
              </button>
              <button
                className="button primary compact"
                onClick={() => onReview(draftText())}
              >
                {"Review in analyzer "}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
        {!result && count === 0 && (
          <p className="caption notice">
            Rules propose specific edits. MiniLM compares them with your
            original wording and the job posting. Suggested changes keep the
            numbers and recognized skills in the source.
          </p>
        )}
      </section>
      <WritingChecks checks={data.checks} issues={data.issues} />
    </div>
  );
}
function CareerPlan({ data, completed, setCompleted, saved }) {
  const [selected, setSelected] = React.useState(0),
    plan = data.plans[selected],
    days = completed[selected] || [];
  function toggle(d) {
    setCompleted({
      ...completed,
      [selected]: days.includes(d) ? days.filter((c) => c !== d) : [...days, d],
    });
  }
  function exportPlan() {
    const d = plan.steps.map(
      (c, f) =>
        (days.includes(f) ? "[x] " : "[ ] ") + "Day " + (f + 1) + " — " + c,
    );
    downloadText(
      [plan.title, plan.skill + " · " + plan.reason, plan.goal, "", ...d].join(
        "\n",
      ),
      "ResumeIQ-Plan.txt",
    );
  }
  return (
    <div className="career-grid">
      <section className="panel profiles">
        <div className="panel-head">
          <h2>
            <BriefcaseBusiness size={19} />
            {" Roles to explore"}
          </h2>
        </div>
        <p className="caption">
          {"Based on the skills in your resume across "}
          {data.profileCount}
          {" example roles."}
        </p>
        {data.roles.map((d) => (
          <div key={d.title} className="profile">
            <div className="panel-head">
              <h3>{d.title}</h3>
              <span className="small-count">
                {d.found.length}
                {" of "}
                {d.found.length + d.missing.length}
                {" skills"}
              </span>
            </div>
            <div className="tool-list">
              {d.found.map((c) => (
                <span key={c}>
                  <Check size={13} />
                  {c}
                </span>
              ))}
            </div>
            <p className="caption">
              {d.missing.length
                ? "Explore " + d.missing.join(", ") + "."
                : "All six profile skills appear in your resume."}
            </p>
          </div>
        ))}
        {!data.roles.length && (
          <p className="caption notice">
            No profile shares at least two skills with your resume yet. Include
            the tools and methods you used in your projects.
          </p>
        )}
      </section>
      <section className="panel plans">
        <div className="panel-head">
          <h2>
            <FolderKanban size={20} />
            {" Project ideas"}
          </h2>
          {plan && (
            <button onClick={exportPlan} className="mini-action">
              <Download size={16} />
              {" Save plan"}
            </button>
          )}
        </div>
        {plan ? (
          <React.Fragment>
            <div className="plan-options">
              {data.plans.map((d, c) => (
                <button
                  key={d.skill}
                  aria-pressed={selected === c}
                  onClick={() => setSelected(c)}
                >
                  {d.skill}
                </button>
              ))}
            </div>
            <div className="project-banner">
              <div className="eyebrow">{plan.reason}</div>
              <h3>{plan.title}</h3>
              <p>{plan.goal}</p>
            </div>
            <div className="panel-head mt-6">
              <h3>7-day learning plan</h3>
              <span className="small-count">
                {days.length}
                {" of 7 done"}
              </span>
            </div>
            <div className="week-bar">
              <i
                style={{
                  width: (days.length / 7) * 100 + "%",
                }}
              />
            </div>
            {plan.steps.map((d, c) => (
              <label
                key={c}
                className={"day " + (days.includes(c) ? "complete" : "")}
              >
                <input
                  type="checkbox"
                  checked={days.includes(c)}
                  className="sr-only"
                  onChange={() => toggle(c)}
                />
                <span className="tick">
                  <Check size={14} />
                </span>
                <b>
                  {"Day "}
                  {c + 1}
                </b>
                <span>{d}</span>
              </label>
            ))}
            <p className="caption">
              <span>
                {saved
                  ? "Use Save progress at the top after changing a task."
                  : "Use Save report to keep checked tasks in History."}{" "}
                Save plan downloads a text copy.
              </span>
            </p>
          </React.Fragment>
        ) : (
          <p className="caption">
            Add recognizable skills to either document to get a practice
            project.
          </p>
        )}
      </section>
    </div>
  );
}
export { ReportNav, SemanticMatch, WritingCoach, CareerPlan };
