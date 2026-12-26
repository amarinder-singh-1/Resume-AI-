import React from "react";
import {
  Check,
  Download,
  FilePlus2,
  FileText,
  GitCompare,
  Highlighter,
  MessagesSquare,
} from "lucide-react";
import { compare, extractResume } from "./api.js";
import {
  skillMentions,
  rankEvidence,
  coverLetter,
  interviewQuestions,
} from "./application.mjs";

function saveText(e, t) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([t], {
      type: "text/plain;charset=utf-8",
    }),
  );
  a.download = e;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function HighlightedPosting({ pair, report }) {
  let mentions = React.useMemo(
      () => skillMentions(pair.role, report),
      [pair.role, report],
    ),
    [filter, setFilter] = React.useState("All"),
    cursor = 0;
  return (
    <details className="panel posting">
      <summary>
        <Highlighter size={18} />
        Highlighted job description
      </summary>
      <p className="caption">
        Green marks skills found in both texts. Amber marks skills missing from
        the resume. Check whether each mention is required.
      </p>
      <div className="skill-filters">
        {["All", "Matched", "Missing"].map((r) => (
          <button
            key={r}
            aria-pressed={filter === r}
            onClick={() => setFilter(r)}
          >
            {r}
            {" mentions"}
          </button>
        ))}
      </div>
      <div className="job-text">
        {mentions.map((r) => {
          const i = pair.role.slice(cursor, r.from);
          cursor = r.to;
          const l = filter === "All" || (filter === "Matched") === r.found,
            u = pair.role.slice(r.from, r.to);
          return (
            <React.Fragment key={r.from}>
              {i}
              {l ? (
                <mark
                  className={r.found ? "included" : "omitted"}
                  title={r.name + (r.found ? " · matched" : " · missing")}
                >
                  {u}
                </mark>
              ) : (
                u
              )}
            </React.Fragment>
          );
        })}
        {pair.role.slice(cursor)}
      </div>
    </details>
  );
}
function CoverLetter({ pair, report }) {
  const evidence = React.useMemo(() => rankEvidence(report), [report]),
    firstLine = pair.role.trim().split("\n")[0],
    [name, setName] = React.useState(""),
    [role, setRole] = React.useState(
      firstLine.length <= 56 && !/[.!?]$/.test(firstLine) ? firstLine : "",
    ),
    [company, setCompany] = React.useState(""),
    [interest, setInterest] = React.useState(""),
    [selected, setSelected] = React.useState(evidence.slice(0, 2)),
    [edited, setEdited] = React.useState(null),
    template = coverLetter({
      name,
      role,
      company,
      interest,
      selected,
    }),
    letter = edited ?? template;
  return (
    <div className="kit-grid">
      <section className="panel kit-form">
        <h2>Choose your evidence</h2>
        <p className="caption">
          {report.semantic.available
            ? "MiniLM relevance, matched skills and numbers help rank the examples."
            : "Skill matches and numbers help rank the examples."}{" "}
          Select up to three lines you can verify.
        </p>
        <label>
          Your name
          <input
            className="entry"
            value={name}
            maxLength={90}
            placeholder="Full name"
            onChange={(h) => setName(h.target.value)}
          />
        </label>
        <label>
          Target role
          <input
            className="entry"
            value={role}
            maxLength={100}
            onChange={(h) => setRole(h.target.value)}
          />
        </label>
        <label>
          Company
          <input
            className="entry"
            value={company}
            maxLength={100}
            placeholder="Organization name"
            onChange={(h) => setCompany(h.target.value)}
          />
        </label>
        <label>
          Why this team?
          <textarea
            className="entry"
            maxLength={600}
            placeholder="One personal reason for applying"
            value={interest}
            onChange={(h) => setInterest(h.target.value)}
          />
        </label>
        <div className="kit-options">
          {evidence.map((h) => (
            <label key={h.text}>
              <input
                type="checkbox"
                checked={selected.includes(h)}
                disabled={!selected.includes(h) && selected.length >= 3}
                onChange={(g) =>
                  setSelected(
                    g.target.checked
                      ? [...selected, h]
                      : selected.filter((C) => C !== h),
                  )
                }
              />
              <span>{h.text}</span>
            </label>
          ))}
          {!evidence.length && (
            <p className="caption">
              No project bullets detected. Add a verified example in the
              editable letter.
            </p>
          )}
        </div>
      </section>
      <section className="panel kit-sheet">
        <h2>Cover letter</h2>
        <p className="caption">
          An editable draft built from your inputs. Review it before sending.
          Changes here stay in this tab.
        </p>
        <textarea
          aria-label="Cover letter draft"
          className="entry paper"
          value={letter}
          onChange={(h) => setEdited(h.target.value)}
        />
        {edited !== null && (
          <p className="caption">
            You’re editing manually. Rebuild to replace your edits with a fresh
            draft using the selected inputs.
          </p>
        )}
        <div className="actions mt-4">
          {edited !== null && (
            <button
              className="button secondary compact"
              onClick={() => setEdited(null)}
            >
              Rebuild draft
            </button>
          )}
          <button
            className="button primary compact"
            disabled={!letter.trim()}
            onClick={() => saveText("Cover-letter.txt", letter)}
          >
            <Download size={16} />
            {" Save letter"}
          </button>
        </div>
      </section>
    </div>
  );
}
function InterviewPractice({ report }) {
  const questions = React.useMemo(() => interviewQuestions(report), [report]),
    [index, setIndex] = React.useState(0),
    [answers, setAnswers] = React.useState({}),
    question = questions[index];
  function exportNotes() {
    saveText(
      "Interview-practice.txt",
      questions
        .map((l, u) =>
          [l.label, l.prompt, l.source, l.hint, answers[u]]
            .filter(Boolean)
            .join("\n"),
        )
        .join("\n\n"),
    );
  }
  return (
    <div className="kit-grid">
      <section className="panel">
        <h2>Practice questions</h2>
        <p className="caption">
          Based on your project examples, job requirements and skill gaps.
        </p>
        <div className="pair-list">
          {questions.map((l, u) => (
            <button
              key={u}
              aria-pressed={u === index}
              onClick={() => setIndex(u)}
            >
              <span>
                {u + 1}
                {". "}
                {l.label}
              </span>
              {answers[u]?.trim() && <Check size={17} />}
            </button>
          ))}
        </div>
      </section>
      <section className="panel kit-form">
        <div className="eyebrow">
          {"Question "}
          {index + 1}
          {" of "}
          {questions.length}
        </div>
        <h2 className="mt-3">{question.prompt}</h2>
        {question.source && (
          <p className="excerpt note-box">{question.source}</p>
        )}
        <details key={index} className="hint-detail">
          <summary>Show answer guide</summary>
          <p className="caption">{question.hint}</p>
        </details>
        <label>
          Your practice answer
          <textarea
            className="entry answer"
            placeholder="Use a real example and explain your contribution…"
            value={answers[index] || ""}
            onChange={(l) =>
              setAnswers({
                ...answers,
                [index]: l.target.value,
              })
            }
          />
        </label>
        <p className="caption">
          Save your notes before leaving the report. These answers stay on your
          device.
        </p>
        <div className="actions mt-5">
          <button
            className="button primary compact"
            onClick={() => setIndex((index + 1) % questions.length)}
          >
            {index === questions.length - 1
              ? "First question"
              : "Next question"}
          </button>
          <button className="button secondary compact" onClick={exportNotes}>
            <Download size={16} />
            {" Save practice"}
          </button>
        </div>
      </section>
    </div>
  );
}
function CompareResumes({ pair, report }) {
  const [resume, setResume] = React.useState(""),
    [pending, setPending] = React.useState(""),
    [error, setError] = React.useState(""),
    [comparison, setComparison] = React.useState(null),
    fileRef = React.useRef();
  function updateResume(x) {
    setComparison(null);
    setError("");
    setResume(x);
  }
  async function analyze(x) {
    setPending(x ? "Reading file…" : "Analyzing…");
    setError("");
    setComparison(null);
    try {
      x
        ? updateResume(await extractResume(x))
        : setComparison(
            await compare({
              resume,
              role: pair.role,
            }),
          );
    } catch (y) {
      setError(y.message);
    } finally {
      setPending("");
    }
  }
  const differences = comparison
    ? [
        [
          "New matches",
          comparison.found.filter((x) => !report.found.includes(x)),
        ],
        [
          "No longer matched",
          report.found.filter((x) => !comparison.found.includes(x)),
        ],
        [
          "Missing from both",
          comparison.gaps.filter((x) => report.gaps.includes(x)),
        ],
      ]
    : [];
  return (
    <div className="kit-grid">
      <section className="panel kit-form">
        <h2>Compare a second resume</h2>
        <p className="caption">
          Resume A is this report. Both resumes use the same job posting. This
          check does not overwrite your work or save a new version.
        </p>
        <input
          type="file"
          hidden={true}
          accept=".docx,.pdf,.txt"
          ref={fileRef}
          aria-label="Second resume file"
          onChange={(x) => {
            const y = x.target.files?.[0];
            y && analyze(y);
            x.target.value = "";
          }}
        />
        <button
          className="button secondary compact mt-5"
          disabled={!!pending}
          onClick={() => fileRef.current.click()}
        >
          <FilePlus2 size={17} />
          {" Upload resume B"}
        </button>
        <label>
          Resume B
          <textarea
            className="entry answer"
            maxLength={40000}
            placeholder="Or paste the second resume here"
            aria-label="Resume B"
            value={resume}
            disabled={!!pending}
            onChange={(x) => updateResume(x.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button
          className="button primary compact mt-4"
          disabled={!!pending || !resume.trim()}
          onClick={() => analyze(null)}
        >
          {pending || "Compare resumes"}
        </button>
      </section>
      <section className="panel">
        <h2>Side by side</h2>
        <table className="score-table">
          <thead>
            <tr>
              <th>Measure</th>
              <th>A</th>
              <th>B</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Skill coverage", (x) => x.score],
              ["Semantic match", (x) => x.semantic.score],
              ["Wording similarity", (x) => x.similarity],
              [
                "Quality checks",
                (x) => x.writing.checks.filter((y) => y.ok).length,
              ],
            ].map(([x, y], M) => (
              <tr key={x}>
                <th>{x}</th>
                {[report, comparison].map((p, h) => (
                  <td key={h}>
                    {p
                      ? y(p) == null
                        ? "N/A"
                        : y(p) + (M === 3 ? "/6" : "%")
                      : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {comparison ? (
          <div role="status">
            {differences.map(([x, y]) => (
              <p className="note-box" key={x}>
                <b>{x}</b>
                <br />
                {y.join(", ") || "None"}
              </p>
            ))}
          </div>
        ) : (
          <p className="caption">
            Compare a second resume to see which recognized skills changed.
          </p>
        )}
      </section>
    </div>
  );
}
function ApplicationKit({ report, pair }) {
  const [tab, setTab] = React.useState(0);
  return (
    <React.Fragment>
      <div className="kit-nav">
        {[
          [FileText, "Cover letter"],
          [MessagesSquare, "Interview practice"],
          [GitCompare, "Compare CVs"],
        ].map(([Icon, s], r) => (
          <button key={s} aria-pressed={tab === r} onClick={() => setTab(r)}>
            <Icon size={17} />
            {s}
          </button>
        ))}
      </div>
      <div hidden={tab !== 0}>
        <CoverLetter report={report} pair={pair} />
      </div>
      <div hidden={tab !== 1}>
        <InterviewPractice report={report} />
      </div>
      <div hidden={tab !== 2}>
        <CompareResumes report={report} pair={pair} />
      </div>
    </React.Fragment>
  );
}
export { HighlightedPosting, ApplicationKit };
