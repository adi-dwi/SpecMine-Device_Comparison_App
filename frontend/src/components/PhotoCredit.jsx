import React from "react";

const linkClass = "underline underline-offset-2 hover:text-slate-700 dark:hover:text-slate-200";

const PhotoCredit = ({ photo }) => {
  if (!photo) return null;

  return (
    <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
      Photo:{" "}
      <a href={photo.source} target="_blank" rel="noreferrer" className={linkClass}>
        {photo.photographer}
      </a>
      ,{" "}
      <a href={photo.licenceUrl} target="_blank" rel="noreferrer" className={linkClass}>
        {photo.licence}
      </a>
      {photo.cropped && ", cropped"}
    </p>
  );
};

export default PhotoCredit;
