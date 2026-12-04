"use client";

import { useCallback, useEffect, useState } from "react";

export type ActionStatus = "idle" | "loading" | "success" | "error";

export function ActionFeedback({
  status,
  message,
  sequence,
  onDismiss,
}: {
  status: ActionStatus;
  message: string;
  sequence: number;
  onDismiss?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const dismiss = useCallback(() => {
    setVisible(false);
    onDismiss?.();
  }, [onDismiss]);

  useEffect(() => {
    setVisible(status !== "idle");
    if (status !== "success") return;
    const timer = window.setTimeout(dismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [status, sequence, dismiss]);

  if (!visible || status === "idle" || !message) return null;

  return (
    <div
      className={`action-feedback action-feedback-${status}`}
      role={status === "error" ? "alert" : "status"}
      aria-live={status === "error" ? "assertive" : "polite"}
      key={sequence}
    >
      {status === "success" && (
        <div className="action-confetti" aria-hidden="true">
          {Array.from({ length: 28 }, (_, index) => (
            <i
              key={`${sequence}-${index}`}
              style={{
                "--confetti-x": `${((index * 47) % 310) - 155}px`,
                "--confetti-rotation": `${(index * 73) % 720}deg`,
                "--confetti-delay": `${(index % 7) * 35}ms`,
                "--confetti-color": ["#8ad9f0", "#d9f58a", "#f0eee6", "#f4a8c6"][index % 4],
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}
      <span className="action-feedback-icon" aria-hidden="true">
        {status === "loading" ? <i /> : status === "success" ? "✓" : "!"}
      </span>
      <span>{message}</span>
      {status === "error" && onDismiss && (
        <button className="action-feedback-close" type="button" aria-label="Dismiss message" onClick={dismiss}>×</button>
      )}
    </div>
  );
}
