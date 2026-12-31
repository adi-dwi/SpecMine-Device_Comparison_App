import React from "react";
import { getVersion } from "../../../utils/deviceSpecs";
import { useCompare } from "../context/useCompare";
import RemoveDeviceButton from "./RemoveDeviceButton";

const CompareHeader = ({ devices, leads, gridTemplate }) => {
  const { toggleCompare } = useCompare();

  return (
    <div
      className="sticky top-0 z-20 grid lg:top-16 border-b border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
      style={gridTemplate}
    >
      <div className="sticky left-0 z-30 bg-slate-100 p-4 text-xs uppercase text-slate-600 sm:text-sm dark:bg-slate-800 dark:text-slate-400">
        Specifications
      </div>

      {devices.map((device, index) => (
        <div
          key={device.id}
          className="relative border-l border-slate-300 px-4 pb-4 pt-6 text-center font-semibold text-slate-900 dark:border-slate-700 dark:text-slate-100"
        >
          <div className="absolute right-2 top-2">
            <RemoveDeviceButton
              onRemove={() => toggleCompare(device)}
              label={`Remove ${(device?.brand ?? 'Unknown Brand') || ""} ${device.model || device.name || "device"} from comparison`}
            />
          </div>
          {device.model || device.name}
          {getVersion(device) && (
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">{getVersion(device)}</p>
          )}
          <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            Leads in {leads[index]} {leads[index] === 1 ? "spec" : "specs"}
          </p>
        </div>
      ))}
    </div>
  );
};

export default CompareHeader;
