// Hoeveelheden omrekenen, in de ingrediëntenlijst én in de bereiding. Eieren blijven altijd heel.
import { formatAmount } from "./recipes";

const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };

const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d*\s?[½¼¾⅓⅔]|\d+(?:[.,]\d+)?)`;
// Ook bereiken: "2-3", "2 à 3", "2 tot 3".
const AMOUNT = String.raw`${NUM}(?:\s*(?:-|–|à|tot)\s*${NUM})?`;

const CONTAINERS = "blik|blikken|blikje|blikjes|pak|pakken|pakje|pakjes|zak|zakken|zakje|zakjes|pot|potten|potje|potjes|fles|flessen|flesje|flesjes|brik|brikken|brikje|brikjes|doos|dozen|doosje|doosjes|rol|rollen";
const UNITS = `kg|g|gr|gram|mg|l|liter|dl|cl|ml|el|tl|kl|eetlepels?|theelepels?|koffielepels?|soeplepels?|kopjes?|tassen|tas|glazen|glas|snufjes?|mespunt(?:en|jes?)?|scheutjes?|scheuten|scheut|teentjes?|tenen|teen|takjes?|blaadjes?|sneetjes?|sneden|plakjes?|plakken|klontjes?|bussel|bosjes?|handvol|${CONTAINERS}`;
const EGG = "eieren|eitjes|eitje|ei|eidooiers|eidooier|dooiers|dooier|eigelen|eigeel|eiwitten|eiwit";
const EGG_SIZE = String.raw`(?:(?:grote|kleine|middelgrote|verse|hele|losgeklopte)\s+)*`;
// Dingen die je telt, naast de woorden die in de ingrediëntenlijst zelf achter een getal staan.
const COUNTABLE = ["ui", "uien", "ajuin", "ajuinen", "sjalot", "sjalotten", "tomaat", "tomaten", "wortel", "wortels", "wortelen", "aardappel", "aardappelen", "aardappels", "appel", "appels", "appelen", "peer", "peren", "banaan", "bananen", "citroen", "citroenen", "limoen", "limoenen", "paprika", "courgette", "courgettes", "prei", "preien"];

const END = "(?![\\p{L}])";

function value(raw: string): number {
  let total = 0;
  for (const part of raw.trim().replace(/(\d)\s*([½¼¾⅓⅔])/, "$1 $2").split(/\s+/)) {
    if (FRACTIONS[part]) total += FRACTIONS[part];
    else if (part.includes("/")) {
      const [a, b] = part.split("/").map(Number);
      total += a / b;
    } else total += Number(part.replace(",", "."));
  }
  return total;
}

const wholeEggs = (n: number) => Math.max(1, Math.round(n));

function scaleAmount(raw: string, factor: number, egg: boolean): string {
  const parts = raw.split(/(\s*(?:-|–|à|tot)\s*)/);
  const out = parts.map((p, i) => {
    if (i % 2) return p;
    const n = value(p) * factor;
    return Number.isFinite(n) ? formatAmount(egg ? wholeEggs(n) : n) : p;
  });
  // "2 à 2 eieren" is gewoon "2 eieren".
  return out.length === 3 && out[0] === out[2] ? out[0] : out.join("");
}

function eggWord(word: string, amount: string): string {
  const one = value(amount) === 1;
  const forms: [string, string][] = [["ei", "eieren"], ["eitje", "eitjes"], ["eidooier", "eidooiers"], ["dooier", "dooiers"], ["eigeel", "eigelen"], ["eiwit", "eiwitten"]];
  const pair = forms.find((f) => f.includes(word.toLowerCase()));
  return pair ? pair[one ? 0 : 1] : word;
}

// "2 grote eieren", maar "1 groot ei".
const eggSize = (size: string, amount: string) =>
  value(amount) === 1 ? size.replace(/(grot|klein|vers)e(?=\s)/gi, (w) => ({ grote: "groot", kleine: "klein", verse: "vers" })[w.toLowerCase()] ?? w).replace(/middelgrote/gi, "middelgroot") : size;

/** De woorden die in de ingrediëntenlijst meteen achter een getal staan ("3 pompelmoezen"). */
function countedWords(ingredients: string[]): string[] {
  const re = new RegExp(String.raw`^\s*${AMOUNT}\s+(\p{L}{3,})`, "u");
  return ingredients.flatMap((i) => i.match(re)?.[1] ?? []);
}

/** Rekent de hoeveelheden midden in een zin om. Alleen getallen met een maat of een telbaar ingrediënt erachter. */
function scaleInline(text: string, factor: number, extra: string[]): string {
  const nouns = [...new Set([...COUNTABLE, ...extra.map((w) => w.toLowerCase())])].join("|");
  const re = new RegExp(String.raw`(?<![\p{L}\d.,\/])(${AMOUNT})(\s*)(?:(${EGG_SIZE})(${EGG})|(${UNITS}|${nouns}))${END}`, "giu");
  return text.replace(re, (all: string, amount: string, space: string, size: string | undefined, egg: string | undefined, unit: string | undefined, offset: number) => {
    const before = text.slice(0, offset);
    const after = text.slice(offset + all.length);
    // Gewicht per stuk of per verpakking blijft: "bolletjes van 50 g", "1 blik (400 g)", "2 el per wafel".
    if (new RegExp(String.raw`(?:\p{L}jes?|stukken|porties|broden|${CONTAINERS})\s*(?:van\s+|\(\s*)(?:ongeveer\s+|circa\s+|ca\.?\s+|±\s*)?$`, "iu").test(before)) return all;
    if (/^\s*(?:per|elk|ieder)(?!\p{L})/iu.test(after)) return all;
    const scaled = scaleAmount(amount, factor, !!egg);
    return egg ? `${scaled}${space}${eggSize(size ?? "", scaled)}${eggWord(egg, scaled)}` : `${scaled}${space}${unit}`;
  });
}

export function scaleIngredient(line: string, factor: number): string {
  if (factor === 1) return line;
  const m = line.match(new RegExp(String.raw`^(\s*)(${AMOUNT})(?=\s|\p{L}|$)(\s*)(.*)$`, "u"));
  if (!m) return scaleInline(line, factor, []);
  const [, lead, amount, space, rest] = m;
  const egg = rest.match(new RegExp(`^(${EGG_SIZE})(${EGG})${END}(.*)$`, "iu"));
  if (egg) {
    const scaled = scaleAmount(amount, factor, true);
    return `${lead}${scaled}${space}${eggSize(egg[1], scaled)}${eggWord(egg[2], scaled)}${scaleInline(egg[3], factor, [])}`;
  }
  const container = new RegExp(`^(?:${CONTAINERS})${END}`, "iu").test(rest);
  return `${lead}${scaleAmount(amount, factor, false)}${space}${container ? rest : scaleInline(rest, factor, [])}`;
}

export function scaleStep(step: string, factor: number, ingredients: string[]): string {
  return factor === 1 ? step : scaleInline(step, factor, countedWords(ingredients));
}

/** Aantal eieren in het recept (hele eieren eerst, anders dooiers of eiwitten). Null als er geen te tellen zijn. */
export function countEggs(ingredients: string[]): number | null {
  for (const words of ["eieren|eitjes|eitje|ei", "eidooiers|eidooier|dooiers|dooier|eigelen|eigeel", "eiwitten|eiwit"]) {
    const re = new RegExp(String.raw`^\s*(${NUM})\s+${EGG_SIZE}(?:${words})${END}`, "iu");
    const found = ingredients.flatMap((i) => i.match(re)?.[1] ?? []);
    const total = found.reduce((sum, a) => sum + value(a), 0);
    if (total >= 1) return Math.round(total);
  }
  return null;
}
