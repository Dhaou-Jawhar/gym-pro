// Firestore rules checks. Run with: npm run test:rules (starts the emulator, needs Java).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

const PROJECT = "demo-gym";
const HOST = "127.0.0.1";
const PORT = 8080;
const apps = [];

// Seeds a doc with rules bypassed ("Bearer owner" is the emulator's admin token).
async function seed(path, fields) {
  const body = { fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, { stringValue: v }])) };
  const res = await fetch(`http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  assert.ok(res.ok, await res.text());
}

// A Firestore client signed in as `uid`.
function as(uid) {
  const app = initializeApp({ projectId: PROJECT, apiKey: "test" }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, HOST, PORT, { mockUserToken: { user_id: uid } });
  apps.push(app);
  return db;
}

const intake = {
  age: 25,
  gender: "male",
  heightCm: 180,
  goal: "strength",
  targetWeightKg: null,
  notes: "",
  experience: "beginner",
  daysPerWeek: 4,
  injuries: "aucune",
};

// Same batch the intake form sends.
async function requestJoin(db, uid, coachId, { withPointer = true } = {}) {
  const relRef = doc(collection(db, "relationships"));
  const metricRef = doc(collection(db, "students", uid, "bodyMetrics"));
  const batch = writeBatch(db);
  batch.set(metricRef, { date: serverTimestamp(), weightKg: 80, bodyFatPct: 18, skeletalMuscleKg: 35, bmi: 24.7, printout: "" });
  batch.set(relRef, {
    coachId,
    studentId: uid,
    coachName: "Coach",
    studentName: "Student",
    studentPhotoURL: null,
    status: "pending",
    intake,
    bodyMetricId: metricRef.id,
    requestedAt: serverTimestamp(),
  });
  if (withPointer) batch.set(doc(db, "students", uid), { currentRelationshipId: relRef.id });
  await batch.commit();
  return relRef.id;
}

const s1 = as("s1");
const s2 = as("s2");
let firstRequest;

before(async () => {
  await seed("users/s1", { role: "student" });
  await seed("users/s2", { role: "student" });
  await seed("coaches/c1", { status: "approved" });
  await seed("coaches/c2", { status: "approved" });
  await seed("coaches/c3", { status: "pending" });
});

after(() => Promise.all(apps.map(deleteApp)));

test("a student can request an approved coach", async () => {
  firstRequest = await requestJoin(s1, "s1", "c1");
});

test("a second request while one is pending is refused", async () => {
  await assert.rejects(requestJoin(s1, "s1", "c2"), /permission/i);
});

test("cancelling frees the student to request another coach", async () => {
  await updateDoc(doc(s1, "relationships", firstRequest), { status: "cancelled" });
  await requestJoin(s1, "s1", "c2");
});

test("a request to a coach who is not approved is refused", async () => {
  await assert.rejects(requestJoin(s2, "s2", "c3"), /permission/i);
});

test("a request without the one-coach pointer is refused", async () => {
  await assert.rejects(requestJoin(s2, "s2", "c1", { withPointer: false }), /permission/i);
});

test("other students cannot read someone's request", async () => {
  await assert.rejects(getDoc(doc(s2, "relationships", firstRequest)), /permission/i);
});
