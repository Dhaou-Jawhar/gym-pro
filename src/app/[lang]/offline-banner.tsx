"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  addEventListener("online", onChange);
  addEventListener("offline", onChange);
  return () => {
    removeEventListener("online", onChange);
    removeEventListener("offline", onChange);
  };
}

// Gyms often have poor signal; saves wait until the connection is back.
export function OfflineBanner({ message }: { message: string }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <p role="status" className="sticky top-0 z-40 bg-plate-yellow px-4 py-2 text-center text-sm font-medium text-graphite">
      {message}
    </p>
  );
}
