import React from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Download,
  FilePenLine,
  FileText,
  Highlighter,
  Info,
  Lightbulb,
  Minus,
  X,
} from "lucide-react";
import { Chart, DoughnutController, ArcElement } from "chart.js";
import { downloadPdf } from "./api.js";
import {
  ReportNav,
  SemanticMatch,
  WritingCoach,
  CareerPlan,
} from "./Coach.jsx";
import { HighlightedPosting, ApplicationKit } from "./Kit.jsx";
import { useAccount } from "./Accounts.jsx";
import { SaveReport } from "./Save.jsx";

Chart.register(DoughnutController, ArcElement);
function SkillCoverage({ report, filter }) {
  const canvas = React.useRef(null),
    filterRef = React.useRef(filter);
  filterRef.current = filter;
  const { found, gaps, score } = report,
    total = found.length + gaps.length,
    [hover, setHover] = React.useState(null);
  React.useLayoutEffect(() => {
    const d = new Chart(canvas.current, {
      type: "doughnut",
      data: {
        labels: ["Matched", "Missing"],
        datasets: [
          {
            data: total ? [found.length, gaps.length] : [1],
            backgroundColor: total ? ["#85efc3", "#ffbd77"] : ["#487269"],
            borderWidth: 0,
            hoverOffset: 4,
            spacing: found.length && gaps.length ? 3 : 0,
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: false,
        cutout: "81%",
        layout: {
          padding: 5,
        },
        animation: {
          duration: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? 0
            : 850,
        },
        onClick: (c, f, m) => {
          const x = m.getElementsAtEventForMode(
            c,
            "nearest",
            {
              intersect: true,
            },
            true,
          );
          x.length &&
            total &&
            filterRef.current(x[0].index === 0 ? "matched" : "missing");
        },
        onHover: (c, f) => {
          const m = total && f.length ? f[0].index : null;
          c.native.target.style.cursor = m === null ? "default" : "pointer";
          setHover(m);
        },
      },
    });
    return () => d.destroy();
  }, [report]);
  return (
    <section className="panel coverage">
      <h2>Skill coverage</h2>
      <div className="coverage-body">
        <div className="ring-wrap" onMouseLeave={() => setHover(null)}>
          <canvas
            width="150"
            height="150"
            ref={canvas}
            aria-label={
              "Skill coverage " + (score === null ? "unavailable" : score + "%")
            }
            role="img"
          />
          <div className="ring-text">
            {hover === null ? (
              <b>
                {score === null ? (
                  "N/A"
                ) : (
                  <React.Fragment>
                    {score}
                    <small>%</small>
                  </React.Fragment>
                )}
              </b>
            ) : (
              <React.Fragment>
                <b>{hover === 0 ? found.length : gaps.length}</b>
                <small>{hover === 0 ? "Matched" : "Missing"}</small>
              </React.Fragment>
            )}
          </div>
        </div>
        <div className="legend">
          <div>
            {total ? (
              <React.Fragment>
                <b>
                  {found.length}
                  {" of "}
                  {total}
                </b>{" "}
                skills
              </React.Fragment>
            ) : (
              "No listed skills"
            )}
          </div>
          <button disabled={!found.length} onClick={() => filter("matched")}>
            <i />
            {" Matched "}
            <b>{found.length}</b>
          </button>
          <button disabled={!gaps.length} onClick={() => filter("missing")}>
            <i className="gap-dot" />
            {" Missing "}
            <b>{gaps.length}</b>
          </button>
        </div>
      </div>
    </section>
  );
}
function TextComparison({ value, semantic, guide, go }) {
  return (
    <section className="panel similarity cross-match">
      <div className="panel-head">
        <h2>Text comparison</h2>
        <button
          aria-label="How is similarity measured?"
          className="help"
          onClick={guide}
        >
          <CircleHelp size={18} />
        </button>
      </div>
      <div className="pair-metric">
        <div>
          <span>Meaning</span>
          <b>{semantic.score === null ? "N/A" : semantic.score + "%"}</b>
        </div>
        <div className="track">
          <i
            style={{
              width: (semantic.score || 0) + "%",
            }}
          />
        </div>
      </div>
      <div className="pair-metric words">
        <div>
          <span>Wording</span>
          <b className="big-number">{value === null ? "N/A" : value + "%"}</b>
        </div>
        <div className="track">
          <i
            style={{
              width: (value || 0) + "%",
            }}
          />
        </div>
      </div>
      <button className="mini-action" onClick={() => go("meaning")}>
        {semantic.available ? "Compare passages" : "Check model setup"}{" "}
        <ArrowRight size={15} />
      </button>
    </section>
  );
}
function SkillAreas({ details, selected, choose }) {
  const n = {};
  for (let { group, resume } of Object.values(details)) {
    n[group] ||
      (n[group] = {
        hits: 0,
        total: 0,
      });
    n[group].total++;
    resume && n[group].hits++;
  }
  return (
    <section className="panel areas">
      <h2>Skills by area</h2>
      <div className="group-list">
        {Object.entries(n).map(([o, { hits: s, total: r }]) => (
          <button
            key={o}
            aria-pressed={selected === o}
            onClick={() => choose(o)}
            title={"Filter by " + o}
          >
            <span>{o}</span>
            <span className="track">
              <i
                style={{
                  width: (s / r) * 100 + "%",
                }}
              />
            </span>
            <b>
              {s}/{r}
            </b>
          </button>
        ))}
        {!Object.keys(n).length && (
          <p>
            No skills recognized in the job post. Try including the full
            requirements.
          </p>
        )}
      </div>
    </section>
  );
}
function Excerpt({ text }) {
  return text ? (
    <p>
      {text.before}
      <mark>{text.term}</mark>
      {text.after}
    </p>
  ) : (
    <p>We couldn’t find this skill or a known alias in your resume.</p>
  );
}
function EditChecklist({ tips, done, setDone }) {
  return (
    <section className="panel edits">
      <div className="panel-head">
        <h2>
          <Lightbulb size={20} />
          {" Suggested edits"}
        </h2>
        <span className="small-count">
          {done.length}/{tips.length}
          {" done"}
        </span>
      </div>
      {tips.map((n, o) => (
        <label
          key={o}
          className={"task " + (done.includes(o) ? "complete" : "")}
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={done.includes(o)}
            onChange={(s) =>
              setDone(
                s.target.checked ? [...done, o] : done.filter((r) => r !== o),
              )
            }
          />
          <span className="tick">
            <Check size={14} strokeWidth={3} />
          </span>
          <span>{n}</span>
        </label>
      ))}
      {done.length === tips.length && (
        <p className="finished">
          <CircleCheck size={17} />
          {" All suggestions reviewed."}
        </p>
      )}
    </section>
  );
}
function Report({
  pair,
  report,
  guide,
  demo,
  editSample,
  done,
  setDone,
  onReview,
  initialSaved,
  editSaved,
}) {
  const { user } = useAccount(),
    [saved, setSaved] = React.useState(initialSaved),
    [days, setDays] = React.useState(initialSaved?.progress.days || {}),
    { found, gaps, details, tips } = report,
    [section, setSection] = React.useState("overview"),
    [group, setGroup] = React.useState(""),
    [filter, setFilter] = React.useState("all"),
    [selected, setSelected] = React.useState(""),
    [downloading, setDownloading] = React.useState(false),
    [error, setError] = React.useState(""),
    detailRef = React.useRef(null),
    groupSkills = [...found, ...gaps].filter(
      ($) => !group || details[$].group === group,
    ),
    matched = groupSkills.filter(($) => details[$].resume),
    missing = groupSkills.filter(($) => !details[$].resume),
    filtered =
      filter === "all" ? groupSkills : filter === "matched" ? matched : missing,
    activeSkill = filtered.includes(selected) ? selected : filtered[0],
    firstLine = pair.role.trim().split("\n")[0],
    jobTitle = firstLine.length <= 52 ? firstLine : "Job description";
  function selectFilter($, xt, vl = false) {
    setSelected("");
    setFilter($);
    setGroup(xt);
    vl &&
      (detailRef.current.focus({
        preventScroll: true,
      }),
      detailRef.current.scrollIntoView({
        block: "nearest",
      }));
  }
  async function exportPdf() {
    setDownloading(true);
    setError("");
    try {
      await downloadPdf(pair, user, saved?.id, report);
    } catch ($) {
      setError($.message);
    } finally {
      setDownloading(false);
    }
  }
  return (
    <main className="wrap content" key={pair.resume.length}>
      {initialSaved && (
        <a className="mini-action back-history" href="#history">
          ← Back to history
        </a>
      )}
      <div className="page-head">
        <div>
          <div className="eyebrow">
            {initialSaved
              ? "Saved report"
              : pair.sample
                ? "Sample analysis"
                : "Analysis complete"}
          </div>
          <h1 className="report-title" tabIndex={-1}>
            {initialSaved?.title || "Match report"}
          </h1>
          <p className="file-pair">
            <FileText size={16} />
            <span>
              {initialSaved
                ? new Date(initialSaved.created_at).toLocaleDateString()
                : pair.filename || "Pasted resume"}
            </span>
            <ArrowRight size={14} />
            <span>{jobTitle}</span>
          </p>
        </div>
        <div className="actions report-actions">
          {initialSaved ? (
            <button className="button secondary compact" onClick={editSaved}>
              <FilePenLine size={17} />
              {" Edit inputs"}
            </button>
          ) : demo ? (
            <button className="button secondary compact" onClick={editSample}>
              <FilePenLine size={17} />
              {" Edit sample"}
            </button>
          ) : (
            <a className="button secondary compact" href="#analyzer">
              <FilePenLine size={17} />
              {" Edit inputs"}
            </a>
          )}
          <SaveReport
            pair={pair}
            report={report}
            saved={saved}
            onSaved={setSaved}
            tips={done}
            days={days}
          />
          <button
            className="button primary compact"
            disabled={downloading}
            onClick={exportPdf}
          >
            <Download size={17} />
            {downloading ? "Preparing PDF…" : "Download PDF"}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="error mb-4">
          {error}
        </p>
      )}
      <ReportNav section={section} go={setSection} />
      <div hidden={section !== "overview"}>
        <div className="metrics">
          <SkillCoverage
            report={report}
            filter={($) => selectFilter($, "", true)}
          />
          <TextComparison
            value={report.similarity}
            semantic={report.semantic}
            guide={guide}
            go={setSection}
          />
          <SkillAreas
            details={details}
            selected={group}
            choose={($) => selectFilter("all", group === $ ? "" : $, true)}
          />
        </div>
        <div className="report-bottom">
          <section className="panel breakdown" ref={detailRef} tabIndex="-1">
            <div className="panel-head">
              <h2>
                <Highlighter size={19} />
                {" Skill breakdown"}
              </h2>
              {group && (
                <button
                  className="reset-area"
                  onClick={() => selectFilter("all", "")}
                >
                  {group} <X size={15} />
                </button>
              )}
            </div>
            {found.length + gaps.length > 0 ? (
              <React.Fragment>
                <div className="skill-filters" aria-label="Filter skills">
                  {[
                    ["all", "All", groupSkills],
                    ["matched", "Matched", matched],
                    ["missing", "Missing", missing],
                  ].map(([$, xt, vl]) => (
                    <button
                      onClick={() => selectFilter($, group)}
                      aria-pressed={filter === $}
                      key={$}
                    >
                      {xt} <b>{vl.length}</b>
                    </button>
                  ))}
                </div>
                <div className="skills">
                  {filtered.map(($) => (
                    <button
                      key={$}
                      aria-pressed={activeSkill === $}
                      className={details[$].resume ? "hit" : "miss"}
                      onClick={() => setSelected($)}
                    >
                      {details[$].resume ? (
                        <Check size={15} />
                      ) : (
                        <Minus size={15} />
                      )}
                      {$}
                    </button>
                  ))}
                </div>
                {activeSkill ? (
                  <div className="evidence" aria-live="polite">
                    <div className="flex items-center gap-1 flex-wrap">
                      <strong>{activeSkill}</strong>
                      <ChevronRight size={14} />
                      <span>{details[activeSkill].group}</span>
                    </div>
                    <h3>Job description</h3>
                    <Excerpt text={details[activeSkill].role} />
                    <h3>Your resume</h3>
                    <Excerpt text={details[activeSkill].resume} />
                  </div>
                ) : (
                  <p className="muted">
                    {"No "}
                    {filter}
                    {" skills in this selection."}
                  </p>
                )}
              </React.Fragment>
            ) : (
              <p className="muted mt-4">
                Include specific skills in the job description to see them here.
              </p>
            )}
          </section>
          <div>
            <EditChecklist tips={tips} done={done} setDone={setDone} />
            <div className="footnote">
              <Info size={17} />
              <p>
                Scores describe matches in the supplied texts. They don’t
                predict hiring decisions.{" "}
                <button onClick={guide}>How scoring works</button>
              </p>
            </div>
            {demo && (
              <a className="button primary w-full mt-5" href="#analyzer">
                {"Analyze my resume "}
                <ArrowRight size={18} />
              </a>
            )}
          </div>
        </div>
        <HighlightedPosting report={report} pair={pair} />
      </div>
      <div hidden={section !== "meaning"}>
        <SemanticMatch data={report.semantic} guide={guide} />
      </div>
      <div hidden={section !== "writing"}>
        <WritingCoach data={report.writing} pair={pair} onReview={onReview} />
      </div>
      <div hidden={section !== "career"}>
        <CareerPlan
          data={report.career}
          completed={days}
          setCompleted={setDays}
          saved={!!saved}
        />
      </div>
      <div hidden={section !== "kit"}>
        <ApplicationKit pair={pair} report={report} />
      </div>
    </main>
  );
}
export { Report };
