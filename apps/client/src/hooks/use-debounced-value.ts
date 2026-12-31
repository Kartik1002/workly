// Waits until someone stops typing before a search is sent.

import { useEffect, useState } from "react";

/** Returns `value` once it has stopped changing, so typing does not send a request per key. */
export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
