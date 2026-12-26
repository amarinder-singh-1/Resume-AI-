import React from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";

function Brand() {
  return (
    <a className="brand" href="#home" aria-label="ResumeIQ home">
      <img src="./mark.svg" alt="" width="36" height="36" />
      <span>
        Resume<strong>IQ</strong>
      </span>
    </a>
  );
}
function Header({ page, hasReport, dark, toggle, guide, accountButton }) {
  return (
    <header className="header">
      <div className="wrap header-layout">
        <Brand />
        <nav className="nav" aria-label="Main">
          {[
            ["home", "Home"],
            ["analyzer", "Analyzer"],
            hasReport ? ["report", "My report"] : ["sample", "Sample report"],
            ["history", "History"],
          ].map(([i, l]) => (
            <a
              key={i}
              href={"#" + i}
              aria-current={page === i ? "page" : undefined}
            >
              {l}
            </a>
          ))}
        </nav>
        <div className="header-tools">
          <button
            onClick={guide}
            className="guide-link"
            aria-label="Scoring guide"
          >
            <BookOpen size={18} />{" "}
            <span className="hidden sm:inline">Scoring guide</span>
          </button>
          <span className="separator" />
          <button
            className="icon-button theme-button"
            aria-label={dark ? "Use light mode" : "Use dark mode"}
            onClick={toggle}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          {accountButton}
        </div>
      </div>
    </header>
  );
}
function Footer({ guide }) {
  return (
    <footer className="wrap flex items-center justify-between text-sm gap-4">
      <div className="flex items-center gap-2">
        <ShieldCheck size={17} />
        Processed on this device
      </div>
      <button className="flex items-center gap-1" onClick={guide}>
        {"Scoring guide "}
        <ArrowUpRight size={15} />
      </button>
    </footer>
  );
}
function Dialog({ title, children, close }) {
  const n = React.useRef(null);
  React.useEffect(() => {
    const o = n.current;
    o.showModal();
    return () => o.close();
  }, []);
  return (
    <dialog
      ref={n}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(o) => {
        o.target === n.current && close();
      }}
    >
      <div className="p-6 md:p-8">
        <div className="flex justify-between items-center gap-4 mb-5">
          <h2 id="dialog-title">{title}</h2>
          <button aria-label="Close" className="icon-button" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function ScoringGuide({ close }) {
  return (
    <Dialog title="Scoring guide" close={close}>
      <div className="guide-copy">
        <h3>Skill coverage</h3>
        <p>
          ResumeIQ looks for 90 skills and common aliases. If your resume
          mentions 8 of the 10 skills we find in the job post, coverage is 80%.
          Repeating a skill has no effect.
        </p>
        <h3>Semantic match</h3>
        <p>
          MiniLM turns passages into vectors. We find the closest resume passage
          for each job passage and average their cosine similarities. Negative
          values count as zero. A high score can reflect related topics even if
          a required tool is missing.
        </p>
        <h3>Wording similarity</h3>
        <p>
          We compare individual words and two-word phrases using TF-IDF and
          cosine similarity. Different wording can give a low score even when
          skills overlap.
        </p>
        <h3>How to read your results</h3>
        <p>
          Click a skill to check its context. Optional skills count equally, and
          words like “no experience” can change the meaning of a match. N/A
          means there was too little recognizable information to calculate that
          measure.
        </p>
        <p>
          Use the report as an editing aid. No score predicts hiring decisions
          or an employer’s ATS score.
        </p>
      </div>
      <button className="button primary w-full mt-6" onClick={close}>
        <Check size={18} />
        {" Got it"}
      </button>
    </Dialog>
  );
}
function Loading({ message }) {
  return (
    <div className="flex items-center justify-center gap-3 py-24" role="status">
      <span className="spinner" />
      {message}
    </div>
  );
}
export { Header, Footer, Dialog, ScoringGuide, Loading };
