import { SET_TYPE_PLATE, type ProgramSet } from "../program/program";

// The session as a bar: each completed set loads its plate. Decorative; the text count sits next to it.
export function BarbellProgress({ sets }: { sets: { type: ProgramSet["type"]; done: boolean }[] }) {
  return (
    <div aria-hidden className="relative flex h-12 items-center gap-[3px] px-1">
      <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-graphite/60" />
      <span className="relative h-5 w-2 shrink-0 rounded-sm bg-graphite/70" />
      {sets.map((s, i) => (
        <span
          key={i}
          className={`relative max-w-4 min-w-1 flex-1 rounded-sm transition-all duration-300 motion-reduce:transition-none ${
            s.done ? SET_TYPE_PLATE[s.type] : "h-3 bg-graphite/15"
          }`}
        />
      ))}
    </div>
  );
}
