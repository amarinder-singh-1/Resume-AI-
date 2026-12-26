import React from "react";
import {
  Archive,
  BookmarkCheck,
  Bookmark,
  HardDrive,
  Save,
} from "lucide-react";
import { accountRequest, storageNotice } from "./api.js";
import { Dialog } from "./ui.jsx";
import { useAccount } from "./Accounts.jsx";

function SaveReport({ pair, report, saved, onSaved, tips, days }) {
  const { user, busy, open, notify } = useAccount(),
    [showDialog, setShowDialog] = React.useState(false),
    [pending, setPending] = React.useState(false),
    [error, setError] = React.useState(""),
    firstLine = pair.role.trim().split("\n")[0],
    [title, setTitle] = React.useState(
      firstLine.length <= 55 ? firstLine : "Resume comparison",
    ),
    progress = {
      tips,
      days,
    },
    dirty =
      saved && JSON.stringify(saved.progress) !== JSON.stringify(progress);
  function requestSave() {
    setError("");
    user ? setShowDialog(true) : open("login", () => setShowDialog(true));
  }
  async function save(P) {
    if ((P.preventDefault(), !pending)) {
      setPending(true);
      setError("");
      try {
        const A = saved
          ? await accountRequest(
              "reports/" + saved.id + "/progress",
              user,
              "PUT",
              {
                ...progress,
                revision: saved.revision,
              },
            )
          : await accountRequest("reports", user, "POST", {
              title,
              resume: pair.resume,
              role: pair.role,
              progress,
            });
        onSaved(A);
        setShowDialog(false);
        notify(
          saved
            ? "Checklist progress saved."
            : "Report saved. Open History to compare versions.",
        );
      } catch (A) {
        setError(A.message);
      } finally {
        setPending(false);
      }
    }
  }
  return (
    <React.Fragment>
      {saved && !dirty ? (
        <a href="#history" className="button secondary compact saved-link">
          <BookmarkCheck size={17} />
          Saved to history
        </a>
      ) : (
        <button
          className="button secondary compact"
          disabled={busy || pending}
          onClick={saved ? save : requestSave}
        >
          {pending ? (
            <span className="spinner" />
          ) : saved ? (
            <Save size={17} />
          ) : (
            <Bookmark size={17} />
          )}
          {saved ? "Save progress" : "Save report"}
        </button>
      )}
      {error && !showDialog && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {showDialog && (
        <Dialog
          title="Save to history"
          close={() => {
            pending || setShowDialog(false);
          }}
        >
          <form onSubmit={save}>
            <p className="local-info">
              <HardDrive size={19} />
              <span>
                Save a copy of the resume text, job description, analysis and
                checked tasks for <b>{user?.username}</b> in local history.
              </span>
            </p>
            <label className="form-label" htmlFor="report-name">
              Report name
            </label>
            <input
              className="entry"
              id="report-name"
              value={title}
              onChange={(P) => setTitle(P.target.value)}
              required={true}
              maxLength={80}
              placeholder="Data analyst · First draft"
            />
            <p className="caption mt-3">{storageNotice}</p>
            <p className="caption mt-3">
              To save a rewritten resume, review the draft in the analyzer and
              run a fresh comparison first.
            </p>
            {error && (
              <p role="alert" className="error mt-3">
                {error}
              </p>
            )}
            <div className="actions justify-end mt-6">
              <button
                type="button"
                className="button quiet compact"
                disabled={pending}
                onClick={() => setShowDialog(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="button primary compact"
                disabled={pending || !title.trim()}
              >
                {pending ? <span className="spinner" /> : <Archive size={17} />}{" "}
                {pending ? "Saving…" : "Save to history"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </React.Fragment>
  );
}
export { SaveReport };
