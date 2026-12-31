import React from "react";
import CompareCell from "./CompareCell";
import { getBestIndices } from "../CompareLogic/getBestIndices";
import { getSpecValue } from "../CompareLogic/specExtractors";

const CompareRow = ({ spec, devices, gridTemplate }) => {
  const values = devices.map((device) => getSpecValue(device, spec));

  // When every device is level, none of them is the best.
  const bestIndices = getBestIndices(spec, values);
  const hasLeader = bestIndices.length < devices.length;
  const specLabel = spec.replace(/([a-z])([A-Z])/g, "$1 $2");

  return (
    <div className="grid border-b border-slate-300 dark:border-slate-700" style={gridTemplate}>
      <div className="sticky left-0 z-10 bg-slate-50 p-4 font-medium text-slate-800 dark:bg-slate-900 dark:text-slate-200">
        {specLabel}
      </div>

      {devices.map((device, index) => (
        <CompareCell
          key={device?.id ?? `${spec}-${index}`}
          device={device}
          spec={spec}
          isBest={hasLeader && bestIndices.includes(index)}
        />
      ))}
    </div>
  );
};

export default CompareRow;
