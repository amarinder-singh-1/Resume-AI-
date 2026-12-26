import catalog from "../src/catalog.json" with { type: "json" };
import { extractDocument, makePdf, compare } from "./engine.mjs";
export { compare, rewrite } from "./engine.mjs";
export const storageNotice =
  "This saves plain text in this browser profile. Anyone with access to this profile can read it. Remove private details first or download a PDF instead.";
export const loadSample = async () => ({
  ...catalog.sample,
  filename: "Sample resume",
  sample: true,
});
export async function extractResume(file) {
  const kind = file.name.split(".").pop().toLowerCase();
  if (!["pdf", "docx", "txt"].includes(kind))
    throw Error("Choose a PDF, DOCX or TXT file.");
  if (!file.size || file.size > 5000000)
    throw Error("Choose a nonempty file of 5 MB or less.");
  return extractDocument(file, kind);
}
export async function downloadPdf(pair, user, id, report) {
  return makePdf(report || (await accountRequest("reports/" + id)).report);
}
function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("resumeiq-drafts-v1", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("reports", {
        autoIncrement: true,
        keyPath: "id",
      });
    req.onerror = () => reject(Error("Allow site storage to use history."));
    req.onsuccess = () => resolve(req.result);
  });
}
function summary({
  id,
  created_at,
  title,
  progress,
  revision,
  job_key,
  report,
}) {
  const { found, gaps, semantic, score, similarity } = report;
  return {
    id,
    created_at,
    title,
    progress,
    revision,
    job_key,
    found,
    gaps,
    semantic: semantic.score,
    score,
    similarity,
  };
}
export async function accountRequest(path, user, method = "GET", body = {}) {
  const [resource, key, action] = path.split("/");
  if (resource !== "reports")
    throw Error("This version stores reports in your browser.");
  const title = body.title?.trim();
  if (["POST", "PATCH"].includes(method) && !title)
    throw Error("Give your report a name.");
  // Finish asynchronous work before opening the IndexedDB transaction.
  let draft;
  if (method === "POST") {
    const { resume, role, progress } = body;
    draft = {
      title,
      progress,
      revision: 0,
      job_key: role.toLowerCase().trim().replace(/\s+/g, " "),
      created_at: Date.now(),
      pair: { resume, role },
      report: await compare(body),
    };
  }
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(
        "reports",
        method === "GET" ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("reports");
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(
          Error("Could not save history. Check available browser storage."),
        );
      if (draft) {
        const add = store.add(draft);
        add.onsuccess = () => {
          result = summary({ ...draft, id: add.result });
        };
      } else if (!key) {
        const all = store.getAll();
        all.onsuccess = () => {
          result = all.result.reverse().map(summary);
        };
      } else {
        const get = store.get(Number(key));
        get.onsuccess = () => {
          const item = get.result;
          if (!item) return reject(Error("Report not found."));
          if (method === "DELETE") {
            store.delete(item.id);
            result = { ok: true };
            return;
          }
          if (method === "GET") {
            result = {
              saved: summary(item),
              pair: { ...item.pair, filename: item.title },
              report: item.report,
            };
            return;
          }
          if (method === "PATCH") item.title = title;
          else if (method === "PUT" && action === "progress") {
            if (item.revision !== body.revision)
              return reject(
                Error("Progress changed in another tab. Reopen the report."),
              );
            item.progress = { tips: body.tips, days: body.days };
            item.revision++;
          } else return reject(Error("Unknown history action."));
          store.put(item);
          result = summary(item);
        };
      }
    });
  } finally {
    db.close();
  }
}
