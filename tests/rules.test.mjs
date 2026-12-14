// Firestore rules checks. Run with: npm run test:rules (starts the emulator, needs Java).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import {
  Timestamp,
  addDoc,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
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
  return { relId: relRef.id, metricId: metricRef.id };
}

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days) => Timestamp.fromMillis(Date.now() + days * DAY);

const s1 = as("s1");
const s2 = as("s2");
const c1 = as("c1");
const c2 = as("c2");
let firstRequest;
let secondRequest;
let thirdRequest;
let publishedWeek;

before(async () => {
  await seed("users/s1", { role: "student" });
  await seed("users/s2", { role: "student" });
  await seed("coaches/c1", { status: "approved" });
  await seed("coaches/c2", { status: "approved" });
  await seed("coaches/c3", { status: "pending" });
});

after(() => Promise.all(apps.map(deleteApp)));

test("a student can request an approved coach", async () => {
  ({ relId: firstRequest } = await requestJoin(s1, "s1", "c1"));
});

test("a second request while one is pending is refused", async () => {
  await assert.rejects(requestJoin(s1, "s1", "c2"), /permission/i);
});

test("cancelling frees the student to request another coach", async () => {
  await updateDoc(doc(s1, "relationships", firstRequest), { status: "cancelled" });
  secondRequest = await requestJoin(s1, "s1", "c2");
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

// Part 5: accept, payments, leaving.

test("the requested coach can read the student's InBody entry, another coach cannot", async () => {
  await getDoc(doc(c2, "students", "s1", "bodyMetrics", secondRequest.metricId));
  await assert.rejects(getDoc(doc(c1, "students", "s1", "bodyMetrics", secondRequest.metricId)), /permission/i);
});

test("another coach cannot accept the request", async () => {
  const accept = { status: "active", acceptedAt: serverTimestamp(), paidUntil: inDays(30) };
  await assert.rejects(updateDoc(doc(c1, "relationships", secondRequest.relId), accept), /permission/i);
});

test("the coach accepts with the first month paid", async () => {
  await updateDoc(doc(c2, "relationships", secondRequest.relId), { status: "active", acceptedAt: serverTimestamp(), paidUntil: inDays(30) });
});

test("mark as paid moves forward but not more than ~3 months ahead", async () => {
  await updateDoc(doc(c2, "relationships", secondRequest.relId), { paidUntil: inDays(60) });
  await assert.rejects(updateDoc(doc(c2, "relationships", secondRequest.relId), { paidUntil: inDays(200) }), /permission/i);
  await assert.rejects(updateDoc(doc(c2, "relationships", secondRequest.relId), { paidUntil: inDays(10) }), /permission/i);
});

test("the student cannot mark themselves as paid", async () => {
  await assert.rejects(updateDoc(doc(s1, "relationships", secondRequest.relId), { paidUntil: inDays(90) }), /permission/i);
});

test("the student leaves and can then request another coach", async () => {
  await updateDoc(doc(s1, "relationships", secondRequest.relId), { status: "ended", endedAt: serverTimestamp(), endedBy: "student" });
  thirdRequest = await requestJoin(s1, "s1", "c1");
});

// Part 7: programs.

test("only the student's coach writes programs, and students only see published weeks", async () => {
  await updateDoc(doc(c1, "relationships", thirdRequest.relId), { status: "active", acceptedAt: serverTimestamp(), paidUntil: inDays(30) });
  const week = {
    relationshipId: thirdRequest.relId,
    coachId: "c1",
    studentId: "s1",
    weekStart: "2026-12-14",
    status: "draft",
    days: Array.from({ length: 7 }, () => ({ name: "", exercises: [] })),
    updatedAt: serverTimestamp(),
  };
  const ref = doc(collection(c1, "programs"));
  await setDoc(ref, week);

  await assert.rejects(setDoc(doc(collection(c2, "programs")), { ...week, coachId: "c2" }), /permission/i);
  await assert.rejects(getDoc(doc(s1, "programs", ref.id)), /permission/i);
  await assert.rejects(updateDoc(ref, { studentId: "s2", updatedAt: serverTimestamp() }), /permission/i);

  await updateDoc(ref, { status: "published", publishedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await getDoc(doc(s1, "programs", ref.id));
  await assert.rejects(deleteDoc(ref), /permission/i);
  publishedWeek = ref.id;
});

// Part 8: logs.

test("the student logs weights, the coach reads them, nobody else can", async () => {
  const log = { sets: { "set-1": { weightKg: 60, done: true } }, completed: false, updatedAt: serverTimestamp() };
  await setDoc(doc(s1, "programs", publishedWeek, "logs", "0"), log);
  await getDoc(doc(c1, "programs", publishedWeek, "logs", "0"));
  await assert.rejects(setDoc(doc(c1, "programs", publishedWeek, "logs", "1"), log), /permission/i);
  await assert.rejects(setDoc(doc(s2, "programs", publishedWeek, "logs", "1"), log), /permission/i);
  await assert.rejects(getDoc(doc(s2, "programs", publishedWeek, "logs", "0")), /permission/i);
  await assert.rejects(setDoc(doc(s1, "programs", publishedWeek, "logs", "9"), log), /permission/i);
});

// Progress dashboard: the same queries the charts run.

test("the student adds a measurement; they and their coach can chart it, another coach cannot", async () => {
  const metric = { date: serverTimestamp(), weightKg: 81.5, bodyFatPct: 17, skeletalMuscleKg: 36, bmi: 25.2, printout: "" };
  await addDoc(collection(s1, "students", "s1", "bodyMetrics"), metric);
  const metrics = query(collection(c1, "students", "s1", "bodyMetrics"), orderBy("date"));
  assert.ok((await getDocs(metrics)).size >= 2);
  await assert.rejects(getDocs(query(collection(c2, "students", "s1", "bodyMetrics"), orderBy("date"))), /permission/i);

  const studentWeeks = await getDocs(query(collection(s1, "programs"), where("studentId", "==", "s1"), where("status", "==", "published")));
  assert.ok(studentWeeks.docs.some((d) => d.id === publishedWeek));
  const coachWeeks = query(
    collection(c1, "programs"),
    where("coachId", "==", "c1"),
    where("relationshipId", "==", thirdRequest.relId),
    where("status", "==", "published"),
  );
  assert.equal((await getDocs(coachWeeks)).size, 1);
  await getDocs(collection(s1, "programs", publishedWeek, "logs"));
  await getDocs(collection(c1, "programs", publishedWeek, "logs"));
});

// Mon profil: name and photo.

test("a student edits their name and photo, and syncs them to their coach's copy", async () => {
  const photo = "data:image/jpeg;base64,AAAA";
  await updateDoc(doc(s1, "users", "s1"), { displayName: "Yassine M.", photoURL: photo });
  await updateDoc(doc(s1, "users", "s1"), { displayName: "Yassine M.", photoURL: null });
  await assert.rejects(updateDoc(doc(s1, "users", "s1"), { displayName: "Y" }), /permission/i);
  await assert.rejects(updateDoc(doc(s1, "users", "s1"), { displayName: "Yassine", photoURL: "http://evil.example/x.png" }), /permission/i);

  await updateDoc(doc(s1, "relationships", thirdRequest.relId), { studentName: "Yassine M.", studentPhotoURL: photo });
  await assert.rejects(updateDoc(doc(s1, "relationships", thirdRequest.relId), { coachName: "Someone else" }), /permission/i);
  await assert.rejects(updateDoc(doc(s2, "relationships", thirdRequest.relId), { studentName: "Not me" }), /permission/i);
});

// Part 6: custom exercises.

test("a coach's custom exercises are private to them", async () => {
  await seed("users/c1", { role: "coach" });
  const ref = doc(collection(c1, "customExercises"));
  const exercise = { coachId: "c1", name: "Hip thrust machine", muscle: "glutes", link: "", createdAt: serverTimestamp() };
  await setDoc(ref, exercise);
  await getDoc(ref);
  await assert.rejects(getDoc(doc(c2, "customExercises", ref.id)), /permission/i);
  await assert.rejects(setDoc(doc(collection(s1, "customExercises")), { ...exercise, coachId: "s1" }), /permission/i);
  await assert.rejects(setDoc(doc(collection(c1, "customExercises")), { ...exercise, link: "javascript:alert(1)" }), /permission/i);
});

// Part 9: approved coaches edit their profile.

test("approved coaches edit live, but a new price goes back to review", async () => {
  await seed("users/c5", { role: "coach" });
  await seed("users/a1", { role: "admin" });
  const c5 = as("c5");
  const admin = as("a1");
  const profile = {
    displayName: "Coach Five",
    photo: "data:image/jpeg;base64,AAAA",
    bio: "Twenty characters or more of bio.",
    specialties: ["strength"],
    priceTND: 100,
    socialLink: "",
    status: "pending",
    submittedAt: serverTimestamp(),
  };
  const submit = (fields, details) => {
    const batch = writeBatch(c5);
    batch.set(doc(c5, "coaches", "c5"), { ...profile, ...fields, submittedAt: serverTimestamp() });
    if (details) batch.set(doc(c5, "coachPrivate", "c5"), details);
    return batch.commit();
  };

  await submit({}, { phone: "12345678", certificateLink: "" });
  await updateDoc(doc(admin, "coaches", "c5"), { status: "approved", reviewedAt: serverTimestamp() });

  await submit({ status: "approved", bio: "A new bio, still long enough." });
  await assert.rejects(submit({ status: "approved", priceTND: 150 }), /permission/i);
  await submit({ status: "pending", priceTND: 150 });

  // Private details only change together with a profile write.
  await assert.rejects(setDoc(doc(c5, "coachPrivate", "c5"), { phone: "87654321", certificateLink: "" }), /permission/i);
});

test("a suspended coach cannot accept requests", async () => {
  const { relId } = await requestJoin(s2, "s2", "c2");
  await seed("coaches/c2", { status: "suspended" });
  const accept = { status: "active", acceptedAt: serverTimestamp(), paidUntil: inDays(30) };
  await assert.rejects(updateDoc(doc(c2, "relationships", relId), accept), /permission/i);
});

// Meals.

test("approved coaches share meals signed with their name; anyone signed in reads them", async () => {
  await seed("coaches/c4", { status: "approved", displayName: "Coach Four" });
  const c4 = as("c4");
  const meal = {
    coachId: "c4",
    coachName: "Coach Four",
    title: "Omelette",
    photo: "data:image/jpeg;base64,AAAA",
    recipe: "3 oeufs",
    calories: 300,
    proteinG: 20,
    mealType: "breakfast",
    timing: "post",
    createdAt: serverTimestamp(),
  };
  const ref = doc(collection(c4, "meals"));
  await setDoc(ref, meal);
  await getDoc(doc(s1, "meals", ref.id));
  await assert.rejects(setDoc(doc(collection(c4, "meals")), { ...meal, coachName: "Someone else" }), /permission/i);
  await assert.rejects(setDoc(doc(collection(c4, "meals")), { ...meal, calories: 12.5 }), /permission/i);
  await assert.rejects(setDoc(doc(collection(s1, "meals")), { ...meal, coachId: "s1" }), /permission/i);
  await assert.rejects(setDoc(doc(collection(c2, "meals")), { ...meal, coachId: "c2" }), /permission/i); // c2 is suspended
  await assert.rejects(deleteDoc(doc(c1, "meals", ref.id)), /permission/i);

  // Favorites are private to the student.
  await setDoc(doc(s1, "users", "s1", "favoriteMeals", ref.id), { createdAt: serverTimestamp() });
  await getDocs(collection(s1, "users", "s1", "favoriteMeals"));
  await assert.rejects(getDocs(collection(s2, "users", "s1", "favoriteMeals")), /permission/i);
  await deleteDoc(doc(s1, "users", "s1", "favoriteMeals", ref.id));
  await deleteDoc(ref);
});
