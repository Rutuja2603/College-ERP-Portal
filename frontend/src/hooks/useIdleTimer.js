import { useCallback, useEffect, useRef } from "react";

const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "touchstart"];

/**
 * Calls `onIdle` after `idleMs` of no user activity. Any listed activity
 * event resets the timer. Returns a `resetTimer` function the caller can
 * invoke manually (e.g. after the user dismisses a "still there?" prompt).
 */
export function useIdleTimer(idleMs, onIdle, enabled = true) {
  const timerRef = useRef(null);

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (enabled) {
      timerRef.current = setTimeout(onIdle, idleMs);
    }
  }, [idleMs, onIdle, enabled]);

  useEffect(() => {
    if (!enabled) return undefined;

    resetTimer();
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, resetTimer));

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [resetTimer, enabled]);

  return resetTimer;
}
