import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "firebase/auth";
import { getFirebase } from "./firebase";

const AccountContext = createContext<{ user: User | null; ready: boolean }>({
  user: null,
  ready: false,
});
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    void (async () => {
      const { auth } = await getFirebase();
      const { onAuthStateChanged } = await import("firebase/auth");
      if (disposed) return;
      stop = onAuthStateChanged(auth, (value) => {
        setUser(value);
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
  return <AccountContext.Provider value={{ user, ready }}>{children}</AccountContext.Provider>;
}
export const useAccount = () => useContext(AccountContext);
