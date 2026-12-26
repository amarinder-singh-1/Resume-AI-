# Publish the project from Windows

Use a fresh clone so that your next commit keeps the repository’s existing history. Make sure that Git is installed, and sign in to GitHub when Git prompts you.

1. Extract the ZIP. Open the folder containing `README.md`, `Start.bat`, `src` and `web`.
2. Right-click in that folder and select **Open in Terminal**. Use PowerShell.
3. Run these commands to create a **new sibling directory** and copy the project into it. The commands stop if that destination already exists. They include dotfiles and nested folders. Use a freshly extracted project so no personal files are included.

```powershell
$dest = Join-Path (Split-Path $PWD.Path -Parent) "Resume-AI-upload"
if (Test-Path $dest) { throw "Choose a new, unused destination folder." }
git clone https://github.com/amarinder-singh-1/Resume-AI-.git $dest
if ($LASTEXITCODE -ne 0) { throw "Clone did not complete." }
Get-ChildItem -Force | Where-Object { $_.Name -ne ".git" } | Copy-Item -Destination $dest -Recurse -Force -ErrorAction Stop
Set-Location $dest
py -3.12 verify_project.py
git add --all
git status --short
```

4. Check the verification result and staged list. Confirm that `.github/workflows/test.yml`, `models/model.onnx` and `web/index.html` are present. The README belongs at the root, alongside the folders. Keep your database, local environment, original ZIP, keys and personal resumes private.
5. From that same PowerShell window, commit and push.

```powershell
git commit -m "Complete ResumeIQ v5 with frontend, local model, examples and tests"
git push origin main
```

Open the repository and look for the eight folders. Check the **Actions** tab for the test run. If Git reports that another commit has arrived, fetch and review those changes before you try again. Avoid a force push.

## GitHub Desktop

Alternatively, clone the existing repository with GitHub Desktop. In File Explorer, enable **View → Show → Hidden items**. Copy the entire contents of the extracted project into the clone, including `.github`. Leave the clone’s `.git` folder in place. Review the changed files, choose **Commit to main**, then **Push origin**.
