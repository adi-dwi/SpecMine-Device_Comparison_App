import { useEffect, useState } from "react";
import { FiAlertCircle, FiCheck, FiLogOut, FiMonitor } from "react-icons/fi";
import { getSessions, logoutOtherSessions } from "../../Api/authApi";

const formatDate = (value) =>
  new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

const SessionsPanel = () => {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSessions()
      .then((data) => { if (!cancelled) setSessions(data.sessions); })
      .catch((loadError) => { if (!cancelled) setError(loadError.message); });
    return () => { cancelled = true; };
  }, []);

  const handleSignOutOthers = async () => {
    setError("");
    setIsSubmitting(true);
    try {
      await logoutOtherSessions();
      setSessions((current) => current.filter((session) => session.isCurrent));
      setSuccess("Signed out everywhere else");
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasOthers = sessions?.some((session) => !session.isCurrent);

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Every browser where you are signed in. Each one is signed out seven days after its login.
      </p>

      {!sessions && !error ? <div className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900/50" /> : null}

      {sessions ? (
        <ul className="space-y-3">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/50"
            >
              <FiMonitor className="shrink-0 text-lg text-slate-400" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {session.isCurrent ? "This browser" : "Another browser"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Signed in {formatDate(session.createdAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
          <FiAlertCircle className="shrink-0 text-base" />
          {error}
        </div>
      ) : null}

      {success ? (
        <div role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
          <FiCheck className="shrink-0 text-base" />
          {success}
        </div>
      ) : null}

      {hasOthers ? (
        <button
          type="button"
          onClick={handleSignOutOthers}
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? "Signing out..." : "Sign out everywhere else"}
          <FiLogOut />
        </button>
      ) : null}
    </div>
  );
};

export default SessionsPanel;
