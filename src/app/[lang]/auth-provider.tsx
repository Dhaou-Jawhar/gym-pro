"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, onSnapshot, type Timestamp } from "firebase/firestore";
import { firebase } from "@/lib/firebase";

export type Profile = {
  role: "coach" | "student" | "admin"; // admin is only ever set by hand in the Firestore console
  displayName: string;
  photoURL: string | null;
  locale: string;
  createdAt?: Timestamp;
};

// profile is null until the user has picked a role.
type AuthState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; user: User; profile: Profile | null };

const AuthContext = createContext<AuthState>({ status: "loading" });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    const { auth, db } = firebase();
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile();
      if (!user) {
        setState({ status: "signedOut" });
        return;
      }
      setState({ status: "loading" });
      stopProfile = onSnapshot(doc(db, "users", user.uid), (snap) =>
        setState({ status: "signedIn", user, profile: snap.exists() ? (snap.data() as Profile) : null }),
      );
    });
    return () => {
      stopProfile();
      stopAuth();
    };
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export const useAuth = () => use(AuthContext);

// Full navigation, so protected pages don't first bounce to the login screen.
export async function logOut(lang: string) {
  await signOut(firebase().auth);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a router push would race the page's redirect to /login
  location.assign(`/${lang}`);
}
