import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiArrowRight, FiBarChart2, FiCheckCircle, FiLogOut } from "react-icons/fi";
import SearchBar from "../components/Global-components/SearchBar";
import { getDeviceBrands, getDevicePage, searchDevices } from "../Api/deviceApi";
import { getDeviceById } from "../services/deviceServices";
import { getRecentlyViewedIds } from "../utils/recentlyViewed";
import { useAuth } from "../context/useAuth";
import { GUIDES } from "../content/guides";
import { buildFinderPath } from "./finder/finderLogic";
import { DEVICE_SECTIONS } from "./devices/deviceSections";
import { getDeviceName, uniqueModels } from "../utils/deviceSpecs";

const AUTH_TOAST_STORAGE_KEY = "auth_toast";

const DEVICE_TYPES = ["phones", "tablets", "laptops", "earbuds", "headphones", "TVs"];

const SHORTCUTS = [
  { title: "Battery that lasts", detail: "Phones under Rs 20,000", choice: { budget: 20000, from: 2023, needs: ["battery"] } },
  { title: "Keeps lots of apps open", detail: "Phones under Rs 30,000", choice: { budget: 30000, from: 2023, needs: ["ram"] } },
  { title: "Fits one hand", detail: "Phones under Rs 80,000", choice: { budget: 80000, from: 2022, needs: ["compact", "ram"] } },
  { title: "Space for everything", detail: "Phones under Rs 30,000", choice: { budget: 30000, from: 2023, needs: ["storage"] } },
  { title: "Light in the pocket", detail: "Phones under Rs 50,000", choice: { budget: 50000, from: 2022, needs: ["light"] } },
  { title: "Big screen for films", detail: "Tablets under Rs 40,000", choice: { category: "tablets", budget: 40000, needs: ["screen", "battery"] } },
];

const Home = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [catalogSize, setCatalogSize] = useState({ devices: null, brands: null });
  const [activeDeviceTypeIndex, setActiveDeviceTypeIndex] = useState(0);
  const [authToast, setAuthToast] = useState(null);
  const [recentDevices, setRecentDevices] = useState([]);

  const highlights = [
    { label: "Devices in the catalog", value: catalogSize.devices?.toLocaleString("en-IN") ?? "–" },
    { label: "Brands", value: catalogSize.brands ?? "–" },
    { label: "Side by side", value: "Up to 3" },
  ];

  const handleSearchSubmit = (query) => {
    if (!query) {
      navigate("/devices");
      return;
    }
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([getDevicePage({ limit: 1 }), getDeviceBrands()])
      .then(([{ meta }, brands]) => {
        if (cancelled) return;
        const brandCount = new Set(brands.map((brand) => brand.toLowerCase())).size;
        setCatalogSize({ devices: meta.total ?? null, brands: brandCount });
      })
      .catch((error) => console.error("Failed to fetch catalog size", error.message));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setMatches([]);
      return undefined;
    }
    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      searchDevices({ q: query, limit: 60 })
        .then(({ data }) => { if (!cancelled) setMatches(uniqueModels(data).slice(0, 8)); })
        .catch(() => { if (!cancelled) setMatches([]); });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;
    const loadRecentlyViewed = async () => {
      const ids = getRecentlyViewedIds();
      const records = await Promise.all(ids.map((id) => getDeviceById(id)));
      if (!cancelled) setRecentDevices(records.filter(Boolean));
    };
    loadRecentlyViewed().catch(() => {
      if (!cancelled) setRecentDevices([]);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setActiveDeviceTypeIndex((prev) => (prev + 1) % DEVICE_TYPES.length);
    }, 1700);

    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const storedToast = window.sessionStorage.getItem(AUTH_TOAST_STORAGE_KEY);
    let remainingDuration = 0;
    let parsedToast = null;

    if (storedToast) {
      try {
        parsedToast = JSON.parse(storedToast);
        remainingDuration = Math.max(0, (parsedToast?.expiresAt ?? 0) - Date.now());
      } catch {
        remainingDuration = 0;
      }
    }

    if (remainingDuration <= 0) {
      setAuthToast(null);
      window.sessionStorage.removeItem(AUTH_TOAST_STORAGE_KEY);
      return;
    }

    setAuthToast({
      type: parsedToast?.type === "logout" ? "logout" : "login",
      message:
        parsedToast?.message ||
        (parsedToast?.type === "logout"
          ? "Logged out successfully."
          : `Logged in as ${user?.name || user?.email || "your account"}.`),
    });

    const timeoutId = window.setTimeout(() => {
      setAuthToast(null);
      window.sessionStorage.removeItem(AUTH_TOAST_STORAGE_KEY);
    }, remainingDuration);

    return () => window.clearTimeout(timeoutId);
  }, [isAuthenticated, user]);

  const searchSuggestions = useMemo(
    () => matches.map((device) => ({ id: device.id, label: getDeviceName(device), value: getDeviceName(device) })),
    [matches]
  );

  return (
    <div className="flex flex-col gap-14 md:gap-16">
      {authToast ? (
        <div className="pointer-events-none fixed left-1/2 top-5 z-50 w-auto min-w-[200px] max-w-sm -translate-x-1/2 px-4 shadow-sm">
          <div
            className={`flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-center text-sm font-medium shadow-xl backdrop-blur-sm animate-fade-in ${
              authToast.type === "logout"
                ? "border border-amber-200 bg-amber-50/95 text-amber-700 shadow-amber-500/10 dark:border-amber-500/30 dark:bg-slate-900/95 dark:text-amber-300"
                : "border border-emerald-200 bg-emerald-50/95 text-emerald-700 shadow-emerald-500/10 dark:border-emerald-500/30 dark:bg-slate-900/95 dark:text-emerald-300"
            }`}
          >
            {authToast.type === "logout" ? (
              <FiLogOut className="text-base text-amber-600 dark:text-amber-400" />
            ) : (
              <FiCheckCircle className="text-base text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{authToast.message}</span>
          </div>
        </div>
      ) : null}

      <section className="relative overflow-visible rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-100 via-white to-slate-100 p-6 dark:border-slate-700/70 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 md:p-10">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-sky-400/20 blur-3xl" />
          <div className="absolute -right-20 top-1/3 h-56 w-56 rounded-full bg-cyan-300/10 blur-3xl" />
        </div>

        <div className="relative z-10 grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div className="flex flex-col gap-6">
            <h1 className="text-3xl font-bold leading-tight text-slate-900 dark:text-white md:text-5xl">
              <span className="block">
                Compare{" "}
                <span
                  key={DEVICE_TYPES[activeDeviceTypeIndex]}
                  className="inline-block text-sky-600 animate-word-cycle dark:text-sky-300"
                >
                  {DEVICE_TYPES[activeDeviceTypeIndex]}
                </span>
              </span>
              <span className="block text-slate-800 dark:text-white">before you spend</span>
            </h1>

            <p className="max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300 md:text-lg">
              Look up a model, see how it stands against others at its price, and get a shortlist that fits your budget.
            </p>

            {!isAuthenticated ? (
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white/70 px-5 py-3 text-sm font-semibold text-slate-800 transition hover:border-sky-400/60 hover:text-sky-700 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:text-sky-200"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  Register
                </Link>
              </div>
            ) : null}

            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              onSubmit={handleSearchSubmit}
              onSuggestionSelect={(_, suggestion) => navigate(`/devices/${suggestion.id}`)}
              suggestions={searchSuggestions}
            />

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/finder"
                className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-sky-300"
              >
                Find a device
                <FiArrowRight />
              </Link>
              <Link
                to="/compare"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white/70 px-5 py-3 text-sm font-semibold text-slate-800 transition hover:border-sky-400/60 hover:text-sky-700 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:text-sky-200"
              >
                Compare devices
                <FiBarChart2 />
              </Link>
            </div>
          </div>

          <div className="grid gap-4">
            {highlights.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white/80 p-5 transition hover:border-sky-400/50 dark:border-slate-700 dark:bg-slate-800/70"
              >
                <p className="text-sm text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="needs-heading">
        <h2 id="needs-heading" className="text-2xl font-bold text-slate-900 dark:text-slate-100">What do you need it for?</h2>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Open a ready-made shortlist, or <Link to="/finder" className="font-semibold text-sky-700 underline underline-offset-4 dark:text-sky-300">set your own budget</Link>.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SHORTCUTS.map(({ title, detail, choice }) => (
            <Link
              key={title}
              to={buildFinderPath(choice)}
              className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-sky-400/70 dark:border-slate-700/70 dark:bg-slate-800/70"
            >
              <span>
                <span className="block text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</span>
                <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">{detail}</span>
              </span>
              <FiArrowRight className="shrink-0 text-lg text-sky-600 transition group-hover:translate-x-1 dark:text-sky-300" />
            </Link>
          ))}
        </div>
      </section>

      {recentDevices.length > 0 && (
        <section className="space-y-4" aria-labelledby="recent-devices-heading">
          <div>
            <h2 id="recent-devices-heading" className="text-2xl font-bold text-slate-900 dark:text-slate-100">Recently viewed</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Your last device details, saved on this browser.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentDevices.map((device) => (
              <Link key={device.id} to={`/devices/${device.id}`} className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-sky-400 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{device.brand || "Device"}</p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">{device.model}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-8 rounded-2xl border border-slate-200 bg-white/80 p-6 dark:border-slate-700 dark:bg-slate-800/50 md:p-8 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Browse the catalog</h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3">
            {DEVICE_SECTIONS.map((section) => (
              <li key={section.key}>
                <Link to={section.path} className="font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200">
                  {section.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/brands" className="font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200">All brands</Link>
            </li>
          </ul>
        </div>
        <div className="border-t border-slate-200 pt-8 dark:border-slate-700 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Read before you buy</h2>
          <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {GUIDES.map((guide) => (
              <li key={guide.slug}>
                <Link to={`/guides/${guide.slug}`} className="font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200">
                  {guide.title}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/specs" className="font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200">Specs explained</Link>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};

export default Home;
