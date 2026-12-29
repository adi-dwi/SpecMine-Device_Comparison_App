import { useEffect, useState } from "react";
import { FiUser, FiMail, FiLock, FiMonitor, FiCheck, FiAlertCircle } from "react-icons/fi";
import { Navigate, useLocation } from "react-router-dom";
import PasswordField from "../../components/PasswordField";
import { requestEmailCode } from "../../Api/authApi";
import { useAuth } from "../../context/useAuth";
import SessionsPanel from "./SessionsPanel";
import VerifyCodeForm from "./VerifyCodeForm";

const passwordBoxClass = "bg-slate-50/50 focus-within:bg-white dark:bg-slate-900/50 dark:focus-within:bg-slate-900";

const ProfilePage = () => {
  const location = useLocation();
  const { user, isAuthenticated, isLoading, updateProfile, changePassword, confirmEmail } = useAuth();

  const [activeTab, setActiveTab] = useState("profile");
  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    currentPassword: "",
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verification, setVerification] = useState(null);
  // Changing the password signs the person out, which sends them to the login page.
  const [loginNotice, setLoginNotice] = useState("");

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || "",
        email: user.email || "",
        currentPassword: "",
      });
    }
  }, [user]);

  if (!isLoading && !isAuthenticated) {
    return <Navigate to="/login" state={loginNotice ? { notice: loginNotice } : { from: location }} replace />;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-3 border-sky-500 border-t-transparent" />
      </div>
    );
  }

  const isEmailChanged = profileForm.email.trim().toLowerCase() !== user.email;

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileForm((current) => ({ ...current, [name]: value }));
    setProfileError("");
    setProfileSuccess("");
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordForm((current) => ({ ...current, [name]: value }));
    setPasswordError("");
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setIsSubmitting(true);

    try {
      const { currentPassword, ...details } = profileForm;
      const data = await updateProfile(isEmailChanged ? { ...details, currentPassword } : details);
      if (data.verification) setVerification(data.verification);
      else setProfileSuccess("Profile updated successfully");
    } catch (error) {
      setProfileError(error.message || "Failed to update profile");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyEmail = async () => {
    setProfileError("");
    setProfileSuccess("");
    setIsSubmitting(true);
    try {
      setVerification((await requestEmailCode()).verification);
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmEmail = async (payload) => {
    await confirmEmail(payload);
    setVerification(null);
    setProfileSuccess("Email address verified");
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordError("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long");
      return;
    }

    setIsSubmitting(true);
    setLoginNotice("Password changed. Sign in again with your new password.");

    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
    } catch (error) {
      setLoginNotice("");
      setPasswordError(error.message || "Failed to change password");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Profile Settings</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Manage your account information and security settings.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60 shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700">
          <nav className="flex -mb-px gap-1 px-2 pt-3 sm:gap-2 sm:px-4" aria-label="Profile tabs">
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-3 font-semibold text-sm transition sm:px-5 ${
                activeTab === "profile"
                  ? "bg-sky-500/10 text-sky-600 dark:bg-sky-400/10 dark:text-sky-300 shadow-sm"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-700/50"
              }`}
            >
              <FiUser className="text-base" />
              Profile
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("password")}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-3 font-semibold text-sm transition sm:px-5 ${
                activeTab === "password"
                  ? "bg-sky-500/10 text-sky-600 dark:bg-sky-400/10 dark:text-sky-300 shadow-sm"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-700/50"
              }`}
            >
              <FiLock className="text-base" />
              Password
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("sessions")}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-3 font-semibold text-sm transition sm:px-5 ${
                activeTab === "sessions"
                  ? "bg-sky-500/10 text-sky-600 dark:bg-sky-400/10 dark:text-sky-300 shadow-sm"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-700/50"
              }`}
            >
              <FiMonitor className="text-base" />
              Sessions
            </button>
          </nav>
        </div>

        <div className="p-6 md:p-8">
          {activeTab === "profile" && verification && (
            <VerifyCodeForm
              verification={verification}
              onConfirm={handleConfirmEmail}
              onCancel={() => setVerification(null)}
              cancelLabel="Back to profile"
            />
          )}

          {activeTab === "profile" && !verification && (
            <form onSubmit={handleProfileSubmit} className="space-y-6">
              <div>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Name</span>
                  <div className="flex items-center gap-3 rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 focus-within:border-sky-400 focus-within:bg-white dark:border-slate-600 dark:bg-slate-900/50 dark:focus-within:bg-slate-900">
                    <FiUser className="text-slate-400 text-lg" />
                    <input
                      required
                      maxLength={80}
                      type="text"
                      name="name"
                      autoComplete="name"
                      value={profileForm.name}
                      onChange={handleProfileChange}
                      placeholder="Your name"
                      className="w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
                    />
                  </div>
                </label>
              </div>

              <div>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Email</span>
                  <div className="flex items-center gap-3 rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 focus-within:border-sky-400 focus-within:bg-white dark:border-slate-600 dark:bg-slate-900/50 dark:focus-within:bg-slate-900">
                    <FiMail className="text-slate-400 text-lg" />
                    <input
                      required
                      maxLength={254}
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={profileForm.email}
                      onChange={handleProfileChange}
                      placeholder="you@example.com"
                      className="w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
                    />
                  </div>
                </label>
              </div>

              {!isEmailChanged && !user.emailVerified && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sky-50 px-4 py-3 text-sm text-slate-700 dark:bg-sky-500/10 dark:text-slate-200">
                  This email address isn't verified yet.
                  <button
                    type="button"
                    onClick={handleVerifyEmail}
                    disabled={isSubmitting}
                    className="font-semibold text-sky-600 hover:text-sky-500 disabled:opacity-70 dark:text-sky-300"
                  >
                    Send me a code
                  </button>
                </div>
              )}

              {isEmailChanged && (
                <PasswordField
                  required
                  label="Current Password"
                  name="currentPassword"
                  value={profileForm.currentPassword}
                  onChange={handleProfileChange}
                  hint="Needed to change your email address. We'll send a code to the new one."
                  autoComplete="current-password"
                  placeholder="Enter current password"
                  boxClassName={passwordBoxClass}
                />
              )}

              {profileError && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                  <FiAlertCircle className="shrink-0 text-base" />
                  {profileError}
                </div>
              )}

              {profileSuccess && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <FiCheck className="shrink-0 text-base" />
                  {profileSuccess}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? "Saving..." : "Save Changes"}
                <FiCheck />
              </button>
            </form>
          )}

          {activeTab === "password" && (
            <form onSubmit={handlePasswordSubmit} className="space-y-6">
              <PasswordField
                required
                label="Current Password"
                name="currentPassword"
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
                autoComplete="current-password"
                placeholder="Enter current password"
                boxClassName={passwordBoxClass}
              />

              <PasswordField
                required
                label="New Password"
                name="newPassword"
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                minLength={8}
                hint="Avoid common passwords and your own name or email."
                autoComplete="new-password"
                placeholder="At least 8 characters"
                boxClassName={passwordBoxClass}
              />

              <PasswordField
                required
                label="Confirm New Password"
                name="confirmPassword"
                value={passwordForm.confirmPassword}
                onChange={handlePasswordChange}
                autoComplete="new-password"
                placeholder="Confirm new password"
                boxClassName={passwordBoxClass}
              />

              {passwordError && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                  <FiAlertCircle className="shrink-0 text-base" />
                  {passwordError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? "Changing..." : "Change Password"}
                <FiCheck />
              </button>
            </form>
          )}

          {activeTab === "sessions" && <SessionsPanel />}
        </div>
      </div>
    </section>
  );
};

export default ProfilePage;
