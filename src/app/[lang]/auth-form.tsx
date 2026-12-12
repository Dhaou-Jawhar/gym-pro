"use client";

import { useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { firebase } from "@/lib/firebase";
import { USERNAME_PATTERN } from "@/lib/username";
import { Brackets } from "./brackets";
import type { Dictionary } from "./dictionaries";

type Mode = "signin" | "signup" | "reset";

async function signIn(identifier: string, password: string) {
  const { auth } = firebase();
  if (identifier.includes("@")) return signInWithEmailAndPassword(auth, identifier, password);

  // Username: the server resolves it so emails are never exposed to the browser.
  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: identifier, password }),
  });
  // A server error (e.g. missing admin credentials) has no JSON body.
  const { token, error } = await res.json().catch(() => ({}));
  if (!token) {
    throw { code: error === "tooMany" ? "auth/too-many-requests" : error === "invalid" ? "auth/invalid-credential" : "unknown" };
  }
  return signInWithCustomToken(auth, token);
}

async function signUp(username: string, email: string, password: string) {
  const { auth, db } = firebase();
  if (!USERNAME_PATTERN.test(username)) throw { code: "username-invalid" };
  const ref = doc(db, "usernames", username.toLowerCase());
  if ((await getDoc(ref)).exists()) throw { code: "username-taken" };

  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await setDoc(ref, { uid: user.uid });
  } catch {
    // Someone took the name between the check and now: don't leave an account without a username.
    await user.delete();
    throw { code: "username-taken" };
  }
  await updateProfile(user, { displayName: username });
}

export function AuthForm({ initialMode, t }: { initialMode: "signin" | "signup"; t: Dictionary["auth"] }) {
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const messages: Record<string, string> = {
    "auth/invalid-credential": t.errors.invalid,
    "auth/email-already-in-use": t.errors.emailInUse,
    "auth/weak-password": t.errors.weakPassword,
    "auth/too-many-requests": t.errors.tooMany,
    "username-invalid": t.errors.usernameInvalid,
    "username-taken": t.errors.usernameTaken,
  };

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setResetSent(false);
  }

  async function run(action: () => Promise<unknown>, onDone = () => router.replace(`/${lang}/home`)) {
    setError(null);
    setBusy(true);
    try {
      await action();
      onDone();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (!messages[code]) console.error(err);
      if (code !== "auth/popup-closed-by-user") setError(messages[code] ?? t.errors.generic);
    }
    setBusy(false);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name)).trim();
    const password = String(form.get("password"));
    run(() => (mode === "signin" ? signIn(value("identifier"), password) : signUp(value("username"), value("email"), password)));
  }

  function onReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    run(() => sendPasswordResetEmail(firebase().auth, email), () => setResetSent(true));
  }

  // shortcut: popup sign-in can fail inside an installed iOS PWA, switch to signInWithRedirect if users hit it.
  const google = () => run(() => signInWithPopup(firebase().auth, new GoogleAuthProvider()));

  const alert = error && (
    <p role="alert" className="rounded-md bg-plate-red/10 px-3 py-2 text-plate-red">
      {error}
    </p>
  );
  const link = "self-start link";

  if (mode === "reset") {
    return (
      <section className="flex flex-col gap-6 pt-6">
        <div>
          <h1 className="text-3xl title">{t.resetTitle}</h1>
          <p className="mt-2 text-muted">{t.resetHint}</p>
        </div>
        {resetSent ? (
          <p role="status" className="rounded-md bg-plate-green/10 px-3 py-2">
            {t.resetSent}
          </p>
        ) : (
          <form onSubmit={onReset} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 font-medium">
              {t.email}
              <input name="email" type="email" required autoComplete="email" dir="ltr" className="field" />
            </label>
            {alert}
            <button type="submit" disabled={busy} className="btn-primary">
              {t.resetSend}
            </button>
          </form>
        )}
        <button type="button" onClick={() => switchMode("signin")} className={link}>
          {t.back}
        </button>
      </section>
    );
  }

  return (
    <section className="surface relative mt-2 flex flex-col gap-6 p-6 pt-8">
      <Brackets />
      <h1 className="sr-only">{mode === "signin" ? t.loginTitle : t.signupTitle}</h1>

      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg bg-black/40 p-1">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`rounded-md py-2.5 font-semibold focus-visible:outline-2 focus-visible:outline-brand ${
              mode === m ? "bg-brand/15 text-brand-light ring-1 ring-brand/40" : "text-muted hover:text-fg"
            }`}
          >
            {m === "signin" ? t.loginTitle : t.signupTitle}
          </button>
        ))}
      </div>

      {/* key resets the inputs when switching tabs */}
      <form key={mode} onSubmit={onSubmit} className="flex flex-col gap-4">
        {mode === "signin" ? (
          <label className="flex flex-col gap-1.5 font-medium">
            {t.identifier}
            <input name="identifier" required autoComplete="username" dir="ltr" className="field" />
          </label>
        ) : (
          <>
            <label className="flex flex-col gap-1.5 font-medium">
              {t.username}
              <input name="username" required autoComplete="username" dir="ltr" className="field" />
              <span className="text-sm font-normal text-muted">{t.usernameHint}</span>
            </label>
            <label className="flex flex-col gap-1.5 font-medium">
              {t.email}
              <input name="email" type="email" required autoComplete="email" dir="ltr" className="field" />
            </label>
          </>
        )}
        <label className="flex flex-col gap-1.5 font-medium">
          {t.password}
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            dir="ltr"
            className="field"
          />
          {mode === "signup" && <span className="text-sm font-normal text-muted">{t.passwordHint}</span>}
        </label>
        {mode === "signin" && (
          <button type="button" onClick={() => switchMode("reset")} className={`${link} text-sm`}>
            {t.forgot}
          </button>
        )}

        {alert}

        <button type="submit" disabled={busy} className="btn-primary">
          {mode === "signin" ? t.login : t.signup}
        </button>
      </form>

      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-fg/15" />
        {t.or}
        <span className="h-px flex-1 bg-fg/15" />
      </div>

      <button type="button" onClick={google} disabled={busy} className="btn-secondary">
        {t.google}
      </button>
    </section>
  );
}
