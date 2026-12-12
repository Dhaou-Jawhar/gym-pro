import type { Timestamp } from "firebase/firestore";

export const SPECIALTIES = ["bodybuilding", "weightLoss", "strength", "fitness", "conditioning"] as const;

// Public once approved: shown in the directory and on the coach's profile page.
export type Coach = {
  displayName: string;
  photo: string; // small JPEG data URL, see resizePhoto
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

// shortcut: photo lives in Firestore as a ~30 KB data URL to avoid needing Firebase Storage (Blaze plan); move to Storage when uploads grow.
export async function resizePhoto(file: File, size = 256): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  // Center square crop, scaled down to size x size.
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.8);
}
