// A static deployment has no identity service. Only the current browser holds saved reports.
import React from "react";
import { HardDrive } from "lucide-react";
import { Dialog } from "../src/ui.jsx";
const Context = React.createContext(null);
export const useAccount = () => React.useContext(Context);
const user = { username: "this browser", guard: "browser" };
export function AccountProvider({ children }) {
  const [message, notify] = React.useState("");
  React.useEffect(() => {
    if (message) {
      const id = setTimeout(() => notify(""), 3400);
      return () => clearTimeout(id);
    }
  }, [message]);
  return (
    <Context.Provider value={{ user, busy: false, notify }}>
      {children}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </Context.Provider>
  );
}
export function AccountButton() {
  const [show, setShow] = React.useState(false);
  return (
    <>
      <button
        className="button secondary compact"
        aria-label="About browser storage"
        onClick={() => setShow(true)}
      >
        <HardDrive size={18} /> Browser
      </button>
      {show && (
        <Dialog title="Browser storage" close={() => setShow(false)}>
          <p>
            Reports are saved only when you choose Save to history. Anyone who
            uses this browser profile can read them. Delete reports in History
            or clear site data to remove them. Clearing site data cannot be
            undone.
          </p>
        </Dialog>
      )}
    </>
  );
}
