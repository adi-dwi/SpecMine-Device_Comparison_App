import { useEffect, useLayoutEffect, useRef, useState } from "react";

const positions = new Map();

/** Return to the same place in a list after opening an item and going back. */
export const useListScroll = (listKey, { isReady, shouldRestore }) => {
  const [restoreTo] = useState(() => (shouldRestore ? positions.get(listKey) : undefined));
  const latest = useRef({ listKey, top: 0 });

  useEffect(() => {
    latest.current.listKey = listKey;
  }, [listKey]);

  useEffect(() => {
    const visit = latest.current;
    const recordPosition = () => { visit.top = window.scrollY; };
    window.addEventListener("scroll", recordPosition, { passive: true });
    return () => {
      window.removeEventListener("scroll", recordPosition);
      positions.set(visit.listKey, visit.top);
    };
  }, []);

  useLayoutEffect(() => {
    if (isReady && restoreTo) window.scrollTo({ top: restoreTo, behavior: "instant" });
  }, [isReady, restoreTo]);
};
