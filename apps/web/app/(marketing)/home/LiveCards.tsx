"use client";
import { useEffect, useState } from "react";

// Illustrative figures only. This page is public, so never feed it tenant data.
const REVENUE = [28, 34, 31, 42, 39, 48, 45, 56, 52, 61, 58, 68];
const ACTIVITY = [
  ["Enquiry", "INQ-2408 moved to technical review"],
  ["Quotation", "QT-1084 approved by owner"],
  ["Sales order", "SO-4821 confirmed"],
  ["Invoice", "INV-3025 drafted"],
  ["Dispatch", "DSP-0912 left the gate"],
];
const card = "rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur";
const label = "font-[family-name:var(--font-plex)] text-[11px] uppercase tracking-widest text-[#80dfb0]";

export function LiveCards() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTick((t) => t + 1), 2500);
    return () => clearInterval(timer);
  }, []);
  const bars = REVENUE.map((_, i) => REVENUE[(i + tick) % REVENUE.length]!);

  return (
    <div aria-label="Sample dashboard" className="grid gap-4 sm:grid-cols-2">
      <div className={card + " sm:col-span-2"}>
        <p className={label}>Revenue trend · sample data</p>
        <p className="mt-1 text-3xl font-bold">₹{(48.2 + (tick % 5) * 0.6).toFixed(1)}L</p>
        <div className="mt-4 flex h-28 items-end gap-1.5">
          {bars.map((v, i) => <span key={i} className="flex-1 rounded-t bg-gradient-to-t from-[#80dfb0]/30 to-[#80dfb0] transition-[height] duration-700" style={{ height: `${(v / 68) * 100}%` }} />)}
        </div>
      </div>
      <div className={card}>
        <p className={label}>Open enquiries</p>
        <p className="mt-1 text-3xl font-bold">{24 + (tick % 4)}</p>
        <p className="text-xs text-white/60">Quotes due this week: 6</p>
      </div>
      <div className={card}>
        <p className={label}>On-time dispatch</p>
        <p className="mt-1 text-3xl font-bold">{94 + (tick % 3)}%</p>
        <div className="mt-2 h-1.5 rounded bg-white/10"><span className="block h-full rounded bg-[#80dfb0] transition-[width] duration-700" style={{ width: `${94 + (tick % 3)}%` }} /></div>
      </div>
      <ul className={card + " space-y-2 sm:col-span-2"}>
        <li className={label}>Activity</li>
        {[0, 1, 2].map((i) => {
          const [kind, text] = ACTIVITY[(tick + i) % ACTIVITY.length]!;
          return <li key={i} className="flex justify-between gap-3 text-sm"><span>{text}</span><span className="text-white/50">{kind}</span></li>;
        })}
      </ul>
    </div>
  );
}
