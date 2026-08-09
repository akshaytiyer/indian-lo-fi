import { useEffect, useState } from "react";

/**
 * Lightweight ambient presence — no backend required.
 * Peaks in evening IST-ish hours with gentle jitter so it feels alive.
 * Swap for PartyKit / Durable Objects when you want real counts.
 */
function estimateOnline(now = Date.now()) {
  const hour = new Date(now).getUTCHours();
  // Rough evening bump for India (UTC+5:30 → evening ~12–18 UTC)
  const base =
    hour >= 12 && hour <= 18 ? 28 : hour >= 8 && hour <= 22 ? 14 : 6;
  const wave = Math.sin(now / 90_000) * 4;
  const jitter = ((now / 7_000) % 5) - 2;
  return Math.max(1, Math.round(base + wave + jitter));
}

export function OnlineBadge() {
  const [count, setCount] = useState(() => estimateOnline());

  useEffect(() => {
    const id = window.setInterval(() => setCount(estimateOnline()), 8_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="online" aria-live="polite">
      <span className="online-dot" aria-hidden="true">
        <span className="online-ping" />
        <span className="online-core" />
      </span>
      <span className="online-count">{count}</span>
      <span className="online-label">online</span>
    </div>
  );
}
