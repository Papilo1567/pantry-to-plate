import { useState, type FormEvent } from "react";
import { Mail, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getFirebase } from "./firebase";

export function authError(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (/configuration-not-found|operation-not-allowed/.test(code))
    return "Email sign-in is not enabled in Firebase yet.";
  if (/unauthorized-domain/.test(code))
    return "This app address needs to be added to Firebase’s authorized domains.";
  if (/invalid-credential|wrong-password|user-not-found/.test(code))
    return "The email or password is incorrect.";
  if (/email-already-in-use/.test(code))
    return "An account already uses this email. Please sign in.";
  if (/weak-password/.test(code)) return "Choose a stronger password.";
  if (/too-many-requests/.test(code)) return "Too many attempts. Please try again later.";
  if (/popup-closed/.test(code)) return "Sign-in was cancelled.";
  return "Sign-in could not finish. Check your connection and try again.";
}

export function AuthForm({ initialAction = "signin" }: { initialAction?: "signin" | "signup" }) {
  const [emailMode, setEmailMode] = useState(initialAction === "signup");
  const [signUp, setSignUp] = useState(initialAction === "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { auth } = await getFirebase();
      const { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification } =
        await import("firebase/auth");
      if (signUp) {
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(result.user).catch(() =>
          setMessage("Your account was created, but the verification email could not be sent."),
        );
      } else await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword("");
    } catch (error) {
      setError(authError(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-3">
      <Button
        variant="outline"
        disabled={busy}
        className="w-full"
        onClick={() => {
          setBusy(true);
          setError("");
          void (async () => {
            const { auth } = await getFirebase();
            const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
            await signInWithPopup(auth, new GoogleAuthProvider());
          })()
            .catch((error) => setError(authError(error)))
            .finally(() => setBusy(false));
        }}
      >
        Continue with Google
      </Button>
      {!emailMode ? (
        <>
        <Button className="w-full" onClick={() => { setSignUp(true); setEmailMode(true); }}><Mail />Create an account with email</Button>
        <Button variant="outline" className="w-full" onClick={() => setEmailMode(true)}>
          <Mail />
          Continue with Email
        </Button>
        </>
      ) : (
        <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Account action">
            <Button
              type="button"
              variant={!signUp ? "secondary" : "ghost"}
              aria-pressed={!signUp}
              onClick={() => {
                setSignUp(false);
                setError("");
              }}
            >
              Sign In
            </Button>
            <Button
              type="button"
              variant={signUp ? "secondary" : "ghost"}
              aria-pressed={signUp}
              onClick={() => {
                setSignUp(true);
                setError("");
              }}
            >
              Sign Up
            </Button>
          </div>
          <label className="grid gap-1 text-sm">
            Email
            <Input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Password
            <Input
              type="password"
              autoComplete={signUp ? "new-password" : "current-password"}
              required
              minLength={signUp ? 8 : 1}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy}>
            {busy && <LoaderCircle className="animate-spin" />}
            {signUp ? "Create account" : "Sign in"}
          </Button>
          {signUp && <p className="text-xs text-muted-foreground">Use at least 8 characters. We’ll email you a verification link; verify the designated Owner email to unlock its rank.</p>}
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  );
}
