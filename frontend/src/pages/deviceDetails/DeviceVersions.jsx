import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDevicePage } from "../../Api/deviceApi";
import { formatPrice, getPrice, isRecorded, isSameModel } from "../../utils/deviceSpecs";

const getVersionLabel = (device) =>
  [isRecorded(device.ram) && `${device.ram} RAM`, isRecorded(device.storage) && device.storage].filter(Boolean).join(" + ")
  || "Standard version";

const DeviceVersions = ({ device }) => {
  const [versions, setVersions] = useState([]);

  useEffect(() => {
    let cancelled = false;
    setVersions([]);
    getDevicePage({ q: device.model, brand: device.brand, category: device.category, limit: 100 })
      .then(({ data }) => {
        if (cancelled) return;
        setVersions(data
          .filter((item) => isSameModel(item, device))
          .sort((first, second) => (getPrice(first) ?? Infinity) - (getPrice(second) ?? Infinity)));
      })
      .catch((error) => console.error("Failed to fetch versions", error.message));
    return () => { cancelled = true; };
  }, [device]);

  if (versions.length < 2) return null;

  return (
    <div>
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Versions</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {versions.map((version) => {
          const isCurrent = version.id === device.id;
          return (
            <li key={version.id}>
              <Link
                to={`/devices/${version.id}`}
                replace
                aria-current={isCurrent ? "page" : undefined}
                className={`block rounded-xl border px-4 py-2 text-sm transition ${
                  isCurrent
                    ? "border-sky-500 bg-sky-50 dark:bg-slate-800"
                    : "border-slate-300 bg-white hover:border-sky-400 dark:border-slate-600 dark:bg-slate-900"
                }`}
              >
                <span className="block font-semibold text-slate-900 dark:text-slate-100">{getVersionLabel(version)}</span>
                <span className="text-slate-500 dark:text-slate-400">{formatPrice(version.price)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default DeviceVersions;
