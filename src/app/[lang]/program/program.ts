import type { Timestamp } from "firebase/firestore";

export const SET_TYPES = ["normal", "warmup", "drop", "failure"] as const;

// Plate colour per set type: start edge of set rows, and plates on the progress barbell.
export const SET_TYPE_EDGE: Record<(typeof SET_TYPES)[number], string> = {
  normal: "border-plate-blue",
  warmup: "border-plate-yellow",
  drop: "border-plate-red",
  failure: "border-fg",
};
// Plates glow in their own colour on the dark theme.
export const SET_TYPE_PLATE: Record<(typeof SET_TYPES)[number], string> = {
  normal: "h-10 bg-plate-blue shadow-[0_0_12px_rgb(59_130_246/0.7)]",
  warmup: "h-6 bg-plate-yellow shadow-[0_0_12px_rgb(250_204_21/0.6)]",
  drop: "h-8 bg-plate-red shadow-[0_0_12px_rgb(244_63_94/0.7)]",
  failure: "h-10 bg-fg shadow-[0_0_12px_rgb(232_236_244/0.5)]",
};
export const REPS_PATTERN = "\\d{1,3}(-\\d{1,3})?"; // "10" or "8-12"

export type ProgramSet = {
  key: string; // stable id, used by student logs (Part 8)
  type: (typeof SET_TYPES)[number];
  reps: string;
  weightKg: number | null; // suggested weight, optional
  restSec: number;
};

export type ProgramExercise = {
  key: string;
  exerciseId: string;
  name: string; // copied in, so the week stays readable if a custom exercise is deleted
  image: string | null;
  notes: string;
  sets: ProgramSet[];
};

// A day with no exercises is a rest day.
export type ProgramDay = { name: string; exercises: ProgramExercise[] };

// programs/{id}: one week for one student.
export type Program = {
  relationshipId: string;
  coachId: string;
  studentId: string;
  weekStart: string; // Monday, "YYYY-MM-DD"
  status: "draft" | "published";
  days: ProgramDay[]; // always 7, Monday first
  updatedAt: Timestamp;
  publishedAt?: Timestamp;
};

// programs/{id}/logs/{dayIndex}: what the student actually did, keyed by ProgramSet.key.
export type DayLog = {
  sets: Record<string, { weightKg: number | null; done: boolean }>;
  completed: boolean;
};

export const newKey = () => crypto.randomUUID();

export const emptyDays = (): ProgramDay[] => Array.from({ length: 7 }, () => ({ name: "", exercises: [] }));

// Fresh keys so a copied week never shares set ids (and logs) with its source.
export const copyDays = (days: ProgramDay[]): ProgramDay[] =>
  days.map((d) => ({
    name: d.name,
    exercises: d.exercises.map((e) => ({ ...e, key: newKey(), sets: e.sets.map((s) => ({ ...s, key: newKey() })) })),
  }));

// Dates as "YYYY-MM-DD" handled in UTC so DST never shifts a day.
export function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function mondayOf(date: Date) {
  const iso = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString().slice(0, 10);
  return addDays(iso, -((date.getDay() + 6) % 7));
}

export const formatDay = (isoDate: string, lang: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar-TN" : "fr-TN", { ...options, timeZone: "UTC" }).format(new Date(`${isoDate}T00:00:00Z`));
