import { describe, expect, it } from "vitest";
import { searchRecipes } from "@/lib/search";
import type { Recipe } from "@/lib/recipes";

const make = (title: string, ingredients: string[], notes = ""): Recipe => ({
  id: title, title, ingredients, notes, category: "hoofdgerecht", servings: 4, prepMinutes: null, steps: [],
  glutenFree: false, needsReview: false, image: null, rating: 0, favorite: false, createdAt: "", updatedAt: "",
});

const all = [
  make("Preitaart", ["2 preien", "3 eieren", "200 g geraspte kaas"]),
  make("Kip met kerstomaten", ["4 kipfilets", "250 g kerstomaatjes", "1 ajuin"]),
  make("Tomatensoep", ["1 kg tomaten", "2 uien", "1 l groentebouillon"]),
  make("Crème brûlée", ["5 eidooiers", "500 ml room"], "Bron: https://kip.be/broccoli"),
  make("Broccolipuree", ["1 broccoli", "600 g aardappelen", "2 wortels", "1 blik witte bonen"]),
];
const find = (q: string) => searchRecipes(all, q)?.map((h) => h.recipe.title).sort();

describe("zoeken", () => {
  it.each([
    ["tomaat", ["Kip met kerstomaten", "Tomatensoep"]],
    ["kip tomaten", ["Kip met kerstomaten"]],
    ["prei, eieren", ["Preitaart"]],
    ["ei", ["Crème brûlée", "Preitaart"]],
    ["ui", ["Kip met kerstomaten", "Tomatensoep"]],
    ["creme brulee", ["Crème brûlée"]],
    ["brocoli", ["Broccolipuree"]],
    ["aardappel wortel boon", ["Broccolipuree"]],
    ["kaa", ["Preitaart"]],
    ["kip", ["Kip met kerstomaten"]],
    ["chocolade", []],
  ])("%s", (q, titles) => expect(find(q)).toEqual(titles));

  it("zoekt niet bij een lege opdracht", () => expect(searchRecipes(all, "  ")).toBeNull());
  it("geeft de gevonden ingrediënten terug", () =>
    expect(searchRecipes(all, "eieren")?.find((h) => h.recipe.title === "Preitaart")?.ingredients).toEqual(["3 eieren"]));
});
