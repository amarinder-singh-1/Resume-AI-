import React from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  FileChartColumn,
  FileText,
  ListChecks,
  LockKeyhole,
  ScanLine,
  Sparkle,
} from "lucide-react";

const steps = [
  [
    FileText,
    "Add your resume",
    "Drop in a PDF, DOCX or TXT file, or paste your resume text.",
  ],
  [
    BriefcaseBusiness,
    "Paste the job description",
    "Copy the role, responsibilities and skills from a job posting.",
  ],
  [
    ListChecks,
    "Review your match",
    "Review related passages, save a report and compare drafts in History.",
  ],
];
function ResumePreview() {
  return (
    <div className="art" aria-hidden="true">
      <div className="orb">
        <span />
        <span />
        <span />
      </div>
      <div className="dots" />
      <Sparkle size={32} className="spark s1" fill="currentColor" />
      <Sparkle size={18} className="spark s2" fill="currentColor" />
      <Sparkle size={27} className="spark s3" fill="currentColor" />
      <div className="sheet-behind" />
      <div className="sheet">
        <div className="paper-line">
          <div className="portrait">MK</div>
          <div>
            <strong>Maya Kapoor</strong>
            <div className="paper-job">Data Science Student</div>
          </div>
        </div>
        <div className="paper-head">EDUCATION</div>
        <div className="paper-text">
          <i />
          <i />
        </div>
        <div className="paper-head">PROJECTS</div>
        <div className="paper-text">
          <i />
          <i />
          <i />
        </div>
        <div className="paper-head">SKILLS</div>
        <div className="flex gap-2 paper-skills">
          <b>Python</b>
          <b>SQL</b>
          <b>Pandas</b>
        </div>
        <div className="scan">
          <ScanLine size={18} />
        </div>
      </div>
      <div className="score-float">
        <div className="demo-ring">
          <b>
            80<span>%</span>
          </b>
        </div>
        <strong>Skill coverage</strong>
      </div>
      <div className="skills-float">
        <div className="float-title">
          <span>
            <Check size={16} strokeWidth={3} />
          </span>{" "}
          Matched skills
        </div>
        <div className="flex gap-1.5">
          <b>Python</b>
          <b>SQL</b>
          <b>+6</b>
        </div>
      </div>
    </div>
  );
}
function Home() {
  return (
    <main className="home">
      <div className="hero-area">
        <div className="wrap hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="lead-line" />
              Private local analysis
            </div>
            <h1 tabIndex={-1}>
              How well does your
              <br />
              <em>
                resume{" "}
                <span>
                  match?
                  <svg
                    viewBox="0 0 260 19"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 13Q100 -8 252 8Q262 10 254 14Q128 4 6 18Z"
                      fill="currentColor"
                    />
                  </svg>
                </span>
              </em>
            </h1>
            <p>
              Compare your resume with a job posting, improve your bullet points
              and track your progress across drafts.
            </p>
            <div className="hero-actions">
              <a href="#analyzer" className="button primary">
                {"Analyze my resume "}
                <ArrowRight size={19} />
              </a>
              <a href="#sample" className="button secondary">
                <FileChartColumn size={18} />
                {" View sample report"}
              </a>
            </div>
            <div className="privacy">
              <LockKeyhole size={15} /> Analyzed on your computer. Save only if
              you choose.
            </div>
          </div>
          <div className="hero-picture">
            <ResumePreview />
          </div>
        </div>
      </div>
      <section className="wrap steps" aria-label="How it works">
        {steps.map(([Icon, t, a], n) => (
          <div className="step" key={t}>
            <div className="step-icon">
              <Icon size={23} />
            </div>
            <div>
              <div className="step-label">STEP 0{n + 1}</div>
              <h2>{t}</h2>
              <p>{a}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
export { Home };
