# Gym Coaching App — v1 Spec (MVP)

A marketplace where **students** find and join **one coach**, and **coaches** build weekly
training programs (Hevy-style) for their students. Payments are cash/hand-to-hand in v1.

---

## 1. Decisions summary

| Area | Decision |
|---|---|
| Platform | Next.js (App Router) + Tailwind, mobile-first, installable **PWA** |
| Backend | Firebase: Auth, Firestore, Storage. Server logic via Next.js Server Actions / Route Handlers using Firebase Admin SDK |
| Roles | **Coach**, **Student**, **Admin**. One role per account, chosen once at sign-up (admin set manually) |
| Auth | Email + password, Google sign-in |
| Languages | **French + Arabic (RTL)** from day one via `/[lang]` routes + JSON dictionaries (Next.js built-in pattern, no i18n library). Default from device language, toggle in settings |
| Currency | **TND**, display only |
| Payments | **No online payment.** Coach marks "paid" manually; access tracked by `paidUntil` date |
| Coach vetting | Admin must **approve** every coach before they can do anything |
| Coach ↔ student | Student has **max 1 coach** (pending counts). Joining = request + intake form → coach accepts |
| Program builder | Week → Days → Exercises → Sets. Exercise library (free-exercise-db) + coach custom exercises |
| Student logging | Student logs **actual weight per set** + ✓. Sees "last time" weight |
| Units | kg only |

---

## 2. Roles & lifecycles

### 2.1 Coach account status
```
draft ──submit──▶ pending ──approve──▶ approved ──suspend──▶ suspended
                     │                                         │
                     └──reject (reason)──▶ rejected ─edit & resubmit─▶ pending
                                                  suspended ──reactivate──▶ approved
```
- **draft / pending / rejected**: coach can only edit their profile. Sees "Account under review" or rejection reason.
- **approved**: full access; listed in the directory (if profile complete).
- **suspended**: hidden from directory, cannot edit programs. Their students keep read-only access to past programs.

### 2.2 Coach ↔ student relationship
```
           request + intake form
(none) ─────────────────────────▶ pending ──decline (optional reason)──▶ declined  (student free again)
                                    │  └──student cancels──▶ cancelled (student free again)
                                    │
                                 accept  →  paidUntil = today + 30d
                                    ▼
                                 active ──student "Leave coach" / coach "Remove"──▶ ended
```
- A student may have **only one** relationship in `pending` or `active` at a time.
- `active` + `paidUntil < today` ⇒ shown as **"Payment due"** (red badge). **Access is NOT locked**; the coach decides to remove.
- Coach **"Mark as paid"** ⇒ `paidUntil = max(paidUntil, today) + 30 days`.
- When `ended`: coach no longer sees the student; student keeps **read-only** access to past programs.

---

## 3. User flows

### 3.1 Sign-up (all)
1. Sign up with email/password or Google.
2. Choose role: **Coach** or **Student** (permanent).
3. Photo: Google photo used automatically if present; otherwise optional upload; fallback = initials avatar.
4. Language: auto (Arabic device → AR, else FR); changeable in settings.

### 3.2 Coach onboarding
1. Fill profile: photo, name, bio, specialty tags (≥1), monthly price (TND), phone (required),
   Instagram/social link (optional), certificate uploads (optional, image/PDF).
2. Submit → status `pending` → "Under review" screen.
3. Admin approves → coach gets full access + personal invite link `/join/{coachSlug}`.

### 3.3 Student joins a coach
- **Discovery:** Directory → coach profile → "Request to join".
- **Invite:** opens `/join/{coachSlug}` → sign up/sign in → lands on that coach's profile.
- Both continue: **intake form** → submit → `pending` ("Waiting for Coach X", can cancel).
- Coach gets in-app badge + email → reviews intake → Accept / Decline.

### 3.4 Coach builds a week
1. Coach home → student card → student page → "New week" (or "Duplicate last week" / "Copy from another student").
2. Week is a **Draft**. Edit days (name or Rest), add exercises from library/custom, add sets.
3. **Publish** → visible to the student. Edits after publishing are visible immediately.

### 3.5 Student trains
1. Student home shows **today's workout**.
2. For each set: sees prescribed reps (+ suggested weight if any) and **"last time: X kg"**, enters weight used, taps ✓.
3. When all sets are done (or manually) → day marked complete. Coach sees completion and logged weights.

### 3.6 Leaving / switching
Student taps "Leave coach" → confirm → `ended` immediately → can request a new coach.

---

## 4. Intake form

| Section | Field | Required |
|---|---|---|
| Basics | Age, gender, height (cm) | ✅ |
| InBody | Weight (kg), body fat %, skeletal muscle mass (kg), BMI | ✅ |
| InBody | Photo of InBody printout | optional |
| Goals | Main goal: lose fat / build muscle / strength / general fitness | ✅ |
| Goals | Target weight | optional |
| Goals | Notes (free text) | optional |
| Training | Experience: beginner / intermediate / advanced | ✅ |
| Training | Days per week available | ✅ |
| Training | Injuries / limitations | ✅ (can be "none") |

InBody values are stored as a **dated body-metrics entry** (not fixed profile fields) so monthly
check-ins and progress charts can be added later without migration.

---

## 5. Program builder

### Structure
```
Week (weekStart date, status: draft | published)
 └─ Day 1..7 — name ("Push") or Rest
     └─ Exercise — order, notes
         └─ Set — type, reps, suggested weight, rest
```
- **Set types:** Warm-up · Normal · Drop set · To failure
- **Reps:** single number or range (8–12)
- **Suggested weight:** optional, kg
- **Rest:** seconds, default 90
- **"+ Add set"** copies the previous set's values.
- Exercises can be **reordered** (drag on desktop, up/down or drag handle on mobile).
- **No supersets, no RPE** in v1 (use notes).

### Exercise library
- Seeded from **free-exercise-db** (~800 exercises: name, muscles, equipment, images). Names stay in English in v1.
- Search + filter by muscle group and equipment.
- **Custom exercises**: name, muscle group, optional image or video link; visible to the creating coach only.

### Reuse
- **Duplicate last week** (most common: progressive overload).
- **Copy from another student** (pick student → pick week).
- Template library is v2.

---

## 6. Firestore data model

```
users/{uid}
  role: "coach" | "student" | "admin"     // admin also via custom claim
  displayName, photoURL, locale: "fr" | "ar", createdAt

coaches/{uid}
  status: "draft" | "pending" | "approved" | "rejected" | "suspended"
  rejectionReason?, slug (unique, for invite link)
  bio, specialties: string[], priceTND: number
  phone, socialLink?, certificateUrls: string[]
  profileComplete: boolean, activeStudentCount: number
  submittedAt?, reviewedAt?, reviewedBy?

students/{uid}
  currentRelationshipId: string | null    // enforces "1 coach" (pending or active)

relationships/{relId}
  coachId, studentId
  status: "pending" | "declined" | "cancelled" | "active" | "ended"
  intake: { age, gender, heightCm, goal, targetWeightKg?, notes?,
            experience, daysPerWeek, injuries, bodyMetricId }
  declineReason?, requestedAt, acceptedAt?, endedAt?, endedBy?: "student" | "coach"
  paidUntil?: Timestamp, lastPaidAt?
  // denormalized for coach cards:
  studentName, studentPhotoURL

students/{uid}/bodyMetrics/{id}
  date, weightKg, bodyFatPct, skeletalMuscleKg, bmi, printoutPhotoUrl?, source: "intake"

exercises/{exerciseId}
  name, primaryMuscles: string[], equipment, images: string[], videoUrl?
  ownerCoachId: null (library) | coachUid (custom)

programs/{weekId}
  relationshipId, coachId, studentId
  weekStart: Timestamp, status: "draft" | "published", publishedAt?, updatedAt
  days: [ { index, name, isRest,
            exercises: [ { key, exerciseId, nameSnapshot, imageSnapshot, notes,
                           sets: [ { key, type, repsMin, repsMax, weightKg?, restSec } ] } ] } ]

programs/{weekId}/logs/{dayIndex}           // written by student only
  sets: { [setKey]: { weightKg, done, at } }
  completed: boolean, completedAt?

students/{uid}/exerciseHistory/{exerciseId} // powers "last time: X kg"
  lastWeights: number[], lastDate
```

**Why this shape:** a whole week is one document → one read for the student, one write when the
coach saves. Logs are a subcollection so student writes never conflict with coach edits.
`nameSnapshot` keeps old programs readable if a custom exercise is renamed/deleted.

### Enforcement (server actions + security rules)
- **Request to join, accept, decline, leave, remove, mark paid, approve coach**: Server Actions
  using the Admin SDK in a **transaction** (check `students/{uid}.currentRelationshipId`, update
  relationship + student + coach counts atomically).
- Security rules (summary):
  - `coaches`: public read only if `status == approved && profileComplete`; owner can edit profile
    fields but **not** `status` / review fields.
  - `relationships`: readable by its coach and student; client writes denied (server only).
  - `programs`: coach of an `active` relationship can write; student can read only `published`.
  - `logs`: student of the program can write; coach can read.
  - `exercises`: library read for all signed-in; custom read/write by owner only.
  - Admin (custom claim) can read/write coach status.

---

## 7. Notifications (v1)
- **In-app:** coach "Requests" badge; student status screen (pending/declined).
- **Email** (Resend or Firebase "Trigger Email" extension):
  - Coach: new join request.
  - Student: request accepted / declined.
  - Coach: account approved / rejected.

---

## 8. Screens

### Public
- Landing (marketing) · Sign in / Sign up · Role choice · `/join/{slug}` invite entry

### Coach
- Onboarding / profile edit · "Under review" / "Rejected" screen
- **Home**: student cards grid (photo/initials, name, ✅ Active / 🔴 Payment due, this week ✓ count), Requests tab with badge, "Copy invite link"
- Request detail (intake form view) → Accept / Decline
- **Student page**: intake + body metrics, payment status + "Mark as paid", weeks list, logged weights, "Remove student"
- **Week builder** (draft/publish, duplicate, copy from student)
- Exercise picker (search/filter) · Custom exercise create/edit

### Student
- **Home (no coach)**: coach directory (cards: photo, name, bio, tags, price TND, student count)
- Coach profile → Request to join → **Intake form**
- **Home (pending)**: "Waiting for Coach X" + cancel
- **Home (active)**: today's workout, week overview, "My coach" card
- Workout day view (log weight per set, ✓)
- Past weeks (read-only) · Leave coach

### Admin
- Pending coaches → coach review (profile, phone, social, certificates) → Approve / Reject with reason
- All coaches → Suspend / Reactivate

### Shared
- Settings: language FR/AR, photo, name, sign out

---

## 9. i18n & RTL rules
- `app/[lang]` routes with `fr.json` / `ar.json` dictionaries; `proxy.ts` picks the locale (cookie, then browser language); `<html dir="rtl">` for Arabic.
- Use **logical Tailwind classes only** (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`).
- Icons with direction (arrows, chevrons) flip in RTL.
- Numbers/prices formatted with `Intl.NumberFormat` (`TND`).
- User-generated content (bios, notes) displayed as typed; use `dir="auto"` on those elements.

---

## 10. Build order (milestones)

1. **Foundation** — Next.js + Tailwind + PWA manifest, next-intl (FR/AR, RTL), Firebase setup, auth (email + Google), role choice, settings.
2. **Coach onboarding + Admin** — coach profile, Storage uploads, submit for review, admin approve/reject/suspend, emails.
3. **Directory + join flow** — coach directory & profile, invite link, intake form, requests tab, accept/decline, 1-coach enforcement, leave/remove.
4. **Coach home + payment tracking** — student cards, student page, mark as paid, due badge.
5. **Exercise library** — seed free-exercise-db, search/filter, custom exercises.
6. **Program builder** — week editor, sets, reorder, draft/publish, duplicate week, copy from student.
7. **Student training** — today's workout, weight logging, "last time", day completion, past weeks; coach view of logs.
8. **Polish** — empty states, loading/offline messaging, security rules tests, Arabic review.

---

## 11. Out of scope for v1 (backlog)
- Online payments (Stripe Connect / local gateway), platform commission
- Monthly InBody check-ins + progress charts
- Logging reps, RPE, supersets, rest timer
- Program templates library
- Chat between coach and student
- Reviews / ratings for coaches
- Push notifications, full offline mode
- Translated exercise names
- Coach student cap, admin dashboard analytics
