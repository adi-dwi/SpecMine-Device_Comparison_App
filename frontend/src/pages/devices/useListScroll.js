import { useLayoutEffect, useRef, useState } from "react";

const positions = new Map();

/** Return to the same place in a list after opening an item and going back. */
export const useListScroll = (listKey, { isReady, shouldRestore }) => {
  const [restoreTo] = useState(() => (shouldRestore ? positions.get(listKey) : undefined));
  const latest = useRef({ listKey, top: 0 });

  useLayoutEffect(() => {
    latest.current.listKey = listKey;
  }, [listKey]);

  // A layout effect stops recording before the list is taken off the page. Otherwise the
  // shorter page scrolls to the top first, and that gets saved as the place in the list.
  useLayoutEffect(() => {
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
