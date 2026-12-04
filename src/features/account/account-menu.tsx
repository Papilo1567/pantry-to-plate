import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { UserRound, CloudCheck, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAccount } from "./provider";
import { useSyncedState } from "./use-synced-state";
import { profileSchema } from "./contracts";
import { AuthForm, authError } from "./auth-form";
import { getFirebase } from "./firebase";

export function AccountMenu() {
  const { user, ready } = useAccount();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [profile, updateProfile, sync] = useSyncedState("profile", profileSchema, {
    displayName: "",
  });
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={user ? "Your account" : "Sign in"}
        title={user ? "Your account" : "Sign in"}
        disabled={!ready}
        onClick={() => setOpen(true)}
      >
        <UserRound />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogTitle>{user ? "Your account" : "Welcome to Pantry to Plate"}</DialogTitle>
          <DialogDescription>
            {user ? user.email : "Sign in or create an account."}
          </DialogDescription>
          {user ? (
            <div className="grid gap-4">
              <Button asChild onClick={() => setOpen(false)}><Link to="/profile"><UserRound />My cooking profile</Link></Button>
              <label className="grid gap-2 text-sm">
                Display name
                <Input
                  maxLength={80}
                  value={profile.displayName}
                  disabled={!sync.loaded}
                  onChange={(e) => updateProfile({ displayName: e.target.value })}
                />
              </label>
              <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                {sync.saving ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <CloudCheck className="size-4" />
                )}
                {sync.error ||
                  (sync.saving ? "Saving…" : sync.loaded ? "Profile synced" : "Loading profile…")}
              </p>
              {!user.emailVerified && (
                <Button
                  variant="outline"
                  onClick={() => {
                    void import("firebase/auth")
                      .then(({ sendEmailVerification }) => sendEmailVerification(user))
                      .then(() => setNotice("Verification email sent."))
                      .catch((error) => setNotice(authError(error)));
                  }}
                >
                  Send verification email
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  void (async () => {
                    const { auth } = await getFirebase();
                    const { signOut } = await import("firebase/auth");
                    await signOut(auth);
                    setOpen(false);
                  })().catch((error) => setNotice(authError(error)));
                }}
              >
                Sign out
              </Button>
              {notice && (
                <p role="status" className="text-sm text-muted-foreground">
                  {notice}
                </p>
              )}
            </div>
          ) : (
            <AuthForm />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
