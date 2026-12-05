import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "firebase/auth";
import { getFirebase } from "./firebase";

const AccountContext = createContext<{ user: User | null; ready: boolean; emailVerified: boolean }>({
  user: null,
  ready: false,
  emailVerified: false,
});
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    void (async () => {
      const { auth } = await getFirebase();
      const { onIdTokenChanged } = await import("firebase/auth");
      if (disposed) return;
      stop = onIdTokenChanged(auth, (value) => {
        setUser(value);
        setEmailVerified(value?.emailVerified ?? false);
        setReady(true);
      });
    })().catch(() => {
      if (!disposed) setReady(true);
    });
    return () => {
      disposed = true;
      stop?.();
    };
  }, []);
  return <AccountContext.Provider value={{ user, ready, emailVerified }}>{children}</AccountContext.Provider>;
}
export const useAccount = () => useContext(AccountContext);
