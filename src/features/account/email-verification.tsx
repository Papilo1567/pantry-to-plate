import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mail, RefreshCw, CircleCheck, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "./provider";
import { authError } from "./auth-form";
import { refreshVerification } from "./refresh-verification";
import { activateOwnerRank } from "@/features/gamification/owner.functions";

export function EmailVerification() {
  const { user, emailVerified } = useAccount();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const activateOwner = useServerFn(activateOwnerRank);
  if (!user) return null;
  async function run(action: "resend" | "check") {
    if (!user) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (action === "resend") {
        const { sendEmailVerification } = await import("firebase/auth");
        await sendEmailVerification(user);
        setNotice("Verification email sent. Check your inbox and spam folder.");
      } else {
        const verified = await refreshVerification(user);
        if (verified) await activateOwner();
        setNotice(verified ? "Email verified. Your eligible account rank is updating." : "Your email is not verified yet. Open the link in your verification email, then check again.");
      }
    } catch (failure) { setError(authError(failure)); }
    finally { setBusy(false); }
  }
  return <section aria-label="Email verification" className="border-y border-border py-5 my-5">
    <h2 className="flex items-center gap-2 text-base font-semibold">{emailVerified ? <CircleCheck className="size-5 text-primary" /> : <Mail className="size-5 text-primary" />}{emailVerified ? "Email verified" : "Verify your email"}</h2>
    <p className="text-sm text-muted-foreground mt-2 break-words">{emailVerified ? "The designated Owner account unlocks its rank automatically after verification." : `Open the verification link sent to ${user.email ?? "your email"}. Check your spam folder, too. Owner rank stays locked until the designated account’s email is verified.`}</p>
    <div className="flex flex-wrap gap-2 mt-4">
      {!emailVerified && <Button variant="outline" disabled={busy} onClick={() => void run("resend")}><Mail />Resend verification email</Button>}
      <Button disabled={busy} onClick={() => void run("check")}>{busy ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}{emailVerified ? "Refresh account rank" : "I’ve verified my email"}</Button>
    </div>
    {notice && <p className="text-sm text-muted-foreground mt-3" role="status">{notice}</p>}
    {error && <p className="text-sm text-destructive mt-3" role="alert">{error}</p>}
  </section>;
}