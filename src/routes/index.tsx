import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type SetStateAction } from "react";
import {
  ArrowRight,
  ChefHat,
  Camera,
  Check,
  Clock3,
  CookingPot,
  Flame,
  Globe,
  Leaf,
  Lightbulb,
  LoaderCircle,
  Plus,
  Bookmark,
  UserRound,
  Search,
  Sparkles,
  Utensils,
  Wheat,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/features/account/account-menu";
import { useSyncedState } from "@/features/account/use-synced-state";
import { progressSchema } from "@/features/account/contracts";
import { useAccount } from "@/features/account/provider";
import { useGamification } from "@/features/gamification/provider";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import cover from "@/assets/kitchen-cover.jpg";
import { examples } from "@/features/cooking/examples";
import { getCookingHelp } from "@/features/cooking/cooking.functions";
import { KitchenTimer } from "@/features/cooking/kitchen-timer";
import { MealPhoto } from "@/features/cooking/meal-photo";
import { safeRecipeUrl, type Recipe, type CookingResult } from "@/features/cooking/contracts";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pantry to Plate — What’s cooking today?" },
      {
        name: "description",
        content:
          "Discover dishes with your ingredients and kitchen equipment, estimate meal calories from a photo, and get cooking times with a kitchen timer.",
      },
      { property: "og:title", content: "Pantry to Plate — Everyday cooking, made easier" },
      {
        property: "og:description",
        content:
          "Turn what you have into something delicious with online recipe discovery and cooking-time advice.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
const kitchenTools = [
  "Knife",
  "Cutting board",
  "Frying pan",
  "Pot",
  "Stove",
  "Oven",
  "Microwave",
  "Blender",
  "Spatula",
  "Bowl",
];

function Index() {
  const { user } = useAccount();
  const { award, error: rewardError } = useGamification();
  const [savingDish, setSavingDish] = useState(false);
  const [progress, setProgress, progressSync] = useSyncedState("cooking", progressSchema, {
    mode: "recipes",
    ingredients: [],
    equipment: ["Knife", "Cutting board", "Frying pan", "Stove"],
    dish: "",
    preferences: "",
    result: null,
  });
  const { mode, ingredients, equipment, dish, preferences, result } = progress;
  const setMode = (mode: typeof progress.mode) => setProgress((old) => ({ ...old, mode }));
  const setIngredients = (value: SetStateAction<string[]>) =>
    setProgress((old) => ({
      ...old,
      ingredients: typeof value === "function" ? value(old.ingredients) : value,
    }));
  const setEquipment = (value: SetStateAction<string[]>) =>
    setProgress((old) => ({
      ...old,
      equipment: typeof value === "function" ? value(old.equipment) : value,
    }));
  const setDish = (dish: string) => setProgress((old) => ({ ...old, dish }));
  const setPreferences = (preferences: string) => setProgress((old) => ({ ...old, preferences }));
  const setResult = (result: CookingResult | null) => setProgress((old) => ({ ...old, result }));
  const [ingredient, setIngredient] = useState("");
  const [customTool, setCustomTool] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const cookingHelp = useServerFn(getCookingHelp);
  const addIngredient = (value: string) => {
    const items = value
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    setIngredients((old) => [...new Set([...old, ...items])].slice(0, 40));
    setIngredient("");
  };
  const switchMode = (next: "recipes" | "timing" | "calories") => {
    setMode(next);
    setError("");
  };
  const submit = async () => {
    if (mode === "calories") return;
    const allIngredients = [
      ...new Set([
        ...ingredients,
        ...ingredient
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ]),
    ];
    if (mode === "recipes" && allIngredients.length === 0) {
      setError("Add an ingredient first, and let’s see what’s possible.");
      return;
    }
    if (mode === "timing" && !dish.trim()) {
      setError("What are you cooking? Add your dish and cooking method.");
      return;
    }
    if (ingredient.trim()) addIngredient(ingredient);
    const allEquipment = [
      ...new Set([
        ...equipment,
        ...customTool
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ]),
    ];
    setEquipment(allEquipment);
    setCustomTool("");
    setBusy(true);
    setError("");
    try {
      const response = await cookingHelp({
        data: { mode, ingredients: allIngredients, equipment: allEquipment, dish, preferences },
      });
      if (response.ok) {
        setResult(response.result);
        if (mode === "recipes" && user) await award({ action: "search", eventId: crypto.randomUUID() });
      }
      else setError(response.error);
    } catch {
      setError("We couldn’t reach your cooking assistant. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <header className="app-header">
        <a href="/" className="brand">
          <span className="brand-icon">
            <ChefHat size={24} />
          </span>
          Pantry to Plate
        </a>
        <nav className="top-nav" aria-label="Main navigation">
          <Button
            variant="ghost"
            className={`nav-item ${mode === "recipes" ? "active" : ""}`}
            onClick={() => switchMode("recipes")}
          >
            <Utensils />
            My kitchen
          </Button>
          <Button
            variant="ghost"
            className={`nav-item ${mode === "timing" ? "active" : ""}`}
            onClick={() => switchMode("timing")}
          >
            <Clock3 />
            Cooking help
          </Button>
        </nav>
        <span className="header-note">
          <Leaf size={14} /> A little less waste. A lot more flavor.
        </span>
        <ThemeToggle />
        <Button asChild variant="ghost" size="icon" title="Cooking profile"><Link to="/profile" aria-label="Cooking profile"><UserRound /></Link></Button>
        <AccountMenu />
      </header>
      <main className="page-width">
        <section className="cover">
          <img
            src={cover}
            alt="Fresh vegetable stir-fry with rice and kitchen ingredients"
            width={1536}
            height={1024}
            className="cover-image"
          />
          <div className="cover-content">
            <div className="eyebrow">
              <Leaf size={14} /> Your everyday kitchen companion
            </div>
            <h1>
              What’s cooking
              <br />
              <em>today?</em>
            </h1>
            <p>
              Good food starts with what you have.
              <br />
              Let’s turn your everyday ingredients into
              <br className="hidden md:block" /> something delicious.
            </p>
          </div>
          <span className="cover-tag">
            <Sparkles size={14} /> A little inspiration, freshly served
          </span>
        </section>
        <section className="workspace" aria-label="Cooking workspace">
          {user && (
            <p className="mb-3 text-xs text-muted-foreground" role="status">
              {progressSync.error ||
                (progressSync.saving
                  ? "Saving cooking progress…"
                  : progressSync.loaded
                    ? "Cooking progress synced"
                    : "Loading cooking progress…")}
            </p>
          )}
          <div className="mode-tabs" role="tablist" aria-label="Cooking mode">
            <Button
              variant="ghost"
              role="tab"
              aria-selected={mode === "recipes"}
              className={`mode-tab ${mode === "recipes" ? "active" : ""}`}
              onClick={() => switchMode("recipes")}
            >
              <Wheat />
              What can I make?
            </Button>
            <Button
              variant="ghost"
              role="tab"
              aria-selected={mode === "timing"}
              className={`mode-tab ${mode === "timing" ? "active" : ""}`}
              onClick={() => switchMode("timing")}
            >
              <Clock3 />
              How long to cook?
            </Button>
            <Button
              variant="ghost"
              role="tab"
              aria-selected={mode === "calories"}
              className={`mode-tab ${mode === "calories" ? "active" : ""}`}
              onClick={() => switchMode("calories")}
            >
              <Camera />
              Meal calories
            </Button>
          </div>
          <div className="workspace-grid">
            <div className="min-w-0">
              {mode === "calories" ? (
                <MealPhoto />
              ) : (
                <>
                  <h2 className="section-title">
                    {mode === "recipes"
                      ? "Let’s peek inside your kitchen"
                      : "Let’s get the timing right"}
                  </h2>
                  <p className="section-copy">
                    {mode === "recipes"
                      ? "A few ingredients, a few tools, and a little possibility."
                      : "Tell us your dish, quantity, and how you’re cooking it."}
                  </p>
                  {mode === "recipes" ? (
                    <div className="form-block">
                      <label htmlFor="ingredients" className="field-label">
                        <Wheat />
                        What ingredients do you have?
                      </label>
                      <div className="ingredient-box">
                        <Input
                          id="ingredients"
                          placeholder="e.g. tomatoes, eggs, rice…"
                          value={ingredient}
                          maxLength={500}
                          onChange={(e) => setIngredient(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addIngredient(ingredient);
                            }
                          }}
                        />
                        <Button
                          className="add-button"
                          size="icon"
                          aria-label="Add ingredients"
                          title="Add ingredients"
                          onClick={() => addIngredient(ingredient)}
                        >
                          <Plus />
                        </Button>
                      </div>
                      <div className="chips">
                        {ingredients.map((item) => (
                          <Button
                            key={item}
                            variant="secondary"
                            className="ingredient-chip"
                            aria-label={`Remove ${item}`}
                            onClick={() => setIngredients((old) => old.filter((x) => x !== item))}
                          >
                            {item}
                            <X size={12} />
                          </Button>
                        ))}
                      </div>
                      <div className="suggestions">
                        <span>A few ideas:</span>
                        {["Eggs", "Rice", "Tomatoes", "Chicken", "Pasta"].map((item) => (
                          <Button
                            key={item}
                            variant="ghost"
                            onClick={() => addIngredient(item)}
                            disabled={ingredients.includes(item)}
                          >
                            <Plus size={11} />
                            {item}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="form-block">
                      <label htmlFor="dish" className="field-label">
                        <CookingPot />
                        What are you cooking?
                      </label>
                      <Input
                        id="dish"
                        value={dish}
                        maxLength={500}
                        onChange={(e) => setDish(e.target.value)}
                        placeholder="e.g. 2 chicken breasts, baking at 200°C"
                        className="h-12 bg-card"
                      />
                    </div>
                  )}
                  <div className="form-block">
                    <div className="field-label">
                      <Utensils />
                      What equipment is available?
                    </div>
                    <div className="equipment-grid">
                      {[...new Set([...kitchenTools, ...equipment])].map((tool) => (
                        <Button
                          key={tool}
                          variant="outline"
                          aria-pressed={equipment.includes(tool)}
                          className={`equipment-button ${equipment.includes(tool) ? "selected" : ""}`}
                          onClick={() =>
                            setEquipment((old) =>
                              old.includes(tool) ? old.filter((x) => x !== tool) : [...old, tool],
                            )
                          }
                        >
                          {equipment.includes(tool) && <Check size={13} />}
                          {tool}
                        </Button>
                      ))}
                    </div>
                    <div className="ingredient-box mt-3">
                      <Input
                        aria-label="Other kitchen equipment"
                        placeholder="Other equipment, e.g. air fryer…"
                        value={customTool}
                        maxLength={80}
                        onChange={(e) => setCustomTool(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            setEquipment((old) =>
                              [...new Set([...old, customTool.trim()])].filter(Boolean),
                            );
                            setCustomTool("");
                          }
                        }}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Add equipment"
                        title="Add equipment"
                        onClick={() => {
                          setEquipment((old) =>
                            [...new Set([...old, customTool.trim()])].filter(Boolean),
                          );
                          setCustomTool("");
                        }}
                      >
                        <Plus />
                      </Button>
                    </div>
                  </div>
                  <div className="form-block">
                    <label htmlFor="preferences" className="field-label">
                      <Leaf />
                      Anything else?{" "}
                      <span className="font-normal text-muted-foreground">(optional)</span>
                    </label>
                    <Input
                      id="preferences"
                      value={preferences}
                      maxLength={500}
                      onChange={(e) => setPreferences(e.target.value)}
                      placeholder="Dietary needs, allergies, or time available…"
                      className="bg-card h-10"
                    />
                  </div>
                  <div className="form-bottom">
                    <Button onClick={submit} disabled={busy} className="discover-button">
                      {busy ? (
                        <LoaderCircle className="animate-spin" />
                      ) : mode === "recipes" ? (
                        <Sparkles />
                      ) : (
                        <Clock3 />
                      )}
                      {busy
                        ? mode === "recipes"
                          ? "Searching for recipes…"
                          : "Checking cooking time…"
                        : mode === "recipes"
                          ? "Find something delicious"
                          : "Get cooking time"}
                      {!busy && <ArrowRight />}
                    </Button>
                    <span className="web-note">
                      <Globe size={13} />
                      {mode === "recipes"
                        ? "Fresh ideas from across the web"
                        : "Practical, thoughtful cooking advice"}
                    </span>
                  </div>
                  {error && (
                    <p className="error-note" role="alert">
                      {error}
                    </p>
                  )}
                  {mode === "timing" && result?.timing.title && (
                    <div className="advice-panel" aria-live="polite">
                      <h3>{result.timing.title}</h3>
                      <p>{result.timing.advice}</p>
                      {result.timing.minutes > 0 && (
                        <p className="font-semibold text-primary">
                          Suggested timer: {result.timing.minutes} minutes
                        </p>
                      )}
                      <ol>
                        {result.timing.steps.map((step, i) => (
                          <li key={step}>
                            {i + 1}. {step}
                          </li>
                        ))}
                      </ol>
                      {result.timing.safety && (
                        <p className="safety-note">{result.timing.safety}</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            <aside className="kitchen-aside">
              <div className="tip">
                <h3 className="tip-heading">
                  <Lightbulb size={18} />A little kitchen wisdom
                </h3>
                <p>
                  Don’t overlook the little things. A splash of oil, a pinch of salt, and your
                  favorite spices can make all the difference.
                </p>
                <p>Include them in your ingredients, too!</p>
              </div>
              <KitchenTimer />
            </aside>
          </div>
        </section>
        {mode === "recipes" && (
          <section className="recipe-section">
            <div className="section-heading">
              <div>
                <h2>{result ? "From your kitchen, to your plate" : "A little inspiration"}</h2>
                <p>
                  {result
                    ? "Online recipes, adapted to what you have."
                    : "Everyday favorites to get the ideas flowing."}
                </p>
              </div>
              <Leaf size={20} className="text-primary" />
            </div>
            {result && result.recipes.length === 0 ? (
              <p className="section-copy">
                No suitable dishes found. Try adding more ingredients or equipment.
              </p>
            ) : (
              <div className="recipe-grid">
                {(result ? result.recipes : examples).map((item) => (
                  <article className="recipe-card" key={item.title}>
                    {"image" in item && typeof item.image === "string" && (
                      <img
                        src={item.image}
                        alt={item.title}
                        width={1024}
                        height={768}
                        loading="lazy"
                        className="recipe-image"
                      />
                    )}
                    <div className="recipe-card-body">
                      <div className="recipe-category">
                        {"category" in item
                          ? String(item.category)
                          : item.missing.length
                            ? `${item.missing.length} extra ingredient${item.missing.length === 1 ? "" : "s"} needed`
                            : "Made with what you have"}
                      </div>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                      <div className="recipe-card-footer">
                        <span>
                          <Clock3 size={13} />
                          {item.minutes} min <span className="mx-1">·</span>{" "}
                          {result ? "Web recipe" : "Easy"}
                        </span>
                        <Button
                          variant="ghost"
                          className="recipe-link"
                          onClick={() => { setRecipe(item); if (user) void award({ action: "explore", recipe: item }); }}
                        >
                          View recipe
                          <ArrowRight size={13} />
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        <footer className="app-footer">
          <span>Pantry to Plate · Made for real-life cooking.</span>
          <span className="flex items-center gap-1">
            <Leaf size={12} />
            Use what you have. Love what you make.
          </span>
        </footer>
      </main>
      <Dialog
        open={recipe !== null}
        onOpenChange={(open) => {
          if (!open) setRecipe(null);
        }}
      >
        <DialogContent className="recipe-dialog">
          {recipe && (
            <>
              <DialogTitle>{recipe.title}</DialogTitle>
              <DialogDescription>
                {recipe.description} · {recipe.minutes} minutes
              </DialogDescription>
              {user ? <Button disabled={savingDish} onClick={async () => { setSavingDish(true); await award({ action: "save", recipe }); setSavingDish(false); }}><Bookmark />{savingDish ? "Saving…" : "Save dish"}</Button> : <Button asChild variant="outline"><Link to="/profile"><Bookmark />Sign in to save dish</Link></Button>}
              {rewardError && <p className="text-destructive text-sm" role="alert">{rewardError}</p>}
              <h4>Ingredients</h4>
              <ul>
                {recipe.ingredients.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              {recipe.missing.length > 0 && (
                <p className="safety-note text-sm">You’ll also need: {recipe.missing.join(", ")}</p>
              )}
              <h4>Equipment</h4>
              <p className="text-sm text-muted-foreground">{recipe.equipment.join(", ")}</p>
              <h4>Let’s cook</h4>
              <ol>
                {recipe.steps.map((step) => (
                  <li key={step} className="mb-3">
                    {step}
                  </li>
                ))}
              </ol>
              {safeRecipeUrl(recipe.url) ? (
                <Button asChild variant="outline">
                  <a
                    href={safeRecipeUrl(recipe.url) ?? ""}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Globe />
                    Original recipe · {recipe.source}
                    <ArrowRight />
                  </a>
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">{recipe.source}</p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
