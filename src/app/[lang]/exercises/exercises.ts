// Library: src/data/exercises.json, trimmed from ExerciseGymGifsDB v1.2.0 at this commit.
// That repo has no license: the owner accepted the risk; settle it before launch.
const CDN = "https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@8dde910c53aa7a9274e007079bb443cca8fd3c4a";

export const MUSCLES = [
  "pectorals", "delts", "biceps", "triceps", "forearms", "lats", "upper-back", "traps", "levator-scapulae",
  "serratus-anterior", "spine", "abs", "quads", "hamstrings", "glutes", "calves", "adductors", "abductors", "cardio",
] as const;
export const EQUIPMENT = [
  "barbell", "dumbbell", "machine", "lever", "smith", "cable", "bodyweight", "kettlebell", "band", "ez-bar", "sled", "other",
] as const;

export type Muscle = (typeof MUSCLES)[number];
export type Equipment = (typeof EQUIPMENT)[number];

export type Exercise = {
  id: string; // library id ("biceps/barbell-curl"), or "custom:{docId}" for a coach's own exercise
  name: string;
  muscle: Muscle;
  equipment: Equipment;
  image: string | null; // small still thumbnail; gifOf() gives the animation
  link?: string; // custom exercises: optional image/video link
};

// customExercises/{id}: visible to its coach only.
export type CustomExercise = { coachId: string; name: string; muscle: Muscle; link: string };

// Separate chunk, loaded only when a library opens.
export async function loadLibrary(): Promise<Exercise[]> {
  const rows: { id: string; name: string; muscle: Muscle; equipment: Equipment }[] = (await import("@/data/exercises.json")).default as never;
  return rows.map((r) => ({ ...r, image: `${CDN}/${r.id}.thumb.webp` }));
}

// The animated GIF behind a library thumbnail; null for older programs' photos and custom exercises.
export const gifOf = (image: string | null) => (image?.startsWith(CDN) ? image.replace(/\.thumb\.webp$/, ".gif") : null);

// Every typed word must appear in the name, in any order.
export function matches(exercise: Exercise, query: string, muscle: string, equipment: string) {
  if (muscle && exercise.muscle !== muscle) return false;
  if (equipment && exercise.equipment !== equipment) return false;
  const name = exercise.name.toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => name.includes(word));
}
