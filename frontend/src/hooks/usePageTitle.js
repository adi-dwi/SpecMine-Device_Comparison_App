import { useEffect } from "react";

const SITE_TITLE = "SpecMine";

export const usePageTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
    return () => { document.title = SITE_TITLE; };
  }, [title]);
};
