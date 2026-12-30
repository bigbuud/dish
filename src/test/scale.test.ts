import { describe, expect, it } from "vitest";
import { countEggs, scaleIngredient, scaleStep } from "@/lib/scale";

describe("ingrediënten", () => {
  it.each([
    ["1 ei", 0.25, "1 ei"],
    ["3 eieren", 0.5, "2 eieren"],
    ["2 grote eieren", 0.5, "1 groot ei"],
    ["1 eidooier", 3, "3 eidooiers"],
    ["250g bloem", 2, "500g bloem"],
    ["2-3 appels", 2, "4-6 appels"],
    ["1 ½ dl melk", 2, "3 dl melk"],
    ["1 blik tomaten (400 g)", 2, "2 blik tomaten (400 g)"],
    ["sap van 1 citroen", 2, "sap van 2 citroen"],
  ])("%s x %d", (line, f, out) => expect(scaleIngredient(line, f)).toBe(out));
});

describe("bereiding", () => {
  it.each([
    ["Klop 4 eieren met 200 g suiker.", "Klop 2 eieren met 100 g suiker."],
    ["Bak 25 minuten op 180 °C in een vorm van 24 cm.", "Bak 25 minuten op 180 °C in een vorm van 24 cm."],
    ["Verwarm de oven tot 200 graden.", "Verwarm de oven tot 200 graden."],
    ["Voeg 2 à 3 eetlepels melk toe.", "Voeg 1 à 1,5 eetlepels melk toe."],
    ["Maak bolletjes van 50 g.", "Maak bolletjes van 50 g."],
    ["Schep 2 el per wafel.", "Schep 2 el per wafel."],
    ["Snij 4 pompelmoezen.", "Snij 2 pompelmoezen."],
    ["Zie stap 2.", "Zie stap 2."],
  ])("%s", (step, out) => expect(scaleStep(step, 0.5, ["4 pompelmoezen"])).toBe(out));
  it("blijft gelijk zonder omrekenen", () => expect(scaleStep("Voeg 1/2 ei toe", 1, [])).toBe("Voeg 1/2 ei toe"));
});

describe("eieren tellen", () => {
  it("telt hele eieren", () => expect(countEggs(["200 g bloem", "3 eieren", "1 eidooier"])).toBe(3));
  it("neemt anders de dooiers", () => expect(countEggs(["5 eidooiers"])).toBe(5));
  it("geeft null zonder eieren", () => expect(countEggs(["1 prei"])).toBeNull());
});
