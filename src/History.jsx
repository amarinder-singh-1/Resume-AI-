import React from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChartColumnIncreasing,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileChartColumn,
  Files,
  FolderOpen,
  GitCompareArrows,
  Minus,
  Pencil,
  Plus,
  Search,
  History as HistoryIcon,
  Trash2,
} from "lucide-react";
import { downloadPdf, accountRequest } from "./api.js";
import { Dialog, Loading } from "./ui.jsx";
import { useAccount } from "./Accounts.jsx";
import { useReports, LoadError } from "./Saved.jsx";

const metrics = [
    ["score", "Skill coverage"],
    ["semantic", "Semantic match"],
    ["similarity", "Wording similarity"],
  ],
  formatScore = (e) => (e == null ? "N/A" : e + "%"),
  formatDate = (e) =>
    new Date(e).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
  PAGE_SIZE = 6;
function Trend({ series }) {
  const [metric, setMetric] = React.useState("score"),
    last = series.at(-1),
    label = metrics.find((s) => s[0] === metric)[1];
  return (
    <section className="panel trend">
      <div className="panel-head">
        <h2>
          <ChartColumnIncreasing size={21} />
          {" Score trend"}
        </h2>
        <span className="small-count">
          {series.length} {series.length === 1 ? "version" : "versions"}
        </span>
      </div>
      <div className="trend-controls" role="group" aria-label="Chart metric">
        {metrics.map(([s, r]) => (
          <button
            key={s}
            aria-pressed={metric === s}
            onClick={() => setMetric(s)}
          >
            {r}
          </button>
        ))}
      </div>
      <div className="plot" aria-label={label + " by version"} role="group">
        {[0, 25, 50, 75, 100].map((s) => (
          <div
            key={s}
            className="grid-rule"
            style={{
              bottom: s + "%",
            }}
          >
            <span>{s}%</span>
          </div>
        ))}
        <div className="plot-data">
          {series.slice(-8).map((s) => {
            const r = s[metric];
            return (
              <a
                key={s.id}
                className={"plot-col " + (s === last ? "latest" : "")}
                href={"#saved/" + s.id}
                title={s.title + " · " + formatDate(s.created_at)}
                aria-label={
                  "Open version " +
                  s.version +
                  ", " +
                  s.title +
                  ", " +
                  label +
                  " " +
                  formatScore(r)
                }
              >
                <div className="plot-track">
                  <div
                    className={"plot-bar " + (r == null ? "absent" : "")}
                    style={{
                      height: (r || 0) + "%",
                    }}
                  >
                    <b>{formatScore(r)}</b>
                  </div>
                </div>
                <span>V{s.version}</span>
              </a>
            );
          })}
        </div>
      </div>
      <p className="caption">
        {series.length > 8 ? "Latest eight versions. " : ""}Select a bar to open
        that report. Each version uses the same job description.
      </p>
    </section>
  );
}
function Change({ before, after }) {
  if (before == null || after == null) return <b className="delta">N/A</b>;
  const a = after - before,
    Icon = a > 0 ? ArrowUpRight : a < 0 ? ArrowDownRight : Minus;
  return (
    <b className={"delta " + (a > 0 ? "positive" : a < 0 ? "negative" : "")}>
      <Icon size={14} />
      {a > 0 ? "+" : ""}
      {a} {Math.abs(a) === 1 ? "pt" : "pts"}
    </b>
  );
}
function CompareVersions({ series }) {
  const [start, setStart] = React.useState(0),
    [end, setEnd] = React.useState(series.length - 1),
    before = series[start],
    after = series[end],
    gained = after.found.filter((d) => !before.found.includes(d)),
    lost = before.found.filter((d) => !after.found.includes(d)),
    options = series.map((d, c) => (
      <option key={d.id} value={c}>
        V{d.version}
        {" · "}
        {d.title}
      </option>
    ));
  return (
    <section className="panel changes">
      <h2>
        <GitCompareArrows size={20} />
        {" Compare versions"}
      </h2>
      {series.length === 1 ? (
        <div className="one-version">
          <div className="mini-folder">
            <Files size={25} />
          </div>
          <h3>Your first version is saved</h3>
          <p>
            Open the report, select Edit inputs and revise your resume. Keep the
            job description the same, analyze again, then save the new version.
          </p>
          <a href={"#saved/" + before.id} className="mini-action">
            {"Open first report "}
            <ArrowRight size={16} />
          </a>
        </div>
      ) : (
        <React.Fragment>
          <div className="version-pickers">
            <select
              aria-label="Earlier version"
              className="entry"
              value={start}
              onChange={(d) => {
                const c = Number(d.target.value);
                setStart(c);
                c >= end && setEnd(c + 1);
              }}
            >
              {options.slice(0, -1)}
            </select>
            <ArrowRight size={16} />
            <select
              aria-label="Later version"
              className="entry"
              value={end}
              onChange={(d) => {
                const c = Number(d.target.value);
                setEnd(c);
                c <= start && setStart(c - 1);
              }}
            >
              {options.slice(1)}
            </select>
          </div>
          {metrics.map(([d, c]) => (
            <div className="metric-change" key={d}>
              <b>{c}</b>
              <span>
                {formatScore(before[d])} <ArrowRight size={13} />{" "}
                <strong>{formatScore(after[d])}</strong>
              </span>
              <Change before={before[d]} after={after[d]} />
            </div>
          ))}
          <div className="change-summary">
            {!!gained.length && (
              <div>
                <b>New matches</b> {gained.join(", ")}
              </div>
            )}
            {!!lost.length && (
              <div>
                <b>No longer matched</b> {lost.join(", ")}
              </div>
            )}
            {!gained.length && !lost.length && (
              <div>No change in the matched skills.</div>
            )}
            <p className="caption">Changes are in percentage points.</p>
          </div>
        </React.Fragment>
      )}
    </section>
  );
}
function ReportDialog({ action, close, update }) {
  const { user, notify } = useAccount(),
    [title, setTitle] = React.useState(action.row.title),
    [pending, setPending] = React.useState(false),
    [error, setError] = React.useState(""),
    deleting = action.kind === "delete";
  async function submit(m) {
    if ((m.preventDefault(), !pending)) {
      setPending(true);
      setError("");
      try {
        const x = await accountRequest(
          "reports/" + action.row.id,
          user,
          deleting ? "DELETE" : "PATCH",
          deleting
            ? undefined
            : {
                title,
              },
        );
        update(action.row.id, deleting ? null : x);
        notify(deleting ? "Report deleted." : "Report renamed.");
        close();
      } catch (x) {
        setError(x.message);
      } finally {
        setPending(false);
      }
    }
  }
  return (
    <Dialog
      title={deleting ? "Delete this report?" : "Rename report"}
      close={() => {
        pending || close();
      }}
    >
      <form onSubmit={submit}>
        {deleting ? (
          <p className="danger-note">
            {"This will permanently remove "}
            <b>{action.row.title}</b>
            {
              " and its checked tasks from your history. Other versions will stay saved."
            }
          </p>
        ) : (
          <React.Fragment>
            <label htmlFor="rename" className="form-label">
              Report name
            </label>
            <input
              id="rename"
              className="entry"
              value={title}
              onChange={(m) => setTitle(m.target.value)}
              maxLength={80}
              required={true}
            />
          </React.Fragment>
        )}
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
            onClick={close}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={"button compact " + (deleting ? "danger" : "primary")}
            disabled={pending || !title.trim()}
          >
            {pending ? (
              <span className="spinner" />
            ) : deleting ? (
              <Trash2 size={16} />
            ) : (
              <Check size={16} />
            )}
            {deleting ? "Delete report" : "Save name"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function ReportList({ rows, update }) {
  const { user } = useAccount(),
    [search, setSearch] = React.useState(""),
    [page, setPage] = React.useState(0),
    [action, setAction] = React.useState(null),
    [error, setError] = React.useState(""),
    filtered = rows.filter((y) =>
      y.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
    ),
    pages = Math.ceil(filtered.length / PAGE_SIZE),
    current = Math.max(0, Math.min(page, pages - 1));
  async function exportPdf(y) {
    setError("");
    try {
      await downloadPdf({}, user, y.id);
    } catch (M) {
      setError(M.message);
    }
  }
  return (
    <section className="panel library">
      <div className="panel-head">
        <h2>
          <HistoryIcon size={20} />
          {" Saved reports"}{" "}
          <span className="small-count">{filtered.length}</span>
        </h2>
        <label className="find-report">
          <Search size={16} />
          <input
            type="search"
            aria-label="Search reports"
            placeholder="Search reports"
            value={search}
            onChange={(y) => {
              setSearch(y.target.value);
              setPage(0);
            }}
          />
        </label>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="library-list">
        <div className="list-heading library-grid">
          <b>Report</b>
          <b>Skills</b>
          <b>Semantic</b>
          <b>Wording</b>
          <b>Actions</b>
        </div>
        {filtered
          .slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
          .map((y) => (
            <div className="library-row library-grid" key={y.id}>
              <a
                className="open-entry"
                href={"#saved/" + y.id}
                aria-label={"Open " + y.title}
              >
                <span className="sheet-icon">
                  <FileChartColumn size={20} />
                </span>
                <span>
                  <b>{y.title}</b>
                  <small>
                    {formatDate(y.created_at)}
                    {" · V"}
                    {y.version}
                  </small>
                </span>
              </a>
              {metrics.map(([M, p], h) => (
                <div className="entry-metric" key={M}>
                  <span>{["Skills", "Semantic", "Wording"][h]}</span>
                  <b title={p} className={h === 0 ? "coverage-tag" : ""}>
                    {formatScore(y[M])}
                  </b>
                </div>
              ))}
              <div className="row-actions">
                <button
                  className="icon-button"
                  title="Download PDF"
                  aria-label={"Download PDF for " + y.title}
                  onClick={() => exportPdf(y)}
                >
                  <Download size={16} />
                </button>
                <button
                  className="icon-button"
                  title="Rename"
                  aria-label={"Rename " + y.title}
                  onClick={() =>
                    setAction({
                      row: y,
                      kind: "rename",
                    })
                  }
                >
                  <Pencil size={16} />
                </button>
                <button
                  className="icon-button remove"
                  title="Delete"
                  aria-label={"Delete " + y.title}
                  onClick={() =>
                    setAction({
                      row: y,
                      kind: "delete",
                    })
                  }
                >
                  <Trash2 size={16} />
                </button>
                <a
                  className="icon-button open-arrow"
                  title="Open report"
                  aria-label={"View " + y.title}
                  href={"#saved/" + y.id}
                >
                  <ChevronRight size={19} />
                </a>
              </div>
            </div>
          ))}
        {!filtered.length && (
          <div className="empty-search">
            <p>No reports match that name.</p>
            <button className="mini-action" onClick={() => setSearch("")}>
              Clear search
            </button>
          </div>
        )}
      </div>
      {pages > 1 && (
        <div className="page-controls">
          <span>
            {"Page "}
            {current + 1}
            {" of "}
            {pages}
          </span>
          <button
            onClick={() => setPage(current - 1)}
            disabled={!current}
            className="icon-button"
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => setPage(current + 1)}
            disabled={current >= pages - 1}
            className="icon-button"
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
      {action && (
        <ReportDialog
          action={action}
          close={() => setAction(null)}
          update={update}
        />
      )}
    </section>
  );
}
function History() {
  const { data, error, retry, setData } = useReports("reports"),
    [o, s] = React.useState("");
  if (error) return <LoadError message={error} retry={retry} />;
  if (!data) return <Loading message="Loading your history…" />;
  const r = new Map(),
    i = [...data]
      .reverse()
      .map((c) => {
        r.has(c.job_key) || r.set(c.job_key, []);
        const f = r.get(c.job_key),
          m = {
            ...c,
            version: f.length + 1,
          };
        f.push(m);
        return m;
      })
      .reverse(),
    l = r.has(o) ? o : data[0]?.job_key,
    u = r.get(l);
  function d(c, f) {
    setData((m) =>
      f ? m.map((x) => (x.id === c ? f : x)) : m.filter((x) => x.id !== c),
    );
  }
  return (
    <main className="wrap content history">
      <div className="page-head">
        <div>
          <div className="eyebrow">My workspace</div>
          <h1 tabIndex={-1}>Report history</h1>
          <p>
            {data.length
              ? data.length +
                " saved " +
                (data.length === 1 ? "report" : "reports") +
                " for " +
                r.size +
                " job " +
                (r.size === 1 ? "description" : "descriptions") +
                "."
              : "Track how your resume matches a job across different drafts."}
          </p>
        </div>
        <a className="button primary compact" href="#analyzer">
          <Plus size={17} />
          {" Open analyzer"}
        </a>
      </div>
      {u ? (
        <React.Fragment>
          {r.size > 1 && (
            <div className="job-filter">
              <label htmlFor="job-group">Compare versions for</label>
              <select
                id="job-group"
                className="entry"
                value={l}
                onChange={(c) => s(c.target.value)}
              >
                {[...r.entries()].reverse().map(([c, f]) => (
                  <option key={c} value={c}>
                    {f[0].title}
                    {" · "}
                    {f.length} {f.length === 1 ? "version" : "versions"} · #
                    {f[0].id}
                  </option>
                ))}
              </select>
              <span className="caption">
                Grouped by job description and named after the first saved
                version.
              </span>
            </div>
          )}
          <div className="history-grid">
            <Trend series={u} />
            <CompareVersions key={u.map((c) => c.id).join("-")} series={u} />
          </div>
          <ReportList rows={i} update={d} />
        </React.Fragment>
      ) : (
        <section className="panel empty-state">
          <div className="welcome-icon">
            <FolderOpen size={30} />
          </div>
          <h2>Your history is ready</h2>
          <p>
            {"Run a comparison and select "}
            <b>Save report</b>. Save a second draft for the same job to see what
            changed.
          </p>
          <a className="button secondary compact" href="#sample">
            {"Try a sample report "}
            <ArrowRight size={17} />
          </a>
        </section>
      )}
    </main>
  );
}
export { History };
