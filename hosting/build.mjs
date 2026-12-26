import { build } from "esbuild";
import {
  mkdirSync,
  cpSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { resolve } from "node:path";
const outdir = "../browser-dist";
mkdirSync(outdir, { recursive: true });
cpSync("node_modules/pdfjs-dist/standard_fonts", outdir + "/standard_fonts", {
  recursive: true,
});
const copy = (from, to) => copyFileSync(from, outdir + "/" + to);
for (const name of [
  "style.css",
  "manrope.woff2",
  "Manrope-LICENSE.txt",
  "mark.svg",
])
  copy("../web/" + name, name);
const html = readFileSync("../web/index.html", "utf8").replace(
  'defer src="app.js"',
  'type="module" src="app.js"',
);
writeFileSync(outdir + "/index.html", html);
copy("../models/model.onnx", "minilm.onnx");
copy("../models/tokenizer.json", "tokenizer.json");
copy("../models/LICENSE.txt", "MiniLM-LICENSE.txt");
copy("../models/README.md", "MiniLM-README.md");
for (const ext of ["wasm", "mjs"]) {
  const name = "ort-wasm-simd-threaded." + ext;
  copy("node_modules/onnxruntime-web/dist/" + name, name);
}
copy(
  "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  "pdf.worker.min.mjs",
);
const legal = [readFileSync("../web/NOTICES.txt", "utf8")];
for (const pkg of Object.keys(
  JSON.parse(readFileSync("package.json", "utf8")).dependencies,
)) {
  const folder = "node_modules/" + pkg;
  const file = readdirSync(folder).find((f) => /^license(\.|$)/i.test(f));
  if (file) legal.push(pkg + "\n" + readFileSync(folder + "/" + file, "utf8"));
}
legal.push(readFileSync("ORT-LICENSE.txt", "utf8"));
writeFileSync(outdir + "/NOTICES.txt", legal.join("\n\n"));
await build({
  entryPoints: { app: "../src/main.jsx" },
  bundle: true,
  outdir,
  format: "esm",
  splitting: true,
  minify: true,
  legalComments: "linked",
  target: "es2022",
  plugins: [
    {
      name: "static-edition",
      setup(builder) {
        builder.onResolve(
          { filter: /^\.\/(api\.js|Accounts\.jsx)$/ },
          (args) => ({
            path: resolve(
              args.path === "./api.js" ? "api.mjs" : "BrowserAccount.jsx",
            ),
          }),
        );
      },
    },
  ],
});
