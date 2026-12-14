import type { Timestamp } from "firebase/firestore";

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export const TIMINGS = ["pre", "post", "any"] as const;

export type Meal = {
  id: string;
  coachId: string;
  coachName: string;
  title: string;
  photo: string;
  recipe: string;
  calories: number;
  proteinG: number;
  mealType: (typeof MEAL_TYPES)[number];
  timing: (typeof TIMINGS)[number];
  createdAt: Timestamp | null;
};
