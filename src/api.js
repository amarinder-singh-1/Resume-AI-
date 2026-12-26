// Keep guest data in memory. Only the authenticated reports API persists a draft.
async function request(path, options = {}) {
  const response = await fetch(path, { cache: "no-store", ...options }).catch(
    () => {
      throw new Error(
        "Cannot reach ResumeIQ. Keep the Python server running and try again.",
      );
    },
  );
  if (!response.ok) {
    if (
      response.status === 401 &&
      (path.startsWith("/api/reports") || path === "/api/logout")
    ) {
      window.dispatchEvent(new Event("resumeiq-session-check"));
    }
    const { detail } = await response.json().catch(() => ({}));
    throw new Error(
      typeof detail === "string"
        ? detail
        : "Could not process the request. Check your input and try again.",
    );
  }
  return response;
}

function json(body, method = "POST") {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
function authenticated(user, method = "GET", body) {
  const options =
    body === undefined ? { method, headers: {} } : json(body, method);
  options.headers["X-ResumeIQ"] = user?.guard || "guest";
  return { ...options, credentials: "same-origin" };
}
export async function accountRequest(path, user, method, body) {
  return (
    await request("/api/" + path, authenticated(user, method, body))
  ).json();
}
export async function extractResume(file) {
  const kind = file.name.split(".").pop().toLowerCase();
  if (!["pdf", "docx", "txt"].includes(kind))
    throw new Error("Choose a PDF, DOCX or TXT file.");
  if (!file.size || file.size > 5000000)
    throw new Error("Choose a nonempty file of 5 MB or less.");
  const result = await request("/extract/" + kind, {
    method: "POST",
    body: file,
  });
  return (await result.json()).text;
}
export async function loadSample() {
  return {
    ...(await (await request("/sample")).json()),
    filename: "Sample resume",
    sample: true,
  };
}
export async function compare({ resume, role }) {
  return (await request("/compare", json({ resume, role }))).json();
}
export async function rewrite(text, role) {
  return (await request("/rewrite", json({ text, role }))).json();
}
export async function downloadPdf({ resume, role, sample }, user, id) {
  const response = id
    ? await request("/api/reports/" + id + "/pdf", authenticated(user))
    : await request("/report", json({ resume, role }));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = sample ? "ResumeIQ-Sample.pdf" : "ResumeIQ-Report.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export const storageNotice =
  "This saves plain text in an unencrypted SQLite file on this computer. Remove private details first or download a PDF instead.";
