import { useEffect, useState } from "react";
import { FiCheck, FiKey } from "react-icons/fi";
import { resendCode } from "../../Api/authApi";

// Asks for the code sent to an email address. `onConfirm` receives the code and
// throws when it is refused; `onCancel` goes back to the form before it.
const VerifyCodeForm = ({ verification, onConfirm, onCancel, cancelLabel }) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(verification.resendAfterSeconds);
  const isWaiting = waitSeconds > 0;

  useEffect(() => {
    if (!isWaiting) return undefined;
    const intervalId = window.setInterval(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearInterval(intervalId);
  }, [isWaiting]);

  const run = async (action) => {
    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      await action();
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    run(() => onConfirm({ verificationId: verification.id, code }));
  };

  const handleResend = () => run(async () => {
    const { resendAfterSeconds } = await resendCode({ verificationId: verification.id });
    setCode("");
    setWaitSeconds(resendAfterSeconds);
    setNotice("A new code is on its way.");
  });

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Check your email</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          We sent a six-digit code to <span className="break-all font-semibold text-slate-900 dark:text-slate-100">{verification.email}</span>.
          It works for {verification.codeMinutes} minutes. If you can't find it, look in your spam folder.
        </p>
      </div>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Code</span>
        <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-4 py-3 focus-within:border-sky-400 dark:border-slate-600">
          <FiKey className="shrink-0 text-slate-400" />
          <input
            required
            autoFocus
            type="text"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern="[0-9]{6}"
            title="Six digits"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="auth-input w-full bg-transparent tracking-[0.4em] outline-none"
          />
        </div>
      </label>

      {error ? <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p> : null}
      {notice ? <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{notice}</p> : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isSubmitting ? "Please wait..." : "Verify email"}
        <FiCheck />
      </button>

      <div className="flex flex-wrap justify-between gap-3 text-sm font-semibold">
        <button
          type="button"
          onClick={handleResend}
          disabled={isWaiting || isSubmitting}
          className="text-sky-600 hover:text-sky-500 disabled:cursor-not-allowed disabled:text-slate-400 dark:text-sky-300 dark:disabled:text-slate-500"
        >
          {isWaiting ? `Send a new code in ${waitSeconds}s` : "Send a new code"}
        </button>
        <button type="button" onClick={onCancel} className="text-slate-600 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-300">
          {cancelLabel}
        </button>
      </div>
    </form>
  );
};

export default VerifyCodeForm;
