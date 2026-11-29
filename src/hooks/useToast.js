import { useCallback, useEffect, useRef, useState } from "react";

/** Small shared toast controller with an auto-dismiss timer. */
export function useToast(duration = 4200) {
  const [message, setMessage] = useState("");
  const timerRef = useRef(0);

  const dismiss = useCallback(() => {
    window.clearTimeout(timerRef.current);
    timerRef.current = 0;
    setMessage("");
  }, []);

  const notify = useCallback((next) => {
    if (!next) return;
    setMessage(next);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = 0;
      setMessage("");
    }, duration);
  }, [duration]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return { message, notify, dismiss };
}
