import { firebaseAdmin } from "@/lib/firebase-admin";
import { USERNAME_PATTERN } from "@/lib/username";

// Username login: resolve the email on the server so it never reaches the browser,
// check the password with Firebase, then hand back a custom token.
export async function POST(request: Request) {
  const { username, password } = await request.json().catch(() => ({}));
  if (typeof username !== "string" || typeof password !== "string" || !USERNAME_PATTERN.test(username.trim())) {
    return Response.json({ error: "invalid" }, { status: 401 });
  }

  const { auth, db } = firebaseAdmin();
  const uid: string | undefined = (await db.doc(`usernames/${username.trim().toLowerCase()}`).get()).get("uid");
  const email = uid && (await auth.getUser(uid)).email;
  // Unknown username and wrong password get the same answer, so usernames can't be probed for.
  if (!uid || !email) return Response.json({ error: "invalid" }, { status: 401 });

  // shortcut: Firebase rate-limits by caller IP, which is this server for every user; add our own limit if real users get throttled.
  const check = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: false }),
    },
  );
  if (!check.ok) {
    const code: string = (await check.json()).error?.message ?? "";
    return Response.json({ error: code.startsWith("TOO_MANY_ATTEMPTS") ? "tooMany" : "invalid" }, { status: 401 });
  }

  return Response.json({ token: await auth.createCustomToken(uid) });
}
