import catalog from "../src/catalog.json" with { type: "json" };
import { patterns, detectSkills } from "../src/application.mjs";
import { unzipSync, strFromU8 } from "fflate";
var stopWords = new Set(catalog.stop),
  normalize = (e) => e.replace(/\s+/g, " ").trim(),
  clamp = (e) => Math.max(0, Math.min(1, e)),
  percent = (e) => Math.round(100 * clamp(e)),
  dot = (e, t) => e.reduce((n, i, r) => n + i * t[r], 0),
  inference;
async function loadModel() {
  let [ort, { Tokenizer }, vocabulary, modelBytes] = await Promise.all([
    import("onnxruntime-web/wasm"),
    import("@huggingface/tokenizers"),
    fetch("./tokenizer.json").then((r) => r.json()),
    fetch("./minilm.onnx").then((r) => {
      if (!r.ok) throw new Error("Model unavailable");
      return r.arrayBuffer();
    }),
  ]);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = {
    mjs: new URL("./ort-wasm-simd-threaded.mjs", location.href).href,
    wasm: new URL("./ort-wasm-simd-threaded.wasm", location.href).href,
  };
  ort.env.logLevel = "error";
  return {
    ort,
    tokenizer: new Tokenizer(vocabulary, {}),
    model: await ort.InferenceSession.create(modelBytes, {
      executionProviders: ["wasm"],
    }),
  };
}
async function embed(texts) {
  let { ort, model, tokenizer } = await (inference ??= loadModel().catch(
      (c) => {
        throw ((inference = null), c);
      },
    )),
    vectors = [];
  for (let c of texts) {
    let a = tokenizer.encode(c).ids;
    a.length > 128 && ((a.length = 127), a.push(102));
    let u = (p) =>
        new ort.Tensor("int64", BigInt64Array.from(p, BigInt), [1, a.length]),
      h = {
        input_ids: u(a),
        attention_mask: u(a.map(() => 1)),
        token_type_ids: u(a.map(() => 0)),
      },
      o = await model.run(h),
      f = o.last_hidden_state.data,
      s = new Float32Array(384);
    for (let p = 0; p < f.length; p++) s[p % 384] += f[p] / a.length;
    let l = Math.hypot(...s) || 1;
    vectors.push(s.map((p) => p / l));
    Object.values(o).forEach((p) => p.dispose());
    Object.values(h).forEach((p) => p.dispose());
  }
  return vectors;
}
function passages(text, isJob = false) {
  let seen = new Set(),
    lines = [];
  for (let r of text.split(/[\r\n•▪◦]+|(?<=[.!?])\s+/)) {
    if (
      ((r = normalize(r).replace(/^[ *–—-]+|[ *–—-]+$/g, "")),
      /^(projects?|experience|work experience|employment|education|contact|profile|(?:technical )?skills|summary|qualifications|requirements|responsibilities|job description|about us|benefits|preferred qualifications):?$/i.test(
        r,
      ) ||
        ((r = r
          .replace(/https?:\/\/\S+|\S+@\S+|(?:\+?\d[ ()-]*){9,}/g, "")
          .trim()),
        !r.match(/[a-z]+/gi)?.some((a) => !stopWords.has(a.toLowerCase()))))
    )
      continue;
    let c = r.split(/\s+/);
    for (let a = 0; a < c.length; a += 52) {
      let u = c.slice(a, a + 52).join(" "),
        h = u.toLowerCase();
      seen.has(h) || lines.push(u);
      seen.add(h);
    }
  }
  if (
    (isJob &&
      lines.length > 1 &&
      lines[0].split(" ").length <= 6 &&
      /\b(intern|internship|developer|scientist|engineer|analyst|manager|assistant|designer|coordinator|specialist|consultant|architect|programmer)$/i.test(
        lines[0],
      ) &&
      lines.shift(),
    lines.some((r) => r.split(" ").length >= 4) &&
      ((lines = lines.filter(
        (r) => r.split(" ").length >= 3 || detectSkills(r).length,
      )),
      !isJob))
  ) {
    let r = lines.filter(
      (c) =>
        c.split(" ").length > 5 ||
        !/^[\w &+./-]+ (?:student|undergraduate|graduate)$/i.test(c),
    );
    r.length && (lines = r);
  }
  return lines;
}
async function semanticMatch(resume, role) {
  let resumeLines = passages(resume),
    jobLines = passages(role, true),
    candidates = resumeLines.slice(0, 64),
    requirements = jobLines.slice(0, 32),
    result = {
      model: "all-MiniLM-L6-v2",
      available: true,
      score: null,
      limited: resumeLines.length > 64 || jobLines.length > 32,
      lines: candidates.length,
      pairs: [],
    };
  if (!requirements.length || !candidates.length) return result;
  try {
    let u = await embed(requirements.concat(candidates)),
      h = 0;
    result.pairs = requirements.map((o, f) => {
      let s = candidates.map((m, d) =>
          clamp(dot(u[f], u[d + requirements.length])),
        ),
        l = Math.max(...s),
        p = candidates[s.indexOf(l)];
      h += l;
      return {
        job: o,
        evidence: p,
        score: percent(l),
        shared: detectSkills(o).filter((m) => patterns[m].test(p)),
      };
    });
    result.score = percent(h / requirements.length);
  } catch (u) {
    console.warn(
      "ResumeIQ model unavailable",
      u?.name,
      /^(no available backend|Failed to fetch|WebAssembly)/.test(u?.message)
        ? u.message.slice(0, 260)
        : "Unable to run the browser model.",
    );
    result.available = false;
  }
  return result;
}
function wordingSimilarity(resume, role) {
  function frequencies(h) {
    let o = (h.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) || []).filter(
        (s) => !stopWords.has(s),
      ),
      f = new Map();
    o.forEach((s, l) => {
      if ((f.set(s, (f.get(s) || 0) + 1), l)) {
        let p = o[l - 1] + " " + s;
        f.set(p, (f.get(p) || 0) + 1);
      }
    });
    return f;
  }
  let left = frequencies(resume),
    right = frequencies(role);
  if (!left.size || !right.size) return null;
  let normA = 0,
    normB = 0,
    product = 0;
  for (let h of new Set([...left.keys(), ...right.keys()])) {
    let o = left.get(h) || 0,
      f = right.get(h) || 0,
      s = o && f ? 1 : 1 + Math.log(1.5);
    normA += (o * s) ** 2;
    normB += (f * s) ** 2;
    product += o * f * s ** 2;
  }
  return percent(product / Math.sqrt(normA * normB));
}
function excerpt(text, skill) {
  let match = text.match(patterns[skill]);
  if (!match) return null;
  let before = text.slice(0, match.index).split("\n").at(-1),
    after = text.slice(match.index + match[0].length).split("\n")[0];
  return {
    before: (before.length > 68 ? "…" : "") + before.slice(-68).trimStart(),
    term: match[0],
    after: after.slice(0, 85).trimEnd() + (after.length > 85 ? "…" : ""),
  };
}
function careerPlan(known, found, gaps, role) {
  let roles = Object.entries(catalog.roles),
    profiles = roles
      .map(([o, f]) => ({
        title: o,
        found: f.split("|").filter((s) => known.includes(s)),
        missing: f.split("|").filter((s) => !known.includes(s)),
      }))
      .filter((o) => o.found.length >= 2),
    a = (o) => o.found.filter((f) => found.includes(f)).length;
  profiles.sort(
    (o, f) =>
      f.found.length - o.found.length ||
      a(f) - a(o) ||
      o.title.localeCompare(f.title),
  );
  let plans = [];
  function addProject(o, f) {
    if (!o || plans.length === 3) return;
    let [s, l, p, m] = catalog.projects[o];
    plans.push({
      skill: o,
      title: s,
      reason: f,
      goal: p,
      steps: [
        "Practice " + l + " with a short " + o + " example.",
        "Write one example input and its expected result. List two edge cases.",
        p,
        "Handle both edge cases. Explain how you used " + o + ".",
        m,
        "Add a reproducible example and record one measured outcome or limitation.",
        "Write a README, include a demo and explain how you tested the work.",
      ],
    });
  }
  [...gaps]
    .sort((o, f) => role.search(patterns[o]) - role.search(patterns[f]))
    .slice(0, 3)
    .forEach((o) => addProject(o, "Job skill to explore"));
  profiles.length &&
    addProject(
      profiles[0].missing.find((o) => !gaps.includes(o)),
      "Practice for " + profiles[0].title.toLowerCase(),
    );
  addProject(
    (found.length ? found : known).find(
      (o) => !plans.some((f) => f.title === catalog.projects[o][0]),
    ),
    "Strengthen an existing skill",
  );
  return {
    plans,
    profileCount: roles.length,
    roles: profiles.slice(0, 3),
  };
}
var bulletPrefix = /^\s*(?:[•▪◦*–—-]|\d+[.)])\s*/,
  actionVerb = new RegExp(
    "^(" +
      Object.keys(catalog.base).join("|") +
      "|launched|published|coordinated|contributed|assisted|validated)\\b",
    "i",
  );
function review(text) {
  let bullets = [],
    issues = [];
  text.split("\n").forEach((r, c) => {
    let a = r.replace(bulletPrefix, "").trim();
    if (!a || /@|https?:\/\//.test(a)) return;
    a.length <= 450 &&
      (bulletPrefix.test(r) ||
        actionVerb.test(a) ||
        /^(I |responsible for |assisted |helped )/i.test(a)) &&
      bullets.push({
        index: c,
        text: a,
      });
    let u = (h, o, f) => {
      issues.length < 12 &&
        issues.push({
          kind: h,
          line: c + 1,
          source: o,
          fix: f,
        });
    };
    for (let h of a.matchAll(/\b([A-Za-z]+)\s+\1\b/gi))
      u("Repeated word", h[0], h[1]);
    for (let h of a.matchAll(/\b[A-Za-z]{3,25}\b/g)) {
      let o = h[0].toLowerCase();
      Object.hasOwn(catalog.fixes, o) && u("Spelling", h[0], catalog.fixes[o]);
    }
    for (let h of a.matchAll(
      /\ba (app|interface|engine|API|intern|algorithm)\w*\b/gi,
    ))
      u("Article", h[0], "an " + h[0].slice(2));
    for (let h of a.matchAll(
      /\b(results|tools|projects|models|reports) (was|is)\b/gi,
    ))
      u(
        "Agreement",
        h[0],
        h[1] + (h[2].toLowerCase() === "is" ? " are" : " were"),
      );
  });
  let i = [
    [
      "Contact email",
      /\S+@\S+\.\S+/.test(text),
      "Include an email address you check regularly.",
    ],
    [
      "Skills section",
      /^\s*(?:(?:technical |core )?skills|technologies)\s*:?\s*$/im.test(text),
      "Add a clear Skills heading.",
    ],
    [
      "Projects or experience",
      /^\s*([\w ]*projects?|[\w ]*experience)\s*:?\s*$/im.test(text),
      "Label your practical work.",
    ],
    [
      "Action verbs",
      bullets.some((r) => actionVerb.test(r.text)),
      "Start with an action you took.",
    ],
    [
      "Measurable evidence",
      /\d[\d.,]*\s*(?:%|hours?|users?|records?|rows?|readings?|files?|tests?|requests?|customers?|minutes?|seconds?)/i.test(
        text,
      ),
      "Add a verified number to describe the scope or outcome.",
    ],
    [
      "Concise bullets",
      !!bullets.length &&
        bullets.every((r) => r.text.split(/\s+/).length <= 35),
      "Aim for one action and result in each bullet.",
    ],
  ].map(([r, c, a]) => ({
    label: r,
    ok: c,
    tip: a,
  }));
  return {
    bullets: bullets.slice(0, 30),
    issues,
    checks: i,
  };
}
async function compare({ resume, role }) {
  if (
    !resume.trim() ||
    !role.trim() ||
    resume.length > 40000 ||
    role.length > 40000
  )
    throw Error("Use 1 to 40,000 characters in each text.");
  let known = detectSkills(resume),
    requirements = detectSkills(role),
    found = requirements.filter((o) => known.includes(o)),
    gaps = requirements.filter((o) => !known.includes(o)),
    details = Object.fromEntries(
      requirements.map((o) => [
        o,
        {
          group: catalog.groups[o],
          role: excerpt(role, o),
          resume: excerpt(resume, o),
        },
      ]),
    ),
    writing = review(resume),
    tips = [];
  gaps.length &&
    tips.push(
      "If you have used " +
        gaps.slice(0, 2).join(" or ") +
        ", describe a task you completed with it. Leave out skills you haven’t used.",
    );
  requirements.length ||
    tips.push("Check the job posting for concrete tools or responsibilities.");
  for (let o of [2, 4, 0])
    writing.checks[o].ok || tips.push(writing.checks[o].tip);
  found.length &&
    tips.push(
      "Show your strongest example using " +
        found.slice(0, 2).join(" and ") +
        ". Explain what you built and how you checked it.",
    );
  return {
    found,
    gaps,
    details,
    score: requirements.length
      ? percent(found.length / requirements.length)
      : null,
    similarity: wordingSimilarity(resume, role),
    tips,
    semantic: await semanticMatch(resume, role),
    career: careerPlan(known, found, gaps, role),
    writing,
  };
}
async function rewrite(text, role) {
  if (text.split(/\s+/).length < 3 || /[\r\n]/.test(text) || text.length > 450)
    throw Error(
      "Enter one bullet with at least three words, up to 450 characters.",
    );
  let original = text.replace(bulletPrefix, "").trim(),
    issues = review(original).issues,
    cleaned = normalize(original);
  for (let l of issues) cleaned = cleaned.replace(l.source, () => l.fix);
  if (
    ((cleaned = cleaned
      .replace(/^(?:I (?:was |am )?)?responsible for (\w+)\b/i, (l, p) =>
        Object.hasOwn(catalog.past, p.toLowerCase())
          ? catalog.past[p.toLowerCase()]
          : l,
      )
      .replace(/\bin order to\b/gi, "to")
      .replace(/^I (?:have )?(?=\w+ed\b)/i, "")),
    !cleaned)
  )
    return {
      original,
      choices: [],
      notes: issues,
      ranked: false,
    };
  cleaned =
    cleaned[0].toUpperCase() +
    cleaned.slice(1) +
    (/[.!?]$/.test(cleaned) ? "" : ".");
  let candidates = [cleaned],
    match = cleaned.match(/^(\w+) (.+?) (?:using|with) (.{2,75})\.$/);
  match &&
    Object.hasOwn(catalog.base, match[1].toLowerCase()) &&
    detectSkills(match[3]).length &&
    !/\b(to|for|in|on|that)\b/i.test(match[3]) &&
    candidates.push(
      "Used " +
        match[3] +
        " to " +
        catalog.base[match[1].toLowerCase()] +
        " " +
        match[2] +
        ".",
    );
  let synonyms = {
      Built: "Created",
      Developed: "Created",
      Created: "Built",
      Wrote: "Authored",
      Improved: "Enhanced",
      Increased: "Raised",
      Reduced: "Cut",
    },
    firstWord = cleaned.split(" ")[0];
  Object.hasOwn(synonyms, firstWord) &&
    candidates.push(synonyms[firstWord] + cleaned.slice(firstWord.length));
  let facts = (l) =>
      JSON.stringify([l.match(/\d+(?:[.,]\d+)*%?/g), detectSkills(l)]),
    choices = [...new Set(candidates)].filter(
      (l) => l !== original && l.length <= 450 && facts(l) === facts(original),
    ),
    ranked = false;
  if (choices.length)
    try {
      let l = passages(role, true).slice(0, 12),
        p = await embed([original, ...choices, ...l]),
        m = p.slice(1 + choices.length);
      choices = choices
        .map((d, v) => {
          let y = dot(p[0], p[v + 1]);
          return {
            s: d,
            p: y,
            value:
              0.75 * y +
              0.25 *
                (m.length ? Math.max(...m.map((E) => dot(E, p[v + 1]))) : y),
          };
        })
        .filter((d) => d.p >= 0.68)
        .sort((d, v) => v.value - d.value)
        .map((d) => d.s);
      ranked = true;
    } catch {}
  return {
    original,
    choices: choices.map((l) => ({
      text: l,
      why: "Keep the source facts and review the action wording.",
    })),
    notes: issues,
    ranked,
  };
}
async function extractDocument(file, format) {
  let text = "";
  try {
    let i = new Uint8Array(await file.arrayBuffer());
    if (
      (format === "txt" &&
        (text = new TextDecoder("utf-8", {
          fatal: true,
        }).decode(i)),
      format === "docx")
    ) {
      let r = "word/document.xml",
        c = unzipSync(i, {
          filter: (u) => u.name === r && u.originalSize < 15000000,
        })[r];
      if (!c) throw Error();
      let a = new DOMParser().parseFromString(strFromU8(c), "application/xml");
      text = Array.from(a.getElementsByTagNameNS("*", "p"))
        .slice(0, 10000)
        .map((u) =>
          Array.from(u.getElementsByTagNameNS("*", "t"))
            .map((h) => h.textContent)
            .join(""),
        )
        .join("\n");
    }
    if (format === "pdf") {
      let r = await import("pdfjs-dist/legacy/build/pdf.mjs");
      r.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.mjs";
      let c = r.getDocument({
        data: i,
        isEvalSupported: false,
        disableFontFace: true,
        standardFontDataUrl: new URL("./standard_fonts/", document.baseURI)
          .href,
        stopAtErrors: true,
        useSystemFonts: false,
      });
      try {
        let a = await c.promise;
        if (a.numPages > 15)
          throw new RangeError("Use a PDF of 15 pages or fewer.");
        for (let u = 1; u <= a.numPages; u++) {
          let h = await (await a.getPage(u)).getTextContent();
          if (
            ((text +=
              h.items.map((o) => o.str + (o.hasEOL ? "\n" : " ")).join("") +
              "\n"),
            text.length > 40000)
          )
            break;
        }
      } finally {
        await c.destroy();
      }
    }
  } catch (i) {
    throw new Error(
      i?.message === "Use a PDF of 15 pages or fewer."
        ? i.message
        : "Could not read this document. Paste the resume text instead.",
    );
  }
  if (text.length > 40000)
    throw Error("Shorten your resume to 40,000 characters.");
  if (!text.trim() || text.includes("\0"))
    throw Error("No readable text. Paste the resume text instead.");
  return text.trim();
}
async function makePdf(report) {
  let { PDFDocument, StandardFonts, rgb } = await import("pdf-lib"),
    pdf = await PDFDocument.create(),
    regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold),
    ink = rgb(0.07, 0.17, 0.15),
    green = rgb(0.03, 0.45, 0.35),
    page,
    position;
  function newPage() {
    page = pdf.addPage([595, 842]);
    page.drawRectangle({
      x: 0,
      y: 765,
      width: 595,
      height: 77,
      color: rgb(0.04, 0.24, 0.2),
    });
    page.drawText("ResumeIQ", {
      x: 40,
      y: 792,
      size: 25,
      font: bold,
      color: rgb(1, 1, 1),
    });
    page.drawText("Match report", {
      x: 465,
      y: 795,
      size: 14,
      font: bold,
      color: rgb(1, 1, 1),
    });
    page.drawText(
      "Text comparisons are editing aids. They cannot predict hiring decisions.",
      {
        x: 40,
        y: 34,
        size: 10,
        font: regular,
        color: ink,
      },
    );
    position = 727;
  }
  function writeLine(v, y = false) {
    let E = y ? bold : regular,
      w = y ? 16 : 12,
      k = (D) => {
        position < (y ? 100 : 64) && newPage();
        page.drawText(D, {
          x: 40,
          y: position,
          size: w,
          font: E,
          color: y ? green : ink,
        });
        position -= w + 6;
      },
      C = "";
    for (let D of String(v)
      .replace(/[^\x20-\x7e]/g, " ")
      .split(/\s+/)) {
      let F = C ? C + " " + D : D;
      E.widthOfTextAtSize(F, w) > 510 ? (k(C), (C = D)) : (C = F);
    }
    k(C);
    position -= 9;
  }
  let p = (v) => (v == null ? "N/A" : v + "%");
  newPage();
  writeLine("Match overview", true);
  writeLine(
    "Skill coverage  " +
      p(report.score) +
      "      Semantic match  " +
      p(report.semantic.score) +
      "      Wording  " +
      p(report.similarity),
  );
  writeLine("Skills found in both documents", true);
  writeLine(report.found.join(", ") || "None detected");
  writeLine("Skills to check", true);
  writeLine(report.gaps.join(", ") || "None detected");
  writeLine("Suggested edits", true);
  report.tips.forEach((v, y) => writeLine(y + 1 + ". " + v));
  newPage();
  writeLine("Resume quality", true);
  writeLine(
    report.writing.checks.filter((v) => v.ok).length + " / 6 checks passed",
  );
  report.writing.checks.filter((v) => !v.ok).forEach((v) => writeLine(v.tip));
  writeLine("Roles to explore", true);
  report.career.roles.length ||
    writeLine("Too few matching skills to suggest a role.");
  report.career.roles.forEach((v) =>
    writeLine(v.title + "  -  " + v.found.join(", ")),
  );
  let m = report.career.plans[0];
  m &&
    (writeLine("Seven-day plan for " + m.skill, true),
    writeLine(m.title),
    m.steps.forEach((v, y) => writeLine("Day " + (y + 1) + "  -  " + v)));
  let d = document.createElement("a");
  d.href = URL.createObjectURL(
    new Blob([await pdf.save()], {
      type: "application/pdf",
    }),
  );
  d.download = "ResumeIQ-Report.pdf";
  d.click();
  setTimeout(() => URL.revokeObjectURL(d.href), 30000);
}
export { compare, rewrite, extractDocument, makePdf };
