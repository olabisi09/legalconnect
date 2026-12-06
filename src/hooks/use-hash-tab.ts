"use client";

import { useEffect, useState } from "react";

/**
 * A tab kept in the address's hash (e.g. /trust#approvals), so links such as
 * notifications can open a page on a given tab. Unknown hashes leave the tab alone;
 * `onOtherHash` sees them (e.g. #invoice-<id> to open a record).
 */
export function useHashTab<T extends string>(
  tabs: readonly T[],
  fallback: T,
  onOtherHash?: (hash: string) => T | void,
) {
  const [tab, setTab] = useState<T>(fallback);

  useEffect(() => {
    const read = () => {
      const hash = window.location.hash.slice(1);
      if (!hash) return;
      if ((tabs as readonly string[]).includes(hash)) {
        setTab(hash as T);
        return;
      }
      const next = onOtherHash?.(hash);
      if (next) setTab(next);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
    // tabs and onOtherHash are fixed for a page; reading once on mount plus hashchange is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (name: T) => {
    setTab(name);
    window.history.replaceState(null, "", `#${name}`);
  };

  return [tab, change] as const;
}
