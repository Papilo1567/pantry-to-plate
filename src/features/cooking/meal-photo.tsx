import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Upload, Flame, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { estimateMealCalories } from "./calories.functions";
import { type CalorieEstimate } from "./contracts";
import { useSyncedState } from "@/features/account/use-synced-state";
import { mealProgressSchema } from "@/features/account/contracts";

async function preparePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPEG, PNG or WebP photo.");
  if (file.size > 20 * 1024 * 1024) throw new Error("Choose a photo smaller than 20 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This photo couldn’t be opened.");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function MealPhoto() {
  const camera = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState("");
  const [meal, setMeal] = useSyncedState("meal", mealProgressSchema, { notes: "", result: null });
  const { notes, result } = meal;
  const setNotes = (notes: string) => setMeal((old) => ({ ...old, notes }));
  const setResult = (result: CalorieEstimate | null) => setMeal((old) => ({ ...old, result }));
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const estimate = useServerFn(estimateMealCalories);
  async function selectPhoto(file: File | undefined) {
    if (!file) return;
    setError("");
    setResult(null);
    setPreparing(true);
    setPhoto("");
    try {
      setPhoto(await preparePhoto(file));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "This photo couldn’t be opened. Try a different photo.",
      );
    } finally {
      setPreparing(false);
    }
  }
  async function submit() {
    if (!photo) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await estimate({ data: { image: photo, notes } });
      if (response.ok) setResult(response.result);
      else setError(response.error);
    } catch {
      setError("We couldn’t reach your cooking assistant. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Meal calorie estimate" className="min-w-0">
      <h2 className="section-title">What’s on your plate?</h2>
      <p className="section-copy">
        Estimated calories for your whole meal. Portions, oils and sauces can change the total.
      </p>
      <input
        ref={camera}
        className="hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        aria-label="Take meal photo"
        onChange={(e) => {
          void selectPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={upload}
        className="hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Upload meal photo"
        onChange={(e) => {
          void selectPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button disabled={busy || preparing} onClick={() => camera.current?.click()}>
          <Camera />
          Take a photo
        </Button>
        <Button
          variant="outline"
          disabled={busy || preparing}
          onClick={() => upload.current?.click()}
        >
          <Upload />
          Choose a photo
        </Button>
      </div>
      {preparing && (
        <p role="status" className="section-copy">
          Opening your photo…
        </p>
      )}
      {photo && (
        <div className="relative mt-5">
          <img
            src={photo}
            alt="Your meal to estimate"
            className="aspect-[4/3] max-h-80 w-full rounded-md bg-muted object-contain"
          />
          <Button
            size="icon"
            variant="secondary"
            aria-label="Remove meal photo"
            title="Remove meal photo"
            disabled={busy}
            className="absolute right-2 top-2"
            onClick={() => {
              setPhoto("");
              setResult(null);
              setError("");
            }}
          >
            <X />
          </Button>
        </div>
      )}
      <div className="form-block">
        <label htmlFor="meal-notes" className="field-label">
          Portion or ingredient details{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Input
          id="meal-notes"
          value={notes}
          maxLength={500}
          disabled={busy}
          onChange={(e) => {
            setNotes(e.target.value);
            setResult(null);
          }}
          placeholder="e.g. 1 cup rice, grilled chicken, 1 tbsp oil"
        />
      </div>
      <Button className="mt-5" disabled={!photo || busy || preparing} onClick={() => void submit()}>
        {busy ? <LoaderCircle className="animate-spin" /> : <Flame />}
        {busy ? "Estimating calories…" : "Estimate calories"}
      </Button>
      <p className="section-copy">
        Your photo is sent to AI for this estimate, not saved to your account. An estimate, not a
        nutrition measurement or medical advice.
      </p>
      {error && (
        <p role="alert" className="error-note">
          {error}
        </p>
      )}
      {result && (
        <div aria-live="polite" className="mt-6 border-t border-border pt-5">
          <h3 className="font-semibold">{result.title || "Meal estimate"}</h3>
          {result.isMeal && (
            <>
              <p className="my-3 text-3xl font-semibold text-primary">
                {result.low}–{result.high} <span className="text-base font-normal">kcal</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Estimated total for the whole visible meal
              </p>
              <ul className="mt-4 divide-y divide-border">
                {result.items.map((item, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.portion}</p>
                    </div>
                    <span className="shrink-0">
                      {item.low}–{item.high} kcal
                    </span>
                  </li>
                ))}
              </ul>
              {result.assumptions.length > 0 && (
                <>
                  <h4 className="mt-4 text-sm font-semibold">What the estimate assumes</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                    {result.assumptions.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          <p className="section-copy">{result.advice}</p>
        </div>
      )}
    </section>
  );
}
