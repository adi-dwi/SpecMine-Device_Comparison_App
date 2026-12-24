import React, { useState } from "react";
import { FiHeadphones, FiMonitor, FiSmartphone, FiTablet, FiTv } from "react-icons/fi";

const sizeClasses = {
  card: "h-28",
  details: "h-64 md:h-72",
  compare: "h-full",
};

const iconSizes = {
  card: "text-5xl",
  details: "text-8xl",
  compare: "text-4xl",
};

const iconBySection = {
  phones: FiSmartphone,
  laptops: FiMonitor,
  tablets: FiTablet,
  earbuds: FiHeadphones,
  headphones: FiHeadphones,
  tvs: FiTv,
};

// The catalog holds stand-ins that show some other device, not the one listed.
const isStandIn = (src) => !src || src.startsWith("/placeholder") || src.includes("img.icons8.com");

const DeviceImage = ({ src, alt, sectionKey = "phones", variant = "card" }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const [loadedSrc, setLoadedSrc] = useState(null);
  const sizeClass = sizeClasses[variant] || sizeClasses.card;

  if (isStandIn(src) || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={`${alt}, no photo available`}
        className={`flex w-full flex-col items-center justify-center gap-3 rounded-lg bg-slate-100/70 text-slate-400 dark:bg-slate-800/60 dark:text-slate-500 ${sizeClass}`}
      >
        {React.createElement(iconBySection[sectionKey] || FiSmartphone, {
          "aria-hidden": true,
          className: iconSizes[variant] || iconSizes.card,
          strokeWidth: 1,
        })}
        {variant === "details" && <span className="text-sm text-slate-500 dark:text-slate-400">No photo yet</span>}
      </div>
    );
  }

  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${sizeClass}`}>
      {loadedSrc !== src && <div className="absolute inset-0 animate-pulse rounded-lg bg-slate-100/60 dark:bg-slate-800/40" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoadedSrc(src)}
        onError={() => setFailedSrc(src)}
        className={`w-full object-contain transition-opacity duration-300 ${sizeClass} ${loadedSrc === src ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
};

export default DeviceImage;
