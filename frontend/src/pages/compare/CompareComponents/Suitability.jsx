import React, { useMemo } from "react";
import { getDeviceName, isRecorded, isSameModel } from "../../../utils/deviceSpecs";
import { getDeviceSectionKey } from "../../devices/deviceSections";
import { getSuitability } from "../CompareLogic/suitability";

const listFormat = new Intl.ListFormat("en-IN", { type: "conjunction" });

// Two versions of one model need their memory in the name to tell them apart.
const getLabel = (device, devices) => {
  const name = getDeviceName(device);
  const hasTwin = devices.some((other) => other.id !== device.id && isSameModel(other, device));
  const version = [device.ram, device.storage].filter(isRecorded).join(", ");
  return hasTwin && version ? `${name} (${version})` : name;
};

const Suitability = ({ devices }) => {
  const sectionKey = getDeviceSectionKey(devices[0]);
  const { reasons, alike, unknown, isOneModel } = useMemo(() => getSuitability(devices, sectionKey), [devices, sectionKey]);

  return (
    <section aria-labelledby="suits-heading" className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800/50">
      <h2 id="suits-heading" className="text-2xl font-bold text-slate-900 dark:text-slate-50">Which one suits you?</h2>
      {isOneModel && (
        <p className="mt-1 text-slate-600 dark:text-slate-300">These are versions of the same model, so choose by memory and price.</p>
      )}
      <div className={`mt-5 grid gap-6 ${devices.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {devices.map((device, index) => (
          <article key={device.id}>
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Pick the {getLabel(device, devices)} for</h3>
            {reasons[index].length > 0 ? (
              <ul className="mt-3 space-y-3">
                {reasons[index].map(({ label, detail }) => (
                  <li key={label} className="border-l-2 border-sky-400 pl-3">
                    <span className="block font-semibold text-slate-800 dark:text-slate-100">{label}</span>
                    <span className="block text-sm text-slate-600 dark:text-slate-400">{detail}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Nothing we have recorded puts it ahead of the {devices.length === 2 ? "other" : "others"}.</p>
            )}
          </article>
        ))}
      </div>
      <div className="mt-6 space-y-1 border-t border-slate-200 pt-4 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">
        {alike.length > 0 && <p>Little or no difference in {listFormat.format(alike)}.</p>}
        {unknown.length > 0 && <p>We don't have the {listFormat.format(unknown)} for every one of these. Check the maker's page before you decide.</p>}
        <p>Based on the specs in our catalog. Camera quality and speed need real tests, so we leave them out.</p>
      </div>
    </section>
  );
};

export default Suitability;
