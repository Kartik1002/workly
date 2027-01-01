// Shows what colleagues change without reloading the page. Runs once, in the frame around all signed-in pages.

import { type Changes, ERROR_CODES } from "@workly/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { delayUntilNextCheck, findStaleData } from "@/lib/live-updates";
import { ApiClientError } from "@/services/api-client";
import { getChanges } from "@/services/notifications.service";

/**
 * Asks the API whether anything is new, and refreshes what is on screen if so. Asking is used instead of an open
 * connection, because functions on Vercel end after each answer. Nothing is asked while the tab is hidden.
 */
export function useLiveUpdates(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    let known: Changes | undefined;
    let lastInput = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isChecking = false;
    let isStopped = false;

    const check = async () => {
      if (isChecking || isStopped || document.hidden) return;
      isChecking = true;
      clearTimeout(timer);
      try {
        const now = await getChanges();
        for (const queryKey of findStaleData(known, now)) void queryClient.invalidateQueries({ queryKey: [queryKey] });
        known = now;
      } catch (error) {
        // The session provider then finds out that the session has ended, and leads to the sign-in page.
        if (error instanceof ApiClientError && error.code === ERROR_CODES.UNAUTHENTICATED) void queryClient.invalidateQueries({ queryKey: ["session"] });
        // Anything else may be over at the next check. A message every ten seconds would help nobody.
      }
      isChecking = false;
      schedule();
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!isStopped) timer = setTimeout(() => void check(), delayUntilNextCheck(Date.now() - lastInput));
    };
    const onInput = () => {
      const wasIdle = delayUntilNextCheck(Date.now() - lastInput) !== delayUntilNextCheck(0);
      lastInput = Date.now();
      if (wasIdle) void check();
    };
    const onVisible = () => {
      if (!document.hidden) onInput();
      // Also after a short look at another tab.
      void check();
    };

    void check();
    window.addEventListener("pointermove", onInput, { passive: true });
    window.addEventListener("keydown", onInput);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      isStopped = true;
      clearTimeout(timer);
      window.removeEventListener("pointermove", onInput);
      window.removeEventListener("keydown", onInput);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [queryClient]);
}
