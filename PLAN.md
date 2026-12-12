# Gym Pro — Build Plan

What we build, in order. Each part is small enough to build, check and commit on its own.
Product details live in [SPEC.md](SPEC.md); this file tracks the order and what "done" means.

Decisions made since the spec: no Firebase Storage (photos are small JPEGs in Firestore, certificates
are links), in-app notifications only (no emails yet), login by username or email, admin = `role: "admin"`
set by hand in the Firestore console, no i18n library (`/[lang]` + JSON dictionaries).

---

## Done

- [x] **1. Foundation** — Next.js 16, FR/AR with RTL, PWA manifest, Firebase auth, role choice, settings.
- [x] **2. Coach onboarding + admin** — coach profile form, pending/rejected/suspended/approved screens,
      admin approve/reject/suspend/reactivate, Firestore rules.
- [x] **Login rework** — tabs, username or email, Google, reset link.
- [x] **3. Coach directory** — approved coaches as cards on the student home, public profile page
      `/[lang]/coach/{uid}` (also the invite link, opens signed out), "Copy invite link" on coach home.
      Phone + certificate moved to `coachPrivate/{uid}` (coach + admin only) since profiles are now public.

---

- [x] **4. Join request + intake form** — "Request to join" on the coach profile (signed-out visitors
      sign up and come back), intake form → `relationships/{id}` pending + dated `bodyMetrics` entry,
      BMI computed from weight/height. One coach at a time enforced in rules (latest request must be
      closed). Student home shows the pending request with cancel. `npm run test:rules` covers it.

- [x] **5. Accept students + payment tracking** — coach home lists requests (badge) and students
      (paid / overdue); `/[lang]/student/{relId}` shows intake + InBody with Accept / Decline (reason),
      "Mark as paid" (+30 days, max ~3 months ahead) and Remove. Students see declines and can leave.
      Rules tests cover accept, payments, leaving and suspended coaches.

- [x] **6. Exercise library** — 880 exercises from free-exercise-db (Unlicense, pinned commit) in
      `src/data/exercises.json` (127 KB, loaded on demand, images from jsDelivr); `/[lang]/exercises` for
      coaches with search (every word, any order), muscle + equipment filters, custom exercises
      (`customExercises`, private to the coach). `ExerciseLibrary` takes `onPick` for the program builder.

- [x] **7. Program builder** — `programs/{id}` = one week (7 days, no exercises = rest). Student page
      lists weeks with New / Duplicate last / Copy from another student; `/[lang]/program/{id}` edits
      days, exercises (library picker), sets (type, reps "10" or "8-12", kg, rest), notes, order;
      Save / Publish, unsaved-changes warning, delete drafts. Rules: approved coach of an active
      relationship writes; students read published weeks only.

- [x] **8. Student training + weight logging** — student home opens this week on today's tab
      (week picker for others); per set: reps, type, suggested kg, weight used, ✓; day completes when all
      sets are done. Logs in `programs/{id}/logs/{day}`; "last time" read from the previous week's logs.
      Coach's week editor shows "Réalisé : …" per exercise and completed sessions.

## Next

### 9. Polish + launch
- Approved coaches can edit their profile (decide: re-review or not).
- Student count on coach cards (needs a counter coaches can't fake, e.g. a server-side update).
- PNG app icons (iPhone home screen), empty states, offline message.
- Firestore rules tests with the emulator.
- Arabic copy review by a native speaker.
- Deploy (Vercel), add the domain to Firebase authorized domains.

---

## Later (not in v1)
Online payments, monthly InBody check-ins + charts, reps/RPE logging, supersets, rest timer, templates,
chat, reviews, push notifications, emails, translated exercise names.
