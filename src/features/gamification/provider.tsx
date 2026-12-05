import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/features/account/provider";
import { getFirebase } from "@/features/account/firebase";
import { recipeSchema, type Recipe } from "@/features/cooking/contracts";
import { emptyStats, statsSchema, type Stats } from "./contracts";
import { rewardCooking } from "./rewards.functions";
import { activateOwnerRank } from "./owner.functions";

type SavedDish = { id: string; recipe: Recipe };
type RewardInput = { action: "search"; eventId: string } | { action: "save" | "explore"; recipe: Recipe };
const Context = createContext<{ stats: Stats; owner: boolean; loaded: boolean; dishes: SavedDish[]; error: string; award: (input: RewardInput) => Promise<boolean> }>({ stats: emptyStats, owner: false, loaded: false, dishes: [], error: "", award: async () => false });
export function GamificationProvider({ children }: { children: ReactNode }) {
  const { user, ready, emailVerified } = useAccount();
  const [data, setData] = useState({ uid: "", stats: emptyStats, owner: false, loaded: false, dishes: [] as SavedDish[] });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const reward = useServerFn(rewardCooking);
  const activateOwner = useServerFn(activateOwnerRank);
  const uid = user?.uid ?? "";
  useEffect(() => {
    setError(""); setNotice("");
    if (!ready || !uid) return;
    let disposed = false;
    const stops: Array<() => void> = [];
    void (async () => {
      const { db } = await getFirebase();
      const { doc, collection, onSnapshot } = await import("firebase/firestore");
      if (disposed) return;
      setData({ uid, stats: emptyStats, owner: false, loaded: false, dishes: [] });
      const failed = () => { if (!disposed) setError("Your cooking achievements could not be synced."); };
      stops.push(onSnapshot(doc(db, "users", uid, "gamification", "stats"), snapshot => {
        const parsed = statsSchema.safeParse(snapshot.exists() ? snapshot.data() : emptyStats);
        if (!parsed.success) { failed(); return; }
        setData(old => ({ ...old, stats: parsed.data, loaded: true }));
      }, failed));
      stops.push(onSnapshot(doc(db, "roles", uid), snapshot => setData(old => ({ ...old, owner: snapshot.data()?.["role"] === "owner" })), failed));
      stops.push(onSnapshot(collection(db, "users", uid, "dishes"), snapshot => {
        const dishes = snapshot.docs.sort((a, b) => Number(b.data()["savedAt"]) - Number(a.data()["savedAt"])).flatMap(item => {
          try { const parsed = recipeSchema.safeParse(JSON.parse(String(item.data()["recipe"]))); return parsed.success ? [{ id: item.id, recipe: parsed.data }] : []; } catch { return []; }
        });
        setData(old => ({ ...old, dishes }));
      }, failed));
      void activateOwner().catch(() => { if (!disposed) setError("Your Owner rank could not be activated. Please sign in again."); });
    })().catch(failed => { if (!disposed) { void failed; setError("Your cooking achievements could not be reached."); } });
    return () => { disposed = true; stops.forEach(stop => stop()); };
  }, [uid, ready, emailVerified, activateOwner]);
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(""), 5500); return () => window.clearTimeout(timer); }, [notice]);
  const award = async (input: RewardInput) => {
    if (!user) return false;
    try {
      const result = await reward({ data: input });
      setError("");
      if (result.levelUp) setNotice(`Level up! You’re now Level ${result.level}.`);
      else if (input.action === "save") setNotice(result.awarded ? "Dish saved · +20 XP" : "This dish is already saved.");
      return true;
    } catch { setError("Your XP could not be saved. Please try again."); return false; }
  };
  const current = data.uid === uid && uid ? data : { stats: emptyStats, owner: false, loaded: !uid, dishes: [] };
  return <Context.Provider value={{ ...current, error, award }}>{children}{notice && <div className="achievement-notice" role="status"><Trophy className="size-5 text-primary" /><span>{notice}</span><Button variant="ghost" size="icon" aria-label="Dismiss achievement" onClick={() => setNotice("")}><X /></Button></div>}</Context.Provider>;
}
export const useGamification = () => useContext(Context);