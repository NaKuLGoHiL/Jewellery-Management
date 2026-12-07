"use client";
import { useEffect, useState } from "react";

const fmt = (d: Date) => d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

/** Ticking hh:mm AM clock (IST). Renders the server time first, then updates every second. */
export function LiveClock({ initial }: { initial: string }) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const t = setInterval(() => setNow(fmt(new Date())), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <time className="tabular-nums" suppressHydrationWarning>
      {now}
    </time>
  );
}

