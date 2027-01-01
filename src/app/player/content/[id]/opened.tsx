"use client";

import { useEffect } from "react";
import { markOpened } from "../actions";

/** Records the first real visit. Done in the browser so that prefetching a link never counts. */
export function Opened({ id }: { id: string }) {
  useEffect(() => {
    void markOpened(id);
  }, [id]);
  return null;
}
