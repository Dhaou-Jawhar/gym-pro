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

## Next

### 4. Join request + intake form
A student asks to join one coach.
- "Request to join" opens the intake form (basics, InBody, goals, training context, optional InBody photo).
- Creates `relationships/{id}` = pending and stores the InBody values as a dated `bodyMetrics` entry.
- **One coach only:** `students/{uid}.currentRelationshipId` must be empty; enforced in Firestore rules, not just the UI.
- Student home while pending: "Waiting for Coach X" + cancel request.
- **Done when:** a second request is refused by the rules; cancelling frees the student.

### 5. Coach accepts students + payment tracking
- Coach home: "Requests" tab with badge → view intake → Accept / Decline (optional reason).
- Accept sets `paidUntil = today + 30 days`.
- Coach home: student cards with ✅ Active / 🔴 Payment due; student page with intake, body metrics, "Mark as paid" (+30 days), "Remove student".
- Student: "Leave coach" (immediate). Declined/left students can request another coach.
- **Done when:** the full join → accept → mark paid → leave cycle works with two accounts.

### 6. Exercise library
- Ship the free-exercise-db list (~800 exercises) as a static JSON file; search + filter by muscle and equipment in the browser. No database seeding needed.
- Coaches create custom exercises (name, muscle, optional image/video link), visible only to them.
- **Done when:** search finds "bench press" in under a second on a phone; a custom exercise shows only for its coach.

### 7. Program builder (coach)
- Week → days (named or rest) → exercises → sets (type, reps or range, suggested kg, rest, notes).
- "+ Add set" copies the previous set; reorder exercises.
- Draft → Publish; duplicate last week; copy a week from another student.
- **Done when:** a coach builds and publishes a 4-day week on a phone; the student can't see drafts.

### 8. Student training + weight logging
- Student home: today's workout, week overview, "My coach" card.
- Per set: prescribed reps, "last time: X kg", enter weight used, ✓. Day completes when all sets are done.
- Coach sees completion and logged weights on the student page; past weeks are read-only.
- **Done when:** a logged weight shows up as "last time" the next week and on the coach's student page.

### 9. Polish + launch
- Approved coaches can edit their profile (decide: re-review or not).
- PNG app icons (iPhone home screen), empty states, offline message.
- Firestore rules tests with the emulator.
- Arabic copy review by a native speaker.
- Deploy (Vercel), add the domain to Firebase authorized domains.

---

## Later (not in v1)
Online payments, monthly InBody check-ins + charts, reps/RPE logging, supersets, rest timer, templates,
chat, reviews, push notifications, emails, translated exercise names.
