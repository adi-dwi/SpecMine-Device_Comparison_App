import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FiLogOut, FiMenu, FiMoon, FiSun, FiUser, FiX } from "react-icons/fi";
import { useTheme } from "../../context/useTheme";
import { useAuth } from "../../context/useAuth";
import logo from "../../assets/logo.png";

const AUTH_TOAST_STORAGE_KEY = "auth_toast";

const linkClass=({isActive}) =>
  isActive
    ? "text-sky-600 dark:text-sky-400 font-semibold"
    : "text-slate-700 hover:text-sky-600 dark:text-slate-300 dark:hover:text-sky-300";

const menuLinkClass = ({ isActive }) =>
  `block rounded-lg px-3 py-3 ${
    isActive
      ? "bg-sky-50 text-sky-700 dark:bg-slate-800 dark:text-sky-300"
      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
  }`;

const Navbar = () => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, logout, user } = useAuth();

  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  useEffect(() => {
    if (!logoutError) return undefined;
    const timeoutId = window.setTimeout(() => setLogoutError(""), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [logoutError]);

  // Signed-in users have more links, so theirs need a wider screen to fit.
  const inlineLinks = isAuthenticated ? "hidden xl:contents" : "hidden md:contents";
  const menuOnly = isAuthenticated ? "xl:hidden" : "md:hidden";

  const handleLogout = async () => {
    setMenuOpen(false);
    setLogoutError("");
    try {
      await logout();
    } catch {
      setLogoutError("Couldn't log you out. Check your connection and try again.");
      return;
    }

    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(
        AUTH_TOAST_STORAGE_KEY,
        JSON.stringify({
          type: "logout",
          message: `Logged out${user?.name ? `, ${user.name}` : ""}.`,
          expiresAt: Date.now() + 2500,
        }),
      );
    }

    navigate("/");
  };

  return (
    <nav className="fixed inset-x-0 top-0 z-[70] border-b border-slate-200/70 bg-white/75 backdrop-blur-xl supports-[backdrop-filter]:bg-white/65 dark:border-slate-700/70 dark:bg-slate-900/75 dark:supports-[backdrop-filter]:bg-slate-900/65">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Left side: Logo + Brand */}
        <Link to="/" className="flex items-center gap-2 sm:gap-3">
          <img className="size-9 sm:size-11" src={logo} alt="" />
          <span className="text-2xl font-bold text-sky-600 dark:text-sky-400">
            SpecMine
          </span>
        </Link>

        {/* Right side: Nav links */}
        <div className="flex items-center gap-2 font-semibold sm:gap-6">
          <div className={inlineLinks}>
            <NavLink to="/" end className={linkClass}>Home</NavLink>
            <NavLink to="/devices" end className={linkClass}>Devices</NavLink>
            <NavLink to="/finder" end className={linkClass}>Finder</NavLink>
            <NavLink to="/compare" end className={linkClass}>Compare</NavLink>
            <NavLink to="/guides" className={linkClass}>Guides</NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/dashboard" end className={linkClass}>Dashboard</NavLink>
                <NavLink to="/library" end className={linkClass}>Library</NavLink>
                <span className="hidden max-w-40 truncate text-sm text-slate-600 dark:text-slate-300 2xl:inline">
                  {user?.name}
                </span>
                <NavLink
                  to="/profile"
                  end
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-600 dark:text-slate-200 dark:hover:text-sky-300"
                >
                  Profile
                  <FiUser className="text-sm" />
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-600 dark:text-slate-200 dark:hover:text-sky-300"
                >
                  Logout
                  <FiLogOut className="text-sm" />
                </button>
              </>
            ) : null}
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="group relative inline-flex h-9 w-[78px] items-center rounded-full border border-slate-400 bg-gradient-to-r from-amber-200 to-sky-200 p-1 shadow-md ring-1 ring-slate-300/70 transition hover:shadow-lg dark:border-slate-600 dark:from-slate-800 dark:to-slate-700 dark:ring-slate-700/70"
          >
            <span className="absolute left-2 text-amber-600 transition-opacity group-hover:opacity-100 dark:text-amber-400">
              <FiSun className="text-sm" />
            </span>
            <span className="absolute right-2 text-slate-600 transition-opacity group-hover:opacity-100 dark:text-sky-300">
              <FiMoon className="text-sm" />
            </span>
            <span
              className={`relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-800 shadow-[0_2px_8px_rgba(15,23,42,0.25)] transition-transform duration-300 dark:bg-slate-900 dark:text-slate-100 ${
                theme === "dark" ? "translate-x-9" : "translate-x-0"
              }`}
            >
              {theme === "dark" ? <FiMoon className="text-xs" /> : <FiSun className="text-xs" />}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-lg text-slate-700 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-600 dark:text-slate-200 dark:hover:text-sky-300 ${menuOnly}`}
          >
            {menuOpen ? <FiX /> : <FiMenu />}
          </button>
        </div>
      </div>

      {logoutError ? (
        <p role="alert" className="border-t border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm text-rose-600 dark:border-rose-500/20 dark:bg-slate-900 dark:text-rose-300">
          {logoutError}
        </p>
      ) : null}

      {menuOpen && (
        <div
          id="mobile-menu"
          className={`max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-3 font-semibold dark:border-slate-700 dark:bg-slate-900 ${menuOnly}`}
        >
          <NavLink to="/" end onClick={() => setMenuOpen(false)} className={menuLinkClass}>Home</NavLink>
          <NavLink to="/devices" onClick={() => setMenuOpen(false)} className={menuLinkClass}>Devices</NavLink>
          <NavLink to="/finder" onClick={() => setMenuOpen(false)} className={menuLinkClass}>Finder</NavLink>
          <NavLink to="/compare" onClick={() => setMenuOpen(false)} className={menuLinkClass}>Compare</NavLink>
          <NavLink to="/guides" onClick={() => setMenuOpen(false)} className={menuLinkClass}>Guides</NavLink>
          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard" onClick={() => setMenuOpen(false)} className={menuLinkClass}>Dashboard</NavLink>
              <NavLink to="/library" onClick={() => setMenuOpen(false)} className={menuLinkClass}>Library</NavLink>
              <NavLink to="/profile" onClick={() => setMenuOpen(false)} className={menuLinkClass}>Profile</NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Logout
                <FiLogOut className="text-sm" />
              </button>
            </>
          ) : null}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
