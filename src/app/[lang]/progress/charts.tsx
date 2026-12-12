"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

// Hand-drawn SVG charts: one series each, so no legend; the section title names it.
// Time always runs left to right, also in Arabic, so the charts are dir="ltr".

const W = 340;
const H = 170;
const PAD = { top: 16, right: 44, bottom: 24, left: 36 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;
const BRAND = "#10b981";
const PANEL = "#0a0d1c";

export type LinePoint = { x: number; label: string; value: number };
export type BarPoint = { label: string; value: number; max: number };

const num = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n);

// Round axis steps (1, 2, 2.5, 5 × 10^n) covering lo..hi in about `count` gridlines.
function niceTicks(lo: number, hi: number, count = 4) {
  if (hi === lo) [lo, hi] = [lo - 1, hi + 1];
  const raw = (hi - lo) / (count - 1);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * pow).find((n) => n >= raw)!;
  const ticks: number[] = [];
  for (let v = Math.floor(lo / step) * step; v < Math.ceil(hi / step) * step + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

// Up to 4 date labels spread over the axis, never closer than 64px.
function xTicks(xs: number[]) {
  const picked: number[] = [];
  for (let j = 0; j < 4; j++) {
    const target = PAD.left + (j / 3) * PLOT_W;
    const i = xs.reduce((best, x, k) => (Math.abs(x - target) < Math.abs(xs[best] - target) ? k : best), 0);
    if (picked.every((p) => Math.abs(xs[p] - xs[i]) >= 64)) picked.push(i);
  }
  return picked;
}

function XLabels({ xs, labels }: { xs: number[]; labels: string[] }) {
  const ticks = xTicks(xs);
  const anchor = (k: number) => (ticks.length < 2 ? "middle" : k === 0 ? "start" : k === ticks.length - 1 ? "end" : "middle");
  return ticks.map((i, k) => (
    <text key={i} x={xs[i]} y={H - 6} textAnchor={anchor(k)} className="fill-muted text-[10px]">
      {labels[i]}
    </text>
  ));
}

// Shared hover/keyboard state: the active index follows the pointer or the arrow keys.
function useActive(count: number) {
  const [active, setActive] = useState<number | null>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : -1;
    setActive((i) => Math.min(count - 1, Math.max(0, (i ?? count - 1) + step)));
  };
  return { active, setActive, focus: { tabIndex: 0, onKeyDown, onFocus: () => setActive(count - 1), onBlur: () => setActive(null) } };
}

// Pointer x in viewBox units.
const pointerX = (e: PointerEvent<SVGSVGElement>) => {
  const rect = e.currentTarget.getBoundingClientRect();
  return ((e.clientX - rect.left) / rect.width) * W;
};

function Tooltip({ at, value, label }: { at: number; value: string; label: string }) {
  // Kept inside the card so it never overflows at the edges.
  const left = Math.min(82, Math.max(18, (at / W) * 100));
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg border border-white/10 bg-night/95 px-2.5 py-1.5 text-center whitespace-nowrap shadow-lg"
      style={{ left: `${left}%` }}
    >
      <p className="figure text-sm text-fg">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

// Every value is also readable without hovering.
function DataTable({ caption, rows }: { caption: string; rows: [string, string][] }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted hover:text-fg">{caption}</summary>
      <table className="mt-2 w-full">
        <tbody>
          {rows.map(([k, v], i) => (
            <tr key={i} className="border-t border-white/5">
              <td className="py-1 text-muted">{k}</td>
              <td className="figure py-1 text-end">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Frame({ children, tooltip }: { children: ReactNode; tooltip: ReactNode }) {
  return (
    <div dir="ltr" className="relative pt-12">
      {tooltip}
      {children}
    </div>
  );
}

// `bestLabel` marks the highest point (a personal record) with that text.
// No `tableCaption` = the caller shows the values elsewhere.
export function LineChart({
  points,
  unit,
  label,
  tableCaption,
  bestLabel,
}: {
  points: LinePoint[];
  unit: string;
  label: string;
  tableCaption?: string;
  bestLabel?: string;
}) {
  const { active, setActive, focus } = useActive(points.length);
  const gradient = `area${useId().replace(/[^\w-]/g, "")}`;
  const values = points.map((p) => p.value);
  const pad = (Math.max(...values) - Math.min(...values)) * 0.15;
  const ticks = niceTicks(Math.min(...values) - pad, Math.max(...values) + pad);
  const lo = ticks[0];
  const hi = ticks.at(-1)!;
  const x0 = points[0].x;
  const x1 = points.at(-1)!.x;
  const sx = (x: number) => PAD.left + (x1 === x0 ? PLOT_W / 2 : ((x - x0) / (x1 - x0)) * PLOT_W);
  const sy = (v: number) => PAD.top + PLOT_H - ((v - lo) / (hi - lo)) * PLOT_H;
  const xy = points.map((p) => [sx(p.x), sy(p.value)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join("");
  const area = `${line}L${xy.at(-1)![0]},${PAD.top + PLOT_H}L${xy[0][0]},${PAD.top + PLOT_H}Z`;
  const lastI = points.length - 1;
  const bestI = bestLabel ? values.lastIndexOf(Math.max(...values)) : -1;
  // Long histories: dots only where they carry meaning.
  const showDot = (i: number) => points.length <= 16 || i === lastI || i === bestI || i === active;
  const a = active === null ? null : points[active];

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const px = pointerX(e);
    setActive(xy.reduce((best, [x], i) => (Math.abs(x - px) < Math.abs(xy[best][0] - px) ? i : best), 0));
  };

  return (
    <div className="flex flex-col gap-2">
      <Frame tooltip={a && <Tooltip at={xy[active!][0]} value={`${num(a.value)} ${unit}`} label={a.label} />}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={label}
          className="w-full touch-none overflow-visible rounded-md focus-visible:outline-2 focus-visible:outline-brand"
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          {...focus}
        >
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={BRAND} stopOpacity={0.22} />
              <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
            </linearGradient>
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={PAD.left + PLOT_W}
                y1={sy(v)}
                y2={sy(v)}
                stroke="rgb(255 255 255 / 0.07)"
                strokeDasharray={v === lo ? undefined : "2 3"}
              />
              <text x={PAD.left - 6} y={sy(v)} dy="0.32em" textAnchor="end" className="fill-muted text-[10px] tabular-nums">
                {num(v)}
              </text>
            </g>
          ))}
          <text x={PAD.left - 6} y={PAD.top - 8} textAnchor="end" className="fill-muted text-[9px]">
            {unit}
          </text>
          <XLabels xs={xy.map(([x]) => x)} labels={points.map((p) => p.label)} />
          <path d={area} fill={`url(#${gradient})`} />
          <path d={line} fill="none" stroke={BRAND} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {a && <line x1={xy[active!][0]} x2={xy[active!][0]} y1={PAD.top} y2={PAD.top + PLOT_H} stroke="rgb(255 255 255 / 0.3)" />}
          <circle cx={xy[lastI][0]} cy={xy[lastI][1]} r={10} fill={BRAND} fillOpacity={0.18} />
          {xy.map(([x, y], i) =>
            showDot(i) ? <circle key={i} cx={x} cy={y} r={i === active || i === lastI ? 5 : 4} fill={BRAND} stroke={PANEL} strokeWidth={2} /> : null,
          )}
          {bestI >= 0 && (
            <text
              x={xy[bestI][0]}
              y={xy[bestI][1] - 13}
              textAnchor={bestI === lastI && points.length > 1 ? "end" : "middle"}
              className="fill-brand-light text-[9px] font-semibold"
            >
              {bestLabel}
            </text>
          )}
          <text x={xy[lastI][0] + 13} y={xy[lastI][1]} dy="0.32em" className="fill-fg text-[11px] font-semibold tabular-nums">
            {num(points[lastI].value)}
          </text>
        </svg>
      </Frame>
      {tableCaption && <DataTable caption={tableCaption} rows={points.map((p) => [p.label, `${num(p.value)} ${unit}`])} />}
    </div>
  );
}

// Columns of done vs planned (the planned track sits behind the done bar).
export function WeekBars({ points, label, tableCaption, format }: { points: BarPoint[]; label: string; tableCaption: string; format: (p: BarPoint) => string }) {
  const { active, setActive, focus } = useActive(points.length);
  const max = Math.max(1, ...points.map((p) => p.max));
  const band = PLOT_W / points.length;
  const bw = Math.min(24, band * 0.6);
  const cx = (i: number) => PAD.left + band * (i + 0.5);
  const h = (v: number) => (v / max) * PLOT_H;
  const base = PAD.top + PLOT_H;
  // Square at the baseline, 4px rounded data end.
  const column = (x: number, height: number) => {
    if (height <= 0) return "";
    const r = Math.min(4, height, bw / 2);
    const top = base - height;
    return `M${x - bw / 2},${base}V${top + r}Q${x - bw / 2},${top} ${x - bw / 2 + r},${top}H${x + bw / 2 - r}Q${x + bw / 2},${top} ${x + bw / 2},${top + r}V${base}Z`;
  };
  const a = active === null ? null : points[active];

  return (
    <div className="flex flex-col gap-2">
      <Frame tooltip={a && <Tooltip at={cx(active!)} value={format(a)} label={a.label} />}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={label}
          className="w-full touch-none overflow-visible rounded-md focus-visible:outline-2 focus-visible:outline-brand"
          onPointerMove={(e) => setActive(Math.min(points.length - 1, Math.max(0, Math.floor((pointerX(e) - PAD.left) / band))))}
          onPointerLeave={() => setActive(null)}
          {...focus}
        >
          {[0, max].map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={PAD.left + PLOT_W}
                y1={base - h(v)}
                y2={base - h(v)}
                stroke="rgb(255 255 255 / 0.07)"
                strokeDasharray={v ? "2 3" : undefined}
              />
              <text x={PAD.left - 6} y={base - h(v)} dy="0.32em" textAnchor="end" className="fill-muted text-[10px] tabular-nums">
                {v}
              </text>
            </g>
          ))}
          {points.map((p, i) => (
            <g key={i} opacity={active === null || active === i ? 1 : 0.6}>
              <path d={column(cx(i), h(p.max))} fill="rgb(255 255 255 / 0.08)" />
              <path d={column(cx(i), h(p.value))} fill={BRAND} />
            </g>
          ))}
          <XLabels xs={points.map((_, i) => cx(i))} labels={points.map((p) => p.label)} />
        </svg>
      </Frame>
      <DataTable caption={tableCaption} rows={points.map((p) => [p.label, format(p)])} />
    </div>
  );
}
