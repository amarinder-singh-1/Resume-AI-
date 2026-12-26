import React from "react";
import { ArrowRight, ChartNoAxesCombined, UserRoundPlus } from "lucide-react";
import { accountRequest } from "./api.js";
import { Loading } from "./ui.jsx";
import { useAccount } from "./Accounts.jsx";
import { Report } from "./Report.jsx";

function GuestHistory() {
  const { open } = useAccount();
  return (
    <main className="wrap content guest-history">
      <section className="panel empty-state">
        <div className="welcome-icon">
          <ChartNoAxesCombined size={32} />
        </div>
        <h1 tabIndex={-1}>See how your resume changes</h1>
        <p>
          Sign in to save reports, revisit your checklists and compare resume
          versions for the same job. History is stored on this computer. Only
          reports you choose to save appear here.
        </p>
        <div className="actions justify-center">
          <button
            className="button primary compact"
            onClick={() => open("register")}
          >
            <UserRoundPlus size={17} />
            {" Create account"}
          </button>
          <button
            className="button secondary compact"
            onClick={() => open("login")}
          >
            Sign in
          </button>
        </div>
        <a className="mini-action" href="#analyzer">
          {"Continue as a guest "}
          <ArrowRight size={16} />
        </a>
      </section>
    </main>
  );
}
function useReports(path) {
  const { user } = useAccount(),
    [data, setData] = React.useState(null),
    [error, setError] = React.useState(""),
    [attempt, setAttempt] = React.useState(0);
  React.useEffect(() => {
    let l = false;
    user &&
      accountRequest(path, user)
        .then((u) => {
          l || setData(u);
        })
        .catch((u) => {
          l || setError(u.message);
        });
    return () => {
      l = true;
    };
  }, [path, user?.guard, attempt]);
  return {
    data,
    error,
    setData,
    retry() {
      setError("");
      setAttempt((l) => l + 1);
    },
  };
}
function LoadError({ message, retry }) {
  return (
    <main className="wrap content">
      <div className="panel empty-state">
        <h1 tabIndex={-1}>History unavailable</h1>
        <p role="alert">{message}</p>
        <div className="actions">
          <a href="#history" className="button secondary compact">
            History
          </a>
          <button className="button primary compact" onClick={retry}>
            Try again
          </button>
        </div>
      </div>
    </main>
  );
}
function SavedView({ data, edit, guide }) {
  const [n, o] = React.useState(data.saved.progress.tips);
  return (
    <Report
      {...data}
      initialSaved={data.saved}
      done={n}
      setDone={o}
      guide={guide}
      editSaved={() => edit(data.pair)}
      onReview={(s) =>
        edit({
          ...data.pair,
          resume: s,
          filename: "Edited draft",
        })
      }
    />
  );
}
function SavedReport({ id, edit, guide }) {
  const { data, error, retry } = useReports("reports/" + id);
  return error ? (
    <LoadError message={error} retry={retry} />
  ) : data ? (
    <SavedView data={data} edit={edit} guide={guide} />
  ) : (
    <Loading message="Opening saved report…" />
  );
}
export { GuestHistory, useReports, LoadError, SavedReport };
