const fs = require("node:fs");
fs.mkdirSync("web", { recursive: true });
const font = "node_modules/@fontsource-variable/manrope/";
for (const [source, output] of [
  ["src/index.html", "index.html"],
  ["src/mark.svg", "mark.svg"],
  [font + "files/manrope-latin-wght-normal.woff2", "manrope.woff2"],
  [font + "LICENSE", "Manrope-LICENSE.txt"],
])
  fs.copyFileSync(source, "web/" + output);
const notices = [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "chart.js",
  "@kurkle/color",
  "tailwindcss",
].map((name) => {
  const folder = "node_modules/" + name;
  const license = fs
    .readdirSync(folder)
    .find((path) => /^license(\..+)?$/i.test(path));
  return name + "\n" + fs.readFileSync(folder + "/" + license, "utf8").trim();
});
fs.writeFileSync("web/NOTICES.txt", notices.join("\n\n") + "\n");
