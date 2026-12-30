// Zoeken in je recepten: meerdere woorden, enkelvoud/meervoud, accenten, samenstellingen en kleine tikfouten.
import { listNotes } from "./notes";
import { categoryLabel, type Recipe } from "./recipes";

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "");

const words = (s: string) => normalize(s).split(/[^a-z0-9]+/).filter(Boolean);

const IRREGULAR: Record<string, string> = { eieren: "ei", eitje: "ei", eitjes: "ei" };
// Vlaams en Nederlands door elkaar.
const SYNONYMS = [["ui", "ajuin"]];
const SKIP = new Set(["en", "met", "of", "de", "het", "een"]);

/** Ruwe stam, zodat bv. tomaat/tomaten, boon/bonen, olijf/olijven en wortel/wortels gelijk worden. */
function stem(word: string): string {
  if (IRREGULAR[word]) return IRREGULAR[word];
  let s = word;
  if (s.length > 3 && s.endsWith("en")) s = s.slice(0, -2);
  else if (/(el|er|em|je|on|ie|a|o|u)s$/.test(s) && s.length > 3) s = s.slice(0, -1);
  return s
    .replace(/([aeou])\1/g, "$1")
    .replace(/([b-df-hj-np-tv-z])\1$/, "$1")
    .replace(/z$/, "s")
    .replace(/v$/, "f");
}

/** Hoogstens één letter fout, te veel, te weinig of twee verwisseld. */
function oneTypo(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** 3 = het woord zelf, 2 = begin of deel van een woord, 1 = waarschijnlijk een tikfout, 0 = niets. */
function scoreWord(term: string, word: string): number {
  const t = stem(term);
  const w = stem(word);
  if (w === t) return 3;
  // Korte termen alleen vooraan, anders vindt "ei" ook "prei".
  if (word.startsWith(term)) return 2;
  if (term.length >= 3 && word.endsWith(term)) return 2;
  if (t.length >= 4 && w.includes(t)) return 2;
  if (term.length >= 5 && oneTypo(t, w)) return 1;
  return 0;
}

function scoreText(term: string, list: string[]): number {
  const variants = SYNONYMS.find((g) => g.includes(stem(term))) ?? [term];
  let best = 0;
  for (const v of new Set([term, ...variants])) {
    for (const w of list) best = Math.max(best, scoreWord(v, w));
  }
  return best;
}

export type SearchHit = { recipe: Recipe; score: number; ingredients: string[] };

/**
 * Elk woord uit de zoekopdracht moet ergens in het recept voorkomen. Titeltreffers wegen het zwaarst,
 * dan ingrediënten, dan soort en notities. Geeft null als er niets te zoeken valt.
 */
export function searchRecipes(recipes: Recipe[], query: string): SearchHit[] | null {
  const terms = words(query).filter((t) => !SKIP.has(t));
  if (!terms.length) return null;

  const hits: (SearchHit & { exact: boolean })[] = [];
  for (const recipe of recipes) {
    const title = words(recipe.title);
    const ingredients = recipe.ingredients.map((line) => ({ line, words: words(line) }));
    // Links tellen niet mee, anders vindt "kip" of "www" ook het adres van de bron.
    const other = words(`${categoryLabel(recipe.category)} ${listNotes(recipe).map((n) => n.text).join(" ")} ${recipe.notes.replace(/https?:\/\/\S+/g, "")}`);
    const matched = new Set<string>();
    let score = 0;
    let exact = true;
    const all = terms.every((term) => {
      const inTitle = scoreText(term, title);
      let inIngredients = 0;
      for (const ing of ingredients) {
        const s = scoreText(term, ing.words);
        if (s) matched.add(ing.line);
        inIngredients = Math.max(inIngredients, s);
      }
      const inOther = scoreText(term, other);
      const best = Math.max(inTitle, inIngredients, inOther);
      if (best === 1) exact = false;
      score += Math.max(inTitle * 10, inIngredients * 4, inOther);
      return best > 0;
    });
    if (all) hits.push({ recipe, score, exact, ingredients: [...matched] });
  }
  // Gokken op tikfouten doen we alleen als er niets beters is.
  const exactHits = hits.filter((h) => h.exact);
  return (exactHits.length ? exactHits : hits).map(({ recipe, score, ingredients }) => ({ recipe, score, ingredients }));
}
