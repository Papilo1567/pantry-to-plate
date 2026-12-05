import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ChefHat, Crown, Search, CookingPot, Trophy, LockKeyhole, Flame, Bookmark, Clock3, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/features/account/account-menu";
import { AuthForm } from "@/features/account/auth-form";
import { EmailVerification } from "@/features/account/email-verification";
import { useAccount } from "@/features/account/provider";
import { profileSchema } from "@/features/account/contracts";
import { useSyncedState } from "@/features/account/use-synced-state";
import { useGamification } from "@/features/gamification/provider";
import { metrics } from "@/features/gamification/contracts";
import type { Recipe } from "@/features/cooking/contracts";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [
    { title: "Your cooking profile — Pantry to Plate" },
    { name: "description", content: "Your Pantry to Plate cooking journey: saved dishes, XP, levels, and milestone badges." },
    { property: "og:title", content: "Cooking achievements — Pantry to Plate" },
    { property: "og:description", content: "Celebrate your cooking milestones and keep your favorite dishes together." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Profile,
});
function Profile() {
  const { user, ready } = useAccount();
  const [profile, update, sync] = useSyncedState("profile", profileSchema, { displayName: "" });
  const { stats, owner, loaded, dishes, error } = useGamification();
  const [editing, setEditing] = useState(false);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const view = metrics(stats, owner);
  const name = profile.displayName || user?.displayName || "Home cook";
  const badges = [
    { key: "firstSearch" as const, name: "First Search", text: "Explore your first dish", icon: Search, tone: "bronze" },
    { key: "rookie" as const, name: "Kitchen Rookie", text: "Save 3 dishes", icon: CookingPot, tone: "green" },
    { key: "master" as const, name: "Flavor Master", text: "Reach Level 5", icon: Flame, tone: "gold" },
  ];
  return <>
    <header className="app-header"><Button asChild variant="ghost" className="brand"><Link to="/"><span className="brand-icon"><ChefHat size={24} /></span>Pantry to Plate</Link></Button><div className="ml-auto flex items-center gap-2"><ThemeToggle /><AccountMenu /></div></header>
    <main className="profile-page page-width">
      <Button asChild variant="ghost" className="mb-8"><Link to="/"><ArrowLeft />Back to my kitchen</Link></Button>
      {!ready ? <p role="status">Loading your account…</p> : !user ? <section className="max-w-sm mx-auto py-8"><h1 className="profile-title mb-3">Start your cooking journey</h1><p className="text-muted-foreground mb-6">Create your account, open the verification email, then return here. The designated Owner account unlocks Level 100 and all badges once verified.</p><AuthForm initialAction="signup" /></section> : <>
        <section className="profile-identity">
          <div className="profile-avatar" aria-label="Profile avatar">{user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <ChefHat size={46} />}</div>
          <div className="min-w-0 flex-1"><p className="eyebrow mb-2">Your cooking journey</p><div className="flex flex-wrap items-center gap-3"><h1 className="profile-title break-words">{name}</h1>{owner && <span className="owner-rank"><Crown size={16} />App Creator · Owner</span>}</div><p className="mt-2 text-muted-foreground break-all">{user.email}</p></div>
          <Button variant="outline" onClick={() => setEditing(!editing)}>{editing ? <X /> : null}{editing ? "Done" : "Edit name"}</Button>
        </section>
        <EmailVerification />
        {editing && <label className="grid gap-2 max-w-sm mt-5 text-sm">Display name<Input value={profile.displayName} maxLength={80} disabled={!sync.loaded} onChange={e => update({ displayName: e.target.value })} /><span className="text-muted-foreground" role="status">{sync.error || (sync.saving ? "Saving…" : "Saved to your account")}</span></label>}
        <section className="profile-stats" aria-label="Cooking stats" aria-busy={!loaded}>
          <div><span className="stat-label"><Trophy size={17} />Current Level</span><strong data-testid="profile-level">{loaded ? view.level : "—"}</strong><span className="text-sm text-muted-foreground">{owner ? "Creator rank" : "Home cook"}</span></div>
          <div><span className="stat-label"><Flame size={17} />Total XP</span><strong data-testid="profile-xp">{loaded ? view.xp.toLocaleString() : "—"}</strong><span className="text-sm text-muted-foreground">Lifetime experience</span></div>
          <div><span className="stat-label"><CookingPot size={17} />Dishes created</span><strong data-testid="profile-dishes">{loaded ? stats.dishes : "—"}</strong><span className="text-sm text-muted-foreground">Saved to your collection</span></div>
        </section>
        <section className="profile-progress" aria-label="Level progress"><div className="flex flex-wrap justify-between gap-2 mb-4"><h2 className="font-semibold">{view.level === 100 ? "Maximum level reached" : `On your way to Level ${view.level + 1}`}</h2><span className="text-sm text-muted-foreground">{view.remaining ? `${view.remaining} XP to go` : "All levels complete"}</span></div><Progress value={view.progress} aria-label="XP toward next level" /><div className="flex flex-wrap justify-between gap-2 mt-3 text-xs text-muted-foreground"><span>Explore a dish +5 XP</span><span>Save a new dish +20 XP</span></div></section>
        {error && <p role="alert" className="text-destructive mt-4">{error}</p>}
        <section className="profile-section"><div className="flex justify-between items-center mb-6"><h2>Milestone badges</h2><span className="text-sm text-muted-foreground">{Object.values(view.badges).filter(Boolean).length} / 3 earned</span></div><div className="badge-grid">{badges.map(badge => { const unlocked = loaded && view.badges[badge.key]; return <article key={badge.key} className={`milestone ${unlocked ? `earned ${badge.tone}` : "locked"}`}><div className="milestone-icon"><badge.icon size={30} /></div><h3 className="font-semibold mt-4">{badge.name}</h3><p className="text-sm text-muted-foreground mt-1">{badge.text}</p><span className="flex justify-center items-center gap-1 text-xs mt-4">{unlocked ? <Trophy size={12} /> : <LockKeyhole size={12} />}{unlocked ? "Earned" : "Locked"}</span></article>; })}</div></section>
        <section className="profile-section"><div className="flex items-center gap-2 mb-6"><Bookmark className="text-primary" size={22} /><h2>My dishes</h2></div>{dishes.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{dishes.map(item => <article key={item.id} className="saved-dish"><h3 className="font-semibold">{item.recipe.title}</h3><p className="text-sm text-muted-foreground mt-2 line-clamp-2">{item.recipe.description}</p><div className="flex items-center justify-between mt-5"><span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock3 size={13} />{item.recipe.minutes} min</span><Button variant="ghost" onClick={() => setRecipe(item.recipe)}>View dish<ArrowLeft className="rotate-180" /></Button></div></article>)}</div> : <div className="py-8 border-y border-border text-muted-foreground">{loaded ? "Your saved dishes will appear here." : "Loading your dishes…"}</div>}</section>
      </>}
    </main>
    <Dialog open={Boolean(recipe)} onOpenChange={open => { if (!open) setRecipe(null); }}><DialogContent className="recipe-dialog">{recipe && <><DialogTitle>{recipe.title}</DialogTitle><DialogDescription>{recipe.description}</DialogDescription><h4>Ingredients</h4><ul>{recipe.ingredients.map((item, i) => <li key={i}>{item}</li>)}</ul><h4>Let’s cook</h4><ol>{recipe.steps.map((step, i) => <li key={i} className="mb-3">{i + 1}. {step}</li>)}</ol></>}</DialogContent></Dialog>
  </>;
}