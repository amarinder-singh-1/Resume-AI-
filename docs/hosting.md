# Running ResumeIQ

| Edition | Analysis | Saved reports |
| --- | --- | --- |
| Desktop and local Docker | Python, scikit-learn and ONNX Runtime on your machine | SQLite, separated by local account |
| Static build from this repository | JavaScript and ONNX Runtime Web in the browser | IndexedDB in the current browser profile, without a login |
| Linked public demo | Browser analysis on an independently deployed site | The site manages its own sign-in and online history |

The desktop version is the recommended starting point. Double-click **Start.bat** on Windows. Install Python 3.12 first. After setup, normal analysis uses the files in `models/` and requires no model API key. Keep the Python app bound to localhost. Its account routes expect a loopback host.

A local report saves the submitted text, scores and checklists in an unencrypted database. File uploads are extracted in memory. Saving a report does not retain the uploaded binary. Removing the local database removes accounts and saved reports. Back up the database before moving it.

## Browser-only build

Use Node.js 24 and the commands below from the repository root. This build reuses the React interface, model and skills catalog. Its history adapter is a replacement for the public demo’s account service. It never connects to that service. Other users of the same browser profile can read saved drafts. Clearing site data erases them.

```sh
npm ci
npm run build
npm ci --prefix hosting
npm --prefix hosting run build
python -m http.server 8897 --bind 127.0.0.1 --directory browser-dist
```

Open http://127.0.0.1:8897. Stop the server with Ctrl+C. For static hosting, publish only the generated `browser-dist/` directory and serve WebAssembly as `application/wasm`. Use a separate origin for this app to isolate browser storage. Serve the site over HTTPS. The browser downloads the model and runtime on first use. A browser without WebAssembly can still show dictionary matches.

The prebuilt `web/` folder uses the FastAPI endpoints. It needs the local Python server. The static build has its own parser and writing rules, so output may vary slightly across editions.

## Optional Google linking for desktop

Local accounts work without Google. To enable this option, configure your own web OAuth client with the exact redirect URI `http://127.0.0.1:8765/api/google/callback`. Supply `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as process environment variables before launching. Keep the values out of source control. If the launcher chooses a different port, linking is disabled.

Sign in to a local account first. Open your account, choose **Link Google** and confirm the local password. Only previously linked identities can sign in this way. Resetting the password with a recovery code removes the link. The automated test uses a simulated provider.
