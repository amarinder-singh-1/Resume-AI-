import React from "react";
import {
  ArrowRight,
  Check,
  EyeOff,
  Eye,
  KeyRound,
  LogOut,
  Monitor,
  Trash2,
  UserRoundPlus,
  UserRound,
} from "lucide-react";
import { accountRequest } from "./api.js";
import { Dialog } from "./ui.jsx";

const AccountContext = React.createContext(),
  useAccount = () => React.useContext(AccountContext);
function AccountProvider({ children }) {
  const [user, setUser] = React.useState(null),
    [busy, setBusy] = React.useState(true),
    [dialog, setDialog] = React.useState(null),
    [generation, setGeneration] = React.useState(0),
    [message, notify] = React.useState(""),
    activeUser = React.useRef(null),
    requestId = React.useRef(0),
    channel = React.useRef(null);
  function open(p = "login", h = null) {
    setDialog({
      mode: p,
      after: h,
    });
  }
  function syncSession(p, h = false) {
    requestId.current++;
    activeUser.current = p;
    setBusy(false);
    setUser(p);
    setDialog(null);
    h && setGeneration((g) => g + 1);
  }
  function finish(p, h) {
    syncSession(p, !p);
    channel.current?.postMessage("changed");
    p || (window.location.hash = "home");
    h && p && h();
  }
  React.useEffect(() => {
    let p = false;
    async function h() {
      const C = ++requestId.current;
      try {
        const S = await accountRequest("session");
        if (p || C !== requestId.current) return;
        const b = activeUser.current;
        b?.guard !== S?.guard &&
          (syncSession(S, !!b),
          b &&
            notify(
              "Your session changed in another window or expired. The previous view was cleared.",
            ));
      } catch {
        !p &&
          activeUser.current &&
          notify("Could not refresh this session. Check the local server.");
      } finally {
        p || setBusy(false);
      }
    }
    const g = new URLSearchParams(window.location.search).get("google");
    g &&
      (notify(
        {
          "in-use": "That Google account is already linked.",
          "no-link":
            "Sign in with your password and link Google in your account first.",
          connected: "Google account linked.",
        }[g] || "Google sign-in was cancelled. Try again from your account.",
      ),
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.hash,
      ));
    h();
    "BroadcastChannel" in window &&
      ((channel.current = new BroadcastChannel("resumeiq-accounts")),
      (channel.current.onmessage = h));
    window.addEventListener("focus", h);
    window.addEventListener("pageshow", h);
    window.addEventListener("resumeiq-session-check", h);
    return () => {
      p = true;
      channel.current?.close();
      window.removeEventListener("focus", h);
      window.removeEventListener("pageshow", h);
      window.removeEventListener("resumeiq-session-check", h);
    };
  }, []);
  React.useEffect(() => {
    if (!user) return;
    const p = setTimeout(
      () => window.dispatchEvent(new Event("resumeiq-session-check")),
      Math.max(1000, user.expires_at * 1000 - Date.now() + 400),
    );
    return () => clearTimeout(p);
  }, [user]);
  React.useEffect(() => {
    if (!message) return;
    const p = setTimeout(() => notify(""), 3700);
    return () => clearTimeout(p);
  }, [message]);
  return (
    <AccountContext.Provider
      value={{
        user,
        busy,
        open,
        notify,
      }}
    >
      <React.Fragment key={generation}>{children}</React.Fragment>
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
      {dialog && (
        <AccountDialog
          key={dialog.mode}
          {...dialog}
          close={() => setDialog(null)}
          finish={finish}
        />
      )}
    </AccountContext.Provider>
  );
}
function PasswordField({ id, label, newPass = false }) {
  const [visible, setVisible] = React.useState(false);
  return (
    <React.Fragment>
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      <div className="password-box">
        <input
          id={id}
          name={id}
          className="entry"
          autoComplete={newPass ? "new-password" : "current-password"}
          type={visible ? "text" : "password"}
          required={true}
          minLength={newPass ? 12 : 1}
          maxLength={128}
        />
        <button
          type="button"
          className="icon-button"
          onClick={() => setVisible(!visible)}
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {newPass && (
        <p className="caption mt-2">
          Use 12 to 128 characters. You can create a recovery code in your
          account.
        </p>
      )}
    </React.Fragment>
  );
}
const accountTitles = {
  recovery: "Create recovery code",
  reset: "Reset password",
  link: "Link Google",
  unlink: "Unlink Google",
  login: "Sign in",
  register: "Create account",
  profile: "Your account",
  password: "Change password",
  delete: "Delete account",
};
function AccountDialog({ mode, after, close, finish }) {
  const { user, open, notify } = useAccount(),
    [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState(""),
    [username, setUsername] = React.useState(""),
    [code, setCode] = React.useState(""),
    [google, setGoogle] = React.useState({});
  React.useEffect(() => {
    let active = true;
    accountRequest("google/status", user)
      .then((status) => {
        if (active) setGoogle(status);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);
  const reset = mode === "reset",
    suggestion = username
      .trim()
      .replace(/[^a-zA-Z0-9_.-]+/g, "_")
      .replace(/^[._-]+/, "")
      .slice(0, 30),
    invalid =
      username.length > 0 &&
      !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,29}$/.test(username),
    register = mode === "register",
    access = register || mode === "login",
    profile = mode === "profile",
    deleting = mode === "delete";
  if (code)
    return (
      <Dialog title="Save your recovery code" close={close}>
        <p>
          Store this one-time code in a safe place. It replaces any previous
          code and cannot be displayed again.
        </p>
        <code className="recovery-code">{code}</code>
        <button className="button primary w-full compact" onClick={close}>
          Done
        </button>
      </Dialog>
    );
  async function googleLogin() {
    setBusy(true);
    setError("");
    try {
      const { url } = await accountRequest("google/login", null, "POST");
      window.location.assign(url);
    } catch (w) {
      setError(w.message);
      setBusy(false);
    }
  }
  async function submit(w) {
    if ((w.preventDefault(), busy)) return;
    const F = Object.fromEntries(new FormData(w.currentTarget));
    setBusy(true);
    setError("");
    try {
      const z = ["link", "unlink"].includes(mode)
          ? "google/" + mode
          : deleting
            ? "account"
            : profile
              ? "logout"
              : mode,
        R = await accountRequest(
          z,
          user,
          deleting ? "DELETE" : "POST",
          profile ? undefined : F,
        );
      if (mode === "recovery") {
        setCode(R.code);
        return;
      }
      if (mode === "link") {
        window.location.assign(R.url);
        return;
      }
      if (mode === "unlink") {
        close();
        notify("Google account unlinked.");
        return;
      }
      if (reset) {
        open("login", after);
        notify("Password reset. Sign in with your new password.");
        return;
      }
      finish(deleting || profile ? null : R, after);
      mode === "password" &&
        notify("Password changed. Other sessions have been signed out.");
      profile && notify("Signed out. Your draft has been cleared.");
      deleting &&
        notify("Your local account and saved reports have been deleted.");
    } catch (z) {
      setError(z.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={accountTitles[mode]}
      close={() => {
        busy || close();
      }}
    >
      <form onSubmit={submit} className="access">
        {(access || reset) && (
          <React.Fragment>
            <div className="local-info">
              <Monitor size={20} />
              <span>
                {reset
                  ? "Use the one-time code you previously created in your account. This ends all sessions and disconnects Google."
                  : after
                    ? register
                      ? "Create a local account to save this report. No email is needed."
                      : "Sign in to save this report. Your draft will stay open."
                    : register
                      ? "Your account and reports are stored on this computer. No email is needed."
                      : "Open the reports you saved on this computer."}
              </span>
            </div>
            <label className="form-label" htmlFor="username">
              Username
            </label>
            <input
              className="entry"
              id="username"
              value={username}
              onChange={(w) => setUsername(w.target.value)}
              aria-invalid={invalid}
              name="username"
              autoComplete="username"
              maxLength={30}
              minLength={3}
              required={true}
              placeholder="Your username"
              autoCapitalize="none"
              spellCheck="false"
            />
            {invalid && (
              <p role="status" className="inline-warn">
                Start with a letter or number. Use 3–30 characters, without
                spaces.{" "}
                {suggestion !== username && suggestion.length >= 3 && (
                  <button type="button" onClick={() => setUsername(suggestion)}>
                    {"Use "}
                    {suggestion}
                  </button>
                )}
              </p>
            )}
            {register && !invalid && (
              <p className="caption mt-2">
                3–30 letters, numbers, dots, dashes or underscores.
              </p>
            )}
          </React.Fragment>
        )}
        {profile && (
          <React.Fragment>
            <div className="profile-title">
              <div className="person">{user?.username[0].toUpperCase()}</div>
              <div>
                <h3>{user?.username}</h3>
                <p className="caption">Local account on this computer</p>
              </div>
            </div>
            <div className="account-options">
              <button type="button" onClick={() => open("recovery")}>
                <KeyRound size={17} />
                Create recovery code
              </button>
              {google.enabled && (
                <button
                  type="button"
                  onClick={() => open(google.linked ? "unlink" : "link")}
                >
                  {google.linked ? "Unlink Google" : "Link Google"}
                </button>
              )}
              <button type="button" onClick={() => open("password")}>
                <KeyRound size={17} />
                {" Change password"}
              </button>
              <button
                type="button"
                className="danger-text"
                onClick={() => open("delete")}
              >
                <Trash2 size={17} />
                {" Delete account"}
              </button>
            </div>
            <p className="caption">
              Signing out clears unsaved work in this browser. Save your report
              and any drafts first.
            </p>
          </React.Fragment>
        )}
        {deleting && (
          <p className="danger-note">
            {"Permanently delete "}
            {user?.username}
            {
              " and all their reports from this database. Downloaded files will remain on your computer. Enter your password to confirm."
            }
          </p>
        )}
        {mode === "link" && (
          <p className="caption">
            Enter your password and select your Google account. This opens
            Google in this tab. Save unsaved work first.
          </p>
        )}
        {mode === "recovery" && (
          <p className="caption">
            Confirm your password to replace your previous one-time recovery
            code.
          </p>
        )}
        {reset && (
          <React.Fragment>
            <label className="form-label" htmlFor="recovery_code">
              Recovery code
            </label>
            <input
              className="entry"
              name="recovery_code"
              id="recovery_code"
              required={true}
              autoComplete="off"
              maxLength={120}
            />
          </React.Fragment>
        )}
        {!profile && !reset && (
          <PasswordField
            id="password"
            label={access ? "Password" : "Current password"}
            newPass={register}
          />
        )}
        {(mode === "password" || reset) && (
          <PasswordField
            id="new_password"
            label="New password"
            newPass={true}
          />
        )}
        {mode === "login" && (
          <button
            type="button"
            className="mini-action mt-3"
            onClick={() => open("reset", after)}
          >
            Forgot password?
          </button>
        )}
        {error && (
          <p className="error mt-4" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          className={
            "button compact w-full mt-6 " + (deleting ? "danger" : "primary")
          }
          disabled={busy || invalid}
        >
          {busy ? (
            <span className="spinner" />
          ) : profile ? (
            <LogOut size={17} />
          ) : deleting ? (
            <Trash2 size={17} />
          ) : register ? (
            <UserRoundPlus size={18} />
          ) : mode === "password" ? (
            <Check size={18} />
          ) : (
            <ArrowRight size={17} />
          )}
          {profile ? "Sign out" : accountTitles[mode]}
        </button>
        {mode === "login" && google.enabled && (
          <React.Fragment>
            <button
              type="button"
              className="button secondary compact w-full social"
              disabled={busy}
              onClick={googleLogin}
            >
              Sign in with Google
            </button>
            <p className="caption mt-2">
              For previously linked accounts. Save your work before leaving this
              page.
            </p>
          </React.Fragment>
        )}
        {access ? (
          <p className="switch-account">
            {register ? "Already registered?" : "New to ResumeIQ?"}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => open(register ? "login" : "register", after)}
            >
              {register ? "Sign in" : "Create account"}
            </button>
          </p>
        ) : (
          !profile && (
            <button
              type="button"
              className="mt-3 button quiet compact w-full"
              disabled={busy}
              onClick={() => open(reset ? "login" : "profile", after)}
            >
              Cancel
            </button>
          )
        )}
      </form>
    </Dialog>
  );
}
function AccountButton() {
  const { user, busy, open } = useAccount();
  return (
    <button
      className={"account-link " + (user ? "signed" : "")}
      disabled={busy}
      aria-label={user ? "Account for " + user.username : "Sign in"}
      onClick={() => open(user ? "profile" : "login")}
    >
      {user ? (
        <React.Fragment>
          <span className="avatar">{user.username[0].toUpperCase()}</span>
          <span className="user-name">{user.username}</span>
        </React.Fragment>
      ) : (
        <React.Fragment>
          <UserRound size={16} />
          <span>Sign in</span>
        </React.Fragment>
      )}
    </button>
  );
}
export { useAccount, AccountProvider, AccountButton };
