import React from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  CircleCheck,
  CloudUpload,
  FileInput,
  FileText,
  LockKeyhole,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { compare, loadSample, extractResume } from "./api.js";
import { Dialog } from "./ui.jsx";

const wordCount = (e) => (e.match(/\S+/g) || []).length,
  TEXT_LIMIT = 40000;
function Analyzer({ draft, change, showResult }) {
  const [mode, setMode] = React.useState(draft.resume ? "text" : "upload"),
    [dragging, setDragging] = React.useState(false),
    [pending, setPending] = React.useState(""),
    [error, setError] = React.useState(""),
    [confirmation, setConfirmation] = React.useState(""),
    fileRef = React.useRef(null),
    jobRef = React.useRef(null),
    { resume, role, filename } = draft,
    hasInput = !!(resume || role),
    mounted = React.useRef(true);
  React.useEffect(
    () => (
      (mounted.current = true),
      () => {
        mounted.current = false;
      }
    ),
    [],
  );
  function patchDraft(F) {
    setError("");
    change({
      ...draft,
      ...F,
      sample: false,
    });
  }
  async function run(F, z) {
    if (!pending) {
      setError("");
      setPending(F);
      try {
        await z();
      } catch (R) {
        setError(R.message);
      } finally {
        setPending("");
      }
    }
  }
  function checkPaste(F) {
    const z = F.currentTarget;
    z.value.length -
      (z.selectionEnd - z.selectionStart) +
      F.clipboardData.getData("text").length >
      TEXT_LIMIT &&
      (F.preventDefault(),
      setError(
        "The pasted text would exceed 40,000 characters. Shorten it and paste again.",
      ));
  }
  function readFile(F) {
    if (F.length !== 1) return setError("Select one resume at a time.");
    const z = F[0];
    run("Reading file", async () => {
      const R = await extractResume(z);
      mounted.current &&
        (patchDraft({
          resume: R,
          filename: z.name,
        }),
        setMode("text"));
    });
  }
  function clearFile() {
    patchDraft({
      resume: "",
      filename: "",
    });
    setMode("upload");
  }
  function confirmAction(F) {
    setConfirmation("");
    F === "clear"
      ? (change({
          resume: "",
          role: "",
          filename: "",
          sample: false,
        }),
        setError(""),
        setMode("upload"))
      : run("Loading example", async () => {
          const z = await loadSample();
          mounted.current && (change(z), setMode("text"));
        });
  }
  function submit(F) {
    if ((F.preventDefault(), !resume.trim()))
      return setError("Upload a resume or paste its text first.");
    if (!role.trim()) {
      jobRef.current.focus();
      return setError("Paste the job description before analyzing.");
    }
    run("Analyzing", async () => {
      const z = await compare(draft);
      mounted.current && showResult(z);
    });
  }
  return (
    <main className="wrap content">
      <div className="page-head">
        <div>
          <div className="eyebrow">Analyzer</div>
          <h1 tabIndex={-1}>Compare your resume</h1>
          <p>Add both documents to see how your skills match the role.</p>
        </div>
        <div className="actions">
          <button
            disabled={!!pending}
            className="button secondary compact"
            onClick={() =>
              hasInput ? setConfirmation("example") : confirmAction("example")
            }
          >
            <FileInput size={17} />
            {" Fill with sample"}
          </button>
          <button
            disabled={!hasInput || !!pending}
            className="button quiet compact"
            onClick={() => setConfirmation("clear")}
          >
            <RotateCcw size={16} />
            {" Clear all"}
          </button>
        </div>
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={!!pending}>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="panel input-panel">
              <div className="input-title">
                <span className="panel-icon">
                  <FileText size={21} />
                </span>
                <h2>Your resume</h2>
                {resume ? (
                  <button
                    type="button"
                    className="mini-action ml-auto"
                    onClick={clearFile}
                  >
                    <Trash2 size={15} />
                    {" Remove"}
                  </button>
                ) : null}
              </div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
                <div className="switch">
                  <button
                    type="button"
                    aria-pressed={mode === "upload"}
                    onClick={() => setMode("upload")}
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "text"}
                    onClick={() => setMode("text")}
                  >
                    {filename ? "Review text" : "Paste text"}
                  </button>
                </div>
                {filename && (
                  <div className="filename" title={filename}>
                    <CircleCheck size={15} />
                    <span className="truncate">{filename}</span>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                hidden={true}
                type="file"
                accept=".pdf,.docx,.txt"
                aria-label="Resume file"
                onChange={(F) => {
                  F.target.files.length && readFile(F.target.files);
                  F.target.value = "";
                }}
              />
              {mode === "upload" ? (
                <button
                  type="button"
                  className={"dropzone " + (dragging ? "dragging" : "")}
                  onClick={() => fileRef.current.click()}
                  onDragOver={(F) => {
                    F.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(F) => {
                    F.preventDefault();
                    setDragging(false);
                    readFile(F.dataTransfer.files);
                  }}
                >
                  <span className="upload-art">
                    <CloudUpload size={32} strokeWidth={1.7} />
                  </span>
                  <strong>
                    {dragging
                      ? "Drop your file here"
                      : resume
                        ? "Drop a replacement resume"
                        : "Drag and drop your resume"}
                  </strong>
                  <span>PDF, DOCX or TXT · Up to 5 MB</span>
                  <span className="button secondary compact mt-5">
                    Browse files
                  </span>
                </button>
              ) : (
                <textarea
                  aria-label="Resume text"
                  maxLength={TEXT_LIMIT}
                  onPaste={checkPaste}
                  value={resume}
                  onChange={(F) =>
                    patchDraft({
                      resume: F.target.value,
                    })
                  }
                  placeholder="Paste the text of your resume here…"
                  spellCheck="false"
                />
              )}
              <div className="field-note">
                <span>
                  {mode === "upload"
                    ? "Text-based PDFs only, up to 15 pages."
                    : filename
                      ? "Check the extracted text for any errors."
                      : "Include your projects and skills."}
                </span>
                {mode === "text" && (
                  <span>
                    {resume.length.toLocaleString()}
                    {" / 40,000"}
                  </span>
                )}
              </div>
            </section>
            <section className="panel input-panel">
              <div className="input-title">
                <span className="panel-icon">
                  <BriefcaseBusiness size={21} />
                </span>
                <h2>
                  <label htmlFor="role">Job description</label>
                </h2>
                {role && (
                  <button
                    className="mini-action ml-auto"
                    type="button"
                    onClick={() =>
                      patchDraft({
                        role: "",
                      })
                    }
                  >
                    <X size={16} />
                    {" Clear"}
                  </button>
                )}
              </div>
              <textarea
                ref={jobRef}
                id="role"
                maxLength={TEXT_LIMIT}
                onPaste={checkPaste}
                value={role}
                onChange={(F) =>
                  patchDraft({
                    role: F.target.value,
                  })
                }
                spellCheck="false"
                placeholder="Paste the job posting here, including responsibilities, required skills and qualifications…"
              />
              <div className="field-note">
                <span>
                  {wordCount(role)}
                  {" words"}
                </span>
                <span>
                  {role.length.toLocaleString()}
                  {" / 40,000"}
                </span>
              </div>
            </section>
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="form-bottom">
            <span className="privacy">
              <LockKeyhole size={16} /> Analysis runs locally. Only saved
              reports go into your history.
            </span>
            <button className="button primary" type="submit">
              {pending ? (
                <React.Fragment>
                  <span className="spinner" />
                  {pending}…
                </React.Fragment>
              ) : (
                <React.Fragment>
                  {"Analyze match "}
                  <ArrowRight size={19} />
                </React.Fragment>
              )}
            </button>
          </div>
        </fieldset>
      </form>
      {confirmation && (
        <Dialog
          title={
            confirmation === "clear"
              ? "Clear both documents?"
              : "Replace with sample text?"
          }
          close={() => setConfirmation("")}
        >
          <p className="muted">
            This will remove your current inputs and match report from this tab.
          </p>
          <div className="actions mt-6">
            <button
              className="button secondary compact"
              onClick={() => setConfirmation("")}
            >
              Cancel
            </button>
            <button
              className="button primary compact"
              onClick={() => confirmAction(confirmation)}
            >
              {confirmation === "clear" ? "Clear documents" : "Use sample"}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
export { Analyzer };
