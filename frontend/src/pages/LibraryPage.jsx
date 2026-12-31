import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { FiBookmark, FiHeart, FiTrash2 } from "react-icons/fi";
import Spinner from "../components/Global-components/Spinner";
import { useAuth } from "../context/useAuth";
import { getLibrary, removeComparison, removeFavorite } from "../Api/libraryApi";
import { usePageTitle } from "../hooks/usePageTitle";
import { getDeviceById } from "../services/deviceServices";
import { getNameAmong } from "../utils/deviceSpecs";
import { useCompare } from "./compare/context/useCompare";

const Panel = ({ icon, title, children }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800/60">
    <div className="flex items-center gap-2">
      {icon}
      <h2 className="font-bold">{title}</h2>
    </div>
    <div className="mt-5 space-y-3">{children}</div>
  </section>
);

const Empty = ({ text, to }) => (
  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-600">
    <p>{text}</p>
    <Link className="mt-3 inline-block font-semibold text-sky-700" to={to}>Get started →</Link>
  </div>
);

const Row = ({ children, removeLabel, onRemove }) => (
  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
    {children}
    <button type="button" aria-label={removeLabel} title={removeLabel} onClick={onRemove} className="p-2 text-slate-400 hover:text-rose-500">
      <FiTrash2 />
    </button>
  </div>
);

const LibraryPage = () => {
  usePageTitle("Your library");
  const { isAuthenticated, isLoading } = useAuth();
  const { setComparedDevices } = useCompare();
  const navigate = useNavigate();
  const location = useLocation();
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    getLibrary()
      .then((saved) => { if (!cancelled) setLibrary(saved); })
      .catch(() => { if (!cancelled) setError("We couldn't load your library. Please reload the page."); });
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  if (!isLoading && !isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;

  const removeItem = async (list, id, request) => {
    setError("");
    try {
      await request(id);
      setLibrary((current) => ({ ...current, [list]: current[list].filter((item) => item.id !== id) }));
    } catch {
      setError("We couldn't remove that. Please try again.");
    }
  };

  const restoreComparison = async ({ deviceIds }) => {
    setError("");
    try {
      const devices = await Promise.all(deviceIds.map((id) => getDeviceById(id)));
      setComparedDevices(devices.filter(Boolean));
      navigate("/compare");
    } catch {
      setError("We couldn't open that comparison. Please try again.");
    }
  };

  return (
    <section className="space-y-8">
      <div>
        <p className="text-sm font-bold uppercase tracking-[.24em] text-sky-700">Personal workspace</p>
        <h1 className="mt-2 text-4xl font-black text-slate-900 dark:text-white">Your library</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">Saved devices and comparisons, ready when your decision needs another look.</p>
      </div>
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {!library && !error && <Spinner loading />}
      {library && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel icon={<FiHeart className="text-sky-500" />} title="Favorite devices">
            {library.favorites.length === 0 && <Empty text="No favorites yet. Save devices you want to revisit." to="/devices" />}
            {library.favorites.map((device) => (
              <Row
                key={device.id}
                removeLabel={`Remove ${getNameAmong(device, library.favorites)} from favorites`}
                onRemove={() => removeItem("favorites", device.id, removeFavorite)}
              >
                <Link to={`/devices/${device.id}`} className="font-semibold hover:text-sky-600">{getNameAmong(device, library.favorites)}</Link>
              </Row>
            ))}
          </Panel>
          <Panel icon={<FiBookmark className="text-sky-500" />} title="Saved comparisons">
            {library.comparisons.length === 0 && <Empty text="Your saved comparisons will appear here." to="/compare" />}
            {library.comparisons.map((comparison) => (
              <Row
                key={comparison.id}
                removeLabel={`Remove the comparison ${comparison.name}`}
                onRemove={() => removeItem("comparisons", comparison.id, removeComparison)}
              >
                <button type="button" className="text-left" onClick={() => restoreComparison(comparison)}>
                  <p className="font-semibold">{comparison.name}</p>
                  <p className="text-xs text-slate-500">{comparison.deviceIds.length} devices · Restore</p>
                </button>
              </Row>
            ))}
          </Panel>
        </div>
      )}
    </section>
  );
};

export default LibraryPage;
