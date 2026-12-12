# Gym Pro

Coaching app for Tunisia: students find a coach and join them, coaches build weekly programs,
students log their weights at the gym. French and Arabic (RTL), installable on phones (PWA).

- What the app does and why: [SPEC.md](SPEC.md)
- What's built and what's next: [PLAN.md](PLAN.md)

## Stack

Next.js 16 (App Router, Cache Components) · Tailwind CSS 4 · Firebase Auth + Firestore · no other runtime services.

## Setup

1. **Install**

   ```bash
   npm install
   ```

2. **Firebase project** (console.firebase.google.com)
   - Authentication → enable **Email/Password** and **Google**.
   - Firestore → create the database.
   - Project settings → Your apps → add a **Web app** (gives the `NEXT_PUBLIC_*` values).
   - Project settings → Service accounts → **Generate new private key** (needed for username login only).

3. **Environment**: copy `.env.example` to `.env.local` and fill it in. Keep the private key in double quotes, `\n` included.

4. **Security rules**: edit `.firebaserc` if your project id differs, then:

   ```bash
   npx firebase deploy --only firestore:rules
   ```

5. **Run**

   ```bash
   npm run dev
   ```

## Admin

There is no admin sign-up. In the Firestore console, set `role` to `admin` (lowercase) on your own
`users/{uid}` document. Your home page then shows coach profiles to approve, reject or suspend.

## Tests

Firestore rules are tested against the emulator (needs Java 11+, 21+ soon):

```bash
npm run test:rules
```

On Windows the emulator's Java process can stay running afterwards; stop it if the next run says the port is taken.

## Deploying

Any Next.js host works (Vercel is the simplest). Set the same variables as `.env.local` on the host,
and add the site's domain in Firebase → Authentication → Settings → Authorized domains.
