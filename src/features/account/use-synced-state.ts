import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import type { ZodType } from "zod";
import { getFirebase } from "./firebase";
import { useAccount } from "./provider";

// Each feature owns one small document; never overwrite another feature's progress.
export function useSyncedState<T>(name: string, schema: ZodType<T>, initial: T) {
  const { user, ready } = useAccount();
  const initialRef = useRef(initial);
  const [value, setValue] = useState(initial);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const persisted = useRef("");
  const owner = useRef<string | null>(null);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!ready) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    setLoaded(false);
    setError("");
    persisted.current = "";
    if (owner.current !== null && owner.current !== uid) setValue(initialRef.current);
    owner.current = uid;
    if (!uid) {
      setLoaded(true);
      return;
    }
    void (async () => {
      const { db } = await getFirebase();
      const { doc, onSnapshot } = await import("firebase/firestore");
      if (disposed) return;
      unsubscribe = onSnapshot(
        doc(db, "users", uid, "state", name),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (disposed) return;
          if (snapshot.exists()) {
            const parsed = schema.safeParse(snapshot.data());
            if (!parsed.success) {
              setError("Saved data could not be opened.");
              return;
            }
            persisted.current = JSON.stringify(parsed.data);
            setValue(parsed.data);
          }
          setLoaded(true);
          setError("");
          setSaving(snapshot.metadata.hasPendingWrites);
        },
        () => {
          if (!disposed) {
            setError("Your changes are not syncing. Check your connection or Firebase setup.");
            setLoaded(false);
          }
        },
      );
    })().catch(() => {
      if (!disposed) setError("Your saved data could not be reached.");
    });
    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [uid, ready, name, schema]);

  useEffect(() => {
    if (!uid || !loaded) return;
    const serialized = JSON.stringify(value);
    if (serialized === persisted.current) return;
    let disposed = false;
    setSaving(true);
    const timeout = window.setTimeout(() => {
      void (async () => {
        const parsed = schema.parse(value);
        const { db } = await getFirebase();
        const { doc, setDoc } = await import("firebase/firestore");
        await setDoc(doc(db, "users", uid, "state", name), JSON.parse(JSON.stringify(parsed)));
        if (!disposed) {
          persisted.current = serialized;
          setSaving(false);
          setError("");
        }
      })().catch(() => {
        if (!disposed) {
          setSaving(false);
          setError("Your changes could not be saved.");
        }
      });
    }, 500);
    return () => {
      disposed = true;
      window.clearTimeout(timeout);
    };
  }, [value, uid, loaded, name, schema]);

  const update = useCallback((next: SetStateAction<T>) => setValue(next), []);
  return [value, update, { loaded, error, saving }] as const;
}
