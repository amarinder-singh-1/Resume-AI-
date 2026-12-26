import React from "react";
import { History } from "./History.jsx";
import { createRoot } from "react-dom/client";
import { compare, loadSample } from "./api.js";
import { Home } from "./Home.jsx";
import { Header, Footer, Dialog, ScoringGuide, Loading } from "./ui.jsx";
import { Analyzer } from "./Analyzer.jsx";
import { useAccount, AccountProvider, AccountButton } from "./Accounts.jsx";
import { Report } from "./Report.jsx";
import { GuestHistory, SavedReport } from "./Saved.jsx";

const emptyDraft = {
    resume: "",
    role: "",
    filename: "",
    sample: false,
  },
  titles = {
    home: "Resume analyzer",
    analyzer: "Compare your resume",
    sample: "Sample report",
    report: "Match report",
    history: "Report history",
    saved: "Saved report",
  };
function getPage() {
  const e = window.location.hash.slice(1);
  return /^saved\/[1-9]\d{0,17}$/.test(e)
    ? "saved"
    : e === "saved"
      ? "history"
      : Object.hasOwn(titles, e)
        ? e
        : "home";
}
function App() {
  const [page, setPage] = React.useState(getPage),
    [savedId, setSavedId] = React.useState(window.location.hash.split("/")[1]),
    { user, busy } = useAccount(),
    [pendingCopy, setPendingCopy] = React.useState(null),
    [dark, setDark] = React.useState(
      document.documentElement.classList.contains("dark"),
    ),
    [draft, setDraft] = React.useState(emptyDraft),
    [report, setReport] = React.useState(null),
    [sample, setSample] = React.useState(null),
    [error, setError] = React.useState(""),
    [dialog, setDialog] = React.useState(""),
    [done, setDone] = React.useState([]),
    [sampleDone, setSampleDone] = React.useState([]),
    [editedSample, setEditedSample] = React.useState(""),
    guide = () => setDialog("guide"),
    close = () => setDialog("");
  React.useEffect(() => {
    const q = () => {
      setPage(getPage());
      setSavedId(window.location.hash.split("/")[1]);
      setPendingCopy(null);
      setDialog("");
    };
    window.addEventListener("hashchange", q);
    return () => window.removeEventListener("hashchange", q);
  }, []);
  React.useEffect(() => {
    if (page === "report" && !report) {
      window.location.replace("#analyzer");
      return;
    }
    document.title = titles[page] + " · ResumeIQ";
    window.scrollTo(0, 0);
    document.querySelector("main h1")?.focus({
      preventScroll: true,
    });
  }, [page, report, savedId]);
  React.useEffect(() => {
    if (page !== "sample" || sample) return;
    let q = false;
    setError("");
    async function ce() {
      try {
        const ke = await loadSample(),
          jt = await compare(ke);
        q ||
          setSample({
            pair: ke,
            report: jt,
          });
      } catch (ke) {
        q || setError(ke.message);
      }
    }
    ce();
    return () => {
      q = true;
    };
  }, [page, sample]);
  function toggleTheme() {
    document.documentElement.classList.toggle("dark", !dark);
    setDark(!dark);
    try {
      localStorage.setItem("resumeiq-theme", dark ? "light" : "dark");
    } catch {}
  }
  function changeDraft(q) {
    setDraft(q);
    setReport(null);
    setDone([]);
  }
  function copy(q) {
    changeDraft({
      ...q,
      sample: false,
    });
    close();
    setPendingCopy(null);
    window.location.hash = "analyzer";
  }
  function editSaved(q) {
    (draft.resume || draft.role) &&
    (q.resume !== draft.resume || q.role !== draft.role)
      ? (setPendingCopy(q), setDialog("copy"))
      : copy(q);
  }
  function review(q) {
    changeDraft({
      ...draft,
      resume: q,
      filename: "Edited draft",
      sample: false,
    });
    window.location.hash = "analyzer";
  }
  function editSample(q = "") {
    changeDraft(
      q
        ? {
            ...sample.pair,
            resume: q,
            filename: "Edited sample",
            sample: false,
          }
        : sample.pair,
    );
    close();
    window.location.hash = "analyzer";
  }
  return (
    <React.Fragment>
      <Header
        accountButton={<AccountButton />}
        page={page === "saved" ? "history" : page}
        hasReport={!!report && page !== "sample"}
        dark={dark}
        toggle={toggleTheme}
        guide={guide}
      />
      {page === "home" && <Home />}
      {(page === "history" || page === "saved") &&
        (busy ? (
          <Loading message="Checking account…" />
        ) : user ? (
          page === "history" ? (
            <History />
          ) : (
            <SavedReport
              key={savedId}
              id={savedId}
              edit={editSaved}
              guide={guide}
            />
          )
        ) : (
          <GuestHistory />
        ))}
      {dialog === "copy" && pendingCopy && (
        <Dialog title="Replace the current draft?" close={close}>
          <p className="muted">
            Opening this copy in the analyzer will replace your unsaved inputs.
            Your saved reports will stay unchanged.
          </p>
          <div className="actions mt-6">
            <button className="button secondary compact" onClick={close}>
              Cancel
            </button>
            <button
              className="button primary compact"
              onClick={() => copy(pendingCopy)}
            >
              Replace draft
            </button>
          </div>
        </Dialog>
      )}
      {page === "analyzer" && (
        <Analyzer
          draft={draft}
          change={changeDraft}
          showResult={(q) => {
            setReport(q);
            setDone([]);
            window.location.hash = "report";
          }}
        />
      )}
      {page === "report" && report && (
        <Report
          report={report}
          onReview={review}
          pair={draft}
          guide={guide}
          done={done}
          setDone={setDone}
        />
      )}
      {page === "sample" &&
        (sample ? (
          <Report
            demo={true}
            {...sample}
            guide={guide}
            done={sampleDone}
            setDone={setSampleDone}
            onReview={(q) => {
              (draft.resume || draft.role) && !draft.sample
                ? (setEditedSample(q), setDialog("replace"))
                : editSample(q);
            }}
            editSample={() => {
              (draft.resume || draft.role) && !draft.sample
                ? (setEditedSample(""), setDialog("replace"))
                : editSample();
            }}
          />
        ) : error ? (
          <main className="wrap content">
            <p className="error" role="alert">
              {error}
            </p>
            <a href="#home" className="button secondary mt-6">
              Back to home
            </a>
          </main>
        ) : (
          <Loading message="Loading sample report…" />
        ))}
      {page !== "home" && <Footer guide={guide} />}
      {dialog === "guide" && <ScoringGuide close={close} />}
      {dialog === "replace" && (
        <Dialog title="Replace the current draft?" close={close}>
          <p className="muted">
            Editing the sample will replace your current inputs and report.
          </p>
          <div className="actions mt-6">
            <button className="button secondary compact" onClick={close}>
              Cancel
            </button>
            <button
              className="button primary compact"
              onClick={() => editSample(editedSample)}
            >
              Replace draft
            </button>
          </div>
        </Dialog>
      )}
    </React.Fragment>
  );
}
createRoot(document.getElementById("root")).render(
  <AccountProvider>
    <App />
  </AccountProvider>,
);
