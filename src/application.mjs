import catalog from "./catalog.json" with { type: "json" };
const escapeTerm = (a) =>
    a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ +/g, "\\s+"),
  patterns = Object.fromEntries(
    Object.keys(catalog.groups).map((a) => [
      a,
      new RegExp(
        "(?<![\\w+#.])(?:" +
          [a, ...(catalog.aliases[a] || [])]
            .sort((s, e) => e.length - s.length)
            .map(escapeTerm)
            .join("|") +
          ")(?![\\w+#])",
        "i",
      ),
    ]),
  ),
  detectSkills = (a) =>
    Object.keys(patterns).filter((s) => patterns[s].test(a));
function skillMentions(text, report) {
  const mentions = [];
  for (let t of [...report.found, ...report.gaps]) {
    if (!patterns[t]) continue;
    const o = new RegExp(patterns[t].source, "gi");
    for (let n of text.matchAll(o))
      mentions.push({
        name: t,
        from: n.index,
        to: n.index + n[0].length,
        found: report.found.includes(t),
      });
  }
  let end = 0;
  return mentions
    .sort((t, o) => t.from - o.from || o.to - t.to)
    .filter((t) => (t.from < end ? false : ((end = t.to), true)));
}
function rankEvidence(report) {
  const bullets = report.writing.bullets
    .map((e) => e.text)
    .filter((e) => e.split(/\s+/).length >= 4 && !/@|https?:\/\//i.test(e));
  return [...new Set(bullets)]
    .map((e) => {
      const r = report.semantic.pairs.filter(
          (n) => n.evidence.replace(/^[-*• ]+/, "").trim() === e.trim(),
        ),
        t = Math.max(0, ...r.map((n) => n.score)),
        o = report.found.filter((n) => patterns[n]?.test(e));
      return {
        text: e,
        matches: o,
        similarity: t,
        rank: t + 12 * o.length + (/\d/.test(e) ? 6 : 0),
      };
    })
    .sort((e, r) => r.rank - e.rank);
}
function coverLetter({ name, role, company, interest, selected }) {
  const opening =
      "I am applying for " +
      (role.trim()
        ? "the " + role.trim() + " position"
        : "the advertised position") +
      (company.trim() ? " at " + company.trim() : "") +
      ".",
    examples = selected.map((d) => d.text.trim()).filter(Boolean),
    skills = [...new Set(selected.flatMap((d) => d.matches))].slice(0, 3),
    joinList = (d) =>
      d.length < 2
        ? d.join("")
        : d.slice(0, -1).join(", ") + " and " + d.at(-1),
    fit = skills.length
      ? "My experience with " +
        joinList(skills) +
        " is especially relevant to this role."
      : "I would welcome the opportunity to discuss the work described in my resume.",
    evidence = examples.length
      ? `Here are examples from my work.

` + examples.map((d) => "• " + d).join("\n")
      : "";
  return [
    "Dear Hiring Team,",
    [opening, interest.trim()].filter(Boolean).join(" "),
    fit,
    evidence,
    "Thank you for considering my application. I would be glad to discuss how I could contribute to your team.",
    `Kind regards,
` + (name.trim() || "[Your name]"),
  ]
    .filter(Boolean)
    .join("\n\n");
}
const technicalPrompts = {
  SQL: [
    "How would you check that a join did not double-count records?",
    "Name the expected row grain, check unique keys and compare totals before and after joining.",
  ],
  Python: [
    "How would you diagnose a slow step in a Python project?",
    "Explain a measurement, a bottleneck and how you would verify equivalent results.",
  ],
  React: [
    "Which state did you keep in a component and which did you share?",
    "Trace one event from the user action to the re-render and explain one trade-off.",
  ],
  "Machine Learning": [
    "How did you prevent information from leaking into your validation set?",
    "Explain when you split the data, how you fitted transformations and your choice of baseline.",
  ],
  Pandas: [
    "What checks did you use before aggregating records in Pandas?",
    "Show a missing value, a duplicate and one rule for deciding what to keep.",
  ],
  Docker: [
    "What would go into your Docker image and what should stay outside it?",
    "Discuss dependency versions, runtime configuration and a repeatable startup test.",
  ],
  Java: [
    "How did you choose between a list, a set and a map?",
    "Explain ordering, uniqueness and the cost of the main operation.",
  ],
  Excel: [
    "How would you verify a pivot table after a data refresh?",
    "Describe the source range, a manual check and a new row that should change the total.",
  ],
};
function interviewQuestions(report) {
  const project = rankEvidence(report)[0],
    primarySkill = project?.matches[0] || report.found[0],
    technicalSkill =
      report.found.find((i) => technicalPrompts[i] && i !== primarySkill) ||
      primarySkill,
    gap = report.gaps[0],
    weakest = [...report.semantic.pairs].sort((i, l) => i.score - l.score)[0],
    questions = [
      [
        "Introduction",
        primarySkill
          ? "Which project best demonstrates your experience with " +
            primarySkill +
            "?"
          : "Which part of your background matters most for this role?",
        "Give a short overview of the problem, your contribution and the result.",
      ],
    ];
  project &&
    questions.push([
      "Project",
      /\d/.test(project.text)
        ? "How did you verify the numbers in this example?"
        : "What part of this work did you own, and what would you improve?",
      "Describe your method, how someone else could check it and a limitation.",
      project.text,
    ]);
  technicalSkill &&
    questions.push([
      "Technical · " + technicalSkill,
      ...(technicalPrompts[technicalSkill] || [
        "When would you use " +
          technicalSkill +
          " and when would another approach be better?",
        "Compare two options using a concrete constraint and a test you could run.",
      ]),
    ]);
  weakest &&
    questions.push([
      "Job requirement",
      "What evidence could you offer for this part of the job?",
      "Use a specific task. If you lack direct experience, identify a transferable skill and an honest next step.",
      weakest.job,
    ]);
  gap &&
    questions.push([
      "Skill gap · " + gap,
      "This role mentions " +
        gap +
        ". How would you demonstrate your current level?",
      "State what you have used so far. Explain one practical exercise and how you would test it.",
      report.career.plans.find((i) => i.skill === gap)?.goal,
    ]);
  questions.push([
    "Teamwork",
    "Describe a time you changed your approach after feedback.",
    "Cover the situation, your task, the action you took and what happened afterward.",
  ]);
  return questions.map(([i, l, p, u]) => ({
    label: i,
    prompt: l,
    hint: p,
    source: u,
  }));
}
export {
  patterns,
  detectSkills,
  skillMentions,
  rankEvidence,
  coverLetter,
  interviewQuestions,
};
