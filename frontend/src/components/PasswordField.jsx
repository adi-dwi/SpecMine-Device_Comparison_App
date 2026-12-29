import { useId, useState } from "react";
import { FiEye, FiEyeOff, FiLock } from "react-icons/fi";

const PasswordField = ({ label, hint, boxClassName = "", ...inputProps }) => {
  const id = useId();
  const [isVisible, setIsVisible] = useState(false);
  const toggleLabel = `${isVisible ? "Hide" : "Show"} ${label.toLowerCase()}`;

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>
      <div className={`flex items-center gap-3 rounded-xl border border-slate-300 px-4 py-3 focus-within:border-sky-400 dark:border-slate-600 ${boxClassName}`}>
        <FiLock className="shrink-0 text-slate-400" />
        <input
          {...inputProps}
          id={id}
          type={isVisible ? "text" : "password"}
          maxLength={128}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="auth-input w-full bg-transparent outline-none"
        />
        <button
          type="button"
          onClick={() => setIsVisible((visible) => !visible)}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="shrink-0 text-slate-400 transition hover:text-sky-600 dark:hover:text-sky-300"
        >
          {isVisible ? <FiEyeOff /> : <FiEye />}
        </button>
      </div>
      {hint ? <p id={`${id}-hint`} className="mt-2 text-xs text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  );
};

export default PasswordField;
