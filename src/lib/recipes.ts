import { z } from "zod";

export const CATEGORIES = [
  { id: "soep", label: "Soep" },
  { id: "hoofdgerecht", label: "Hoofdgerecht" },
  { id: "dessert", label: "Dessert" },
  { id: "gebak-brood", label: "Gebak & brood" },
  { id: "overige", label: "Overige" }, // hummus, hapjes, snacks, dips, ...
] as const;

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as unknown as readonly [CategoryId, ...CategoryId[]];

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const categoryLabel = (id: string) =>
  CATEGORIES.find((c) => c.id === id)?.label ?? id;

export const recipeInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Geef een titel").max(200),
  category: z.enum(CATEGORY_IDS),
  servings: z.number().int().min(1).max(100),
  prepMinutes: z.number().int().min(0).max(10000).nullable(),
  ingredients: z.array(z.string().trim().min(1).max(500)).max(200),
  steps: z.array(z.string().trim().min(1).max(5000)).max(200),
  notes: z.string().max(10000),
  /** Door de gebruiker bevestigd als glutenvrij. Oudere recepten hebben dit veld niet: dat telt als "niet bevestigd". */
  glutenFree: z.boolean().default(false),
  /** Door de importfunctie aangemaakt en nog niet nagekeken. Bewaren via het formulier of "Gecontroleerd" haalt het weg. */
  needsReview: z.boolean().default(false),
  image: z.string().max(8_000_000).nullable(),
});

export type RecipeInput = z.infer<typeof recipeInputSchema>;

export const MAX_PHOTOS = 12;

export type MyNote = { id: string; text: string; date: string };

/** Voor de lijst: de foto als link in plaats van als data, anders is het overzicht tientallen MB groot. */
export const withImageLink = (r: Recipe): Recipe =>
  r.image ? { ...r, image: `/api/recept-foto/${encodeURIComponent(r.id)}?v=${Date.parse(r.updatedAt) || 0}` } : r;

export interface Recipe extends Omit<RecipeInput, "id"> {
  id: string;
  /** Eigen notities en foto's (bestandsnamen), los van het formulier zodat bewerken ze niet wist. */
  noteList?: MyNote[];
  /** Verouderd: het vroegere enkele notitieveld, zie `listNotes`. */
  myNotes?: string;
  photos?: string[];
  rating: number;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export function formatAmount(n: number): string {
  const rounded = n >= 10 ? Math.round(n) : Math.round(n * 100) / 100;
  return rounded.toLocaleString("nl-BE", { maximumFractionDigits: 2 });
}

const AMOUNT_RE = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d*[½¼¾⅓⅔]|\d+(?:[.,]\d+)?)(?=\s|[a-zA-Z]|$)/;

const ING_HEADER = /^(ingredi[eë]nten|benodigdheden|nodig)\b/i;
const STEP_HEADER = /^(bereiding|werkwijze|instructies|bereidingswijze|aanpak)\b/i;
const SERVINGS_RE = /(\d+)\s*(personen|pers\.?|porties|stuks)/i;

/** Turn scanned (OCR) text into a draft recipe. */
export function parseRecipeText(text: string) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let title = "";
  let servings: number | null = null;
  const ingredients: string[] = [];
  const steps: string[] = [];
  let mode: "none" | "ing" | "step" = "none";

  for (const line of lines) {
    const s = line.match(SERVINGS_RE);
    if (s && servings === null && line.length < 40) {
      servings = Number(s[1]);
      continue;
    }
    if (ING_HEADER.test(line)) { mode = "ing"; continue; }
    if (STEP_HEADER.test(line)) { mode = "step"; continue; }
    if (!title) { title = line; continue; }
    const clean = line.replace(/^[-•*·]\s*/, "");
    if (mode === "ing") ingredients.push(clean);
    else if (mode === "step") pushStep(steps, line);
    else if (AMOUNT_RE.test(clean) || /^[-•*·]/.test(line)) ingredients.push(clean);
    else pushStep(steps, line);
  }
  return { title, servings, ingredients, steps };
}

function pushStep(steps: string[], line: string) {
  const numbered = line.match(/^(\d+)[.)]\s+(.*)$/);
  if (numbered) steps.push(numbered[2]);
  else if (steps.length && !/[.!?:]$/.test(steps[steps.length - 1])) steps[steps.length - 1] += " " + line;
  else steps.push(line);
}
