import { useEffect, useState } from "react";
import { doc, onSnapshot, type Timestamp } from "firebase/firestore";
import { firebase } from "@/lib/firebase";

export const GOALS = ["loseFat", "buildMuscle", "strength", "fitness"] as const;
export const EXPERIENCE = ["beginner", "intermediate", "advanced"] as const;

export type Intake = {
  age: number;
  gender: "male" | "female";
  heightCm: number;
  goal: (typeof GOALS)[number];
  targetWeightKg: number | null;
  notes: string;
  experience: (typeof EXPERIENCE)[number];
  daysPerWeek: number;
  injuries: string;
};

// relationships/{id}: one per join request, readable by its coach and student.
export type Relationship = {
  coachId: string;
  studentId: string;
  coachName: string;
  studentName: string;
  studentPhotoURL: string | null;
  status: "pending" | "cancelled" | "declined" | "active" | "ended";
  intake: Intake;
  bodyMetricId: string;
  requestedAt: Timestamp;
  acceptedAt?: Timestamp;
  paidUntil?: Timestamp; // cash payments: the coach extends it with "mark as paid"
  declineReason?: string;
  endedAt?: Timestamp;
  endedBy?: "student" | "coach";
};

export type BodyMetric = {
  date: Timestamp;
  weightKg: number;
  bodyFatPct: number;
  skeletalMuscleKg: number;
  bmi: number;
  printout: string; // JPEG data URL or ""
};

const DAY = 24 * 60 * 60 * 1000;
export const MONTH_MS = 30 * DAY;

// Overdue students keep access; the badge just tells the coach to collect.
export const isPaymentDue = (rel: Relationship) => !!rel.paidUntil && rel.paidUntil.toMillis() < Date.now();

// A student is "free" to request a coach when their latest relationship is closed.
export const isOpen = (rel: Relationship | null | undefined) => rel?.status === "pending" || rel?.status === "active";

// students/{uid}.currentRelationshipId -> the relationship doc. undefined = loading, null = never requested.
export function useCurrentRelationship(uid: string | null) {
  const [current, setCurrent] = useState<{ id: string; data: Relationship } | null | undefined>(undefined);

  useEffect(() => {
    if (!uid) return;
    const { db } = firebase();
    let stopRel = () => {};
    const stopStudent = onSnapshot(doc(db, "students", uid), (snap) => {
      stopRel();
      const id: string | undefined = snap.get("currentRelationshipId");
      if (!id) return setCurrent(null);
      stopRel = onSnapshot(doc(db, "relationships", id), (rel) => setCurrent({ id, data: rel.data() as Relationship }));
    });
    return () => {
      stopRel();
      stopStudent();
    };
  }, [uid]);

  return current;
}
