import type { Timestamp } from "firebase/firestore";

export const SPECIALTIES = ["bodybuilding", "weightLoss", "strength", "fitness", "conditioning"] as const;

// Public once approved: shown in the directory and on the coach's profile page.
export type Coach = {
  displayName: string;
  photo: string; // small JPEG data URL, see resizePhoto in lib/image
  bio: string;
  specialties: (typeof SPECIALTIES)[number][];
  priceTND: number;
  socialLink: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  rejectionReason?: string;
  submittedAt: Timestamp;
  reviewedAt?: Timestamp;
};

// coachPrivate/{uid}: only the coach and admins can read it.
export type CoachPrivate = {
  phone: string;
  certificateLink: string;
};
