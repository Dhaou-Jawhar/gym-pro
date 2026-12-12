// Library: src/data/exercises.json, trimmed from free-exercise-db (Unlicense) at this commit.
const CDN = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@c8b21064cd8f2f36263125e21edb98eab00286b6/exercises";

export const MUSCLES = [
  "chest", "shoulders", "biceps", "triceps", "forearms", "lats", "middle back", "lower back", "traps", "neck",
  "abdominals", "quadriceps", "hamstrings", "glutes", "calves", "adductors", "abductors",
] as const;
export const EQUIPMENT = [
  "barbell", "dumbbell", "machine", "cable", "body only", "kettlebells", "bands", "e-z curl bar",
  "medicine ball", "exercise ball", "foam roll", "other",
] as const;

export type Muscle = (typeof MUSCLES)[number];
export type Equipment = (typeof EQUIPMENT)[number];

export type Exercise = {
  id: string; // library id, or "custom:{docId}" for a coach's own exercise
  name: string;
  muscle: Muscle;
  equipment: Equipment;
  image: string | null;
  link?: string; // custom exercises: optional image/video link
};

// customExercises/{id}: visible to its coach only.
export type CustomExercise = { coachId: string; name: string; muscle: Muscle; link: string };

// Separate chunk, loaded only when a library opens.
export async function loadLibrary(): Promise<Exercise[]> {
  const rows: { id: string; name: string; muscle: Muscle; equipment: Equipment; image: string | null }[] = (
    await import("@/data/exercises.json")
  ).default as never;
  return rows.map((r) => ({ ...r, image: r.image && `${CDN}/${r.image}` }));
}

// Every typed word must appear in the name, in any order.
export function matches(exercise: Exercise, query: string, muscle: string, equipment: string) {
  if (muscle && exercise.muscle !== muscle) return false;
  if (equipment && exercise.equipment !== equipment) return false;
  const name = exercise.name.toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => name.includes(word));
}
