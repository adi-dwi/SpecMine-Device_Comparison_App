import React from "react";
import { useNavigate } from "react-router-dom";
import DeviceImage from "../../components/DeviceImage";
import { FiHeart } from "react-icons/fi";
import { getDeviceSectionKey } from "./deviceSections";
import { formatPrice, getDeviceName, isRecorded } from "../../utils/deviceSpecs";
import { useAuth } from "../../context/useAuth";
import { addFavorite } from "../../Api/libraryApi";

const DeviceCard = ({ device, isSelected, onToggleCompare, compareLabel = "Add to Compare" }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [saved, setSaved] = React.useState(false);

  if (!device || typeof device !== "object" || Object.keys(device).length === 0) {
    return null;
  }

  const { id, price, available } = device;
  const quickSpecs = [device.ram, device.storage, device.battery].filter(isRecorded);

  return (
    <article
      onClick={() => navigate(`/devices/${id}`)}
      className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-sky-400/40 dark:border-slate-700/80 dark:bg-slate-800/40"
    >
      <DeviceImage
        src={device.image}
        alt={getDeviceName(device)}
        sectionKey={getDeviceSectionKey(device)}
        variant="card"
      />

      <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-50">
        {getDeviceName(device)}
      </h3>
      {quickSpecs.length > 0 && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{quickSpecs.join(" · ")}</p>
      )}

      <div className="mt-2 flex items-center justify-between">
        {price !== undefined ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">{formatPrice(price)}</p>
        ) : (
          <span />
        )}
        {available !== undefined && (
          <p
            className={`text-xs font-medium ${
              available ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {available ? "Available" : "Out of stock"}
          </p>
        )}
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleCompare(device);
        }}
        className={`mt-4 w-full rounded-md py-2 text-sm font-medium transition ${
          isSelected
            ? "bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 dark:text-rose-300"
            : "bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 dark:text-sky-300"
        }`}
      >
        {isSelected ? "Remove from Compare" : compareLabel}
      </button>
      {isAuthenticated && (
        <button
          type="button"
          onClick={async (event) => { event.stopPropagation(); await addFavorite(id); setSaved(true); }}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-500 dark:text-slate-300"
        >
          <FiHeart className={saved ? "fill-rose-500 text-rose-500" : ""} /> {saved ? "Saved to Library" : "Save to Library"}
        </button>
      )}
    </article>
  );
};

export default DeviceCard;
