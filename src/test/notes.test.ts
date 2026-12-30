import { describe, expect, it } from "vitest";
import { listNotes, removeNote, upsertNote } from "@/lib/notes";
import type { Recipe } from "@/lib/recipes";

const make = (extra: Partial<Recipe>) => ({ id: "1", ...extra }) as Recipe;

describe("eigen notities", () => {
  it("toont het oude tekstveld als notitie zonder datum", () =>
    expect(listNotes(make({ myNotes: "oud" }))).toEqual([{ id: "oud", text: "oud", date: "" }]));
  it("behoudt de oude notitie bij een nieuwe", () => {
    const r = make({ myNotes: "oud" });
    upsertNote(r, { id: "n", text: "nieuw", date: "2026-12-30" });
    expect(listNotes(r).map((n) => n.text)).toEqual(["oud", "nieuw"]);
    expect(r.myNotes).toBeUndefined();
  });
  it("past aan, verwijdert en zet terug op de juiste plaats", () => {
    const a = { id: "a", text: "a", date: "2026-01-01" };
    const b = { id: "b", text: "b", date: "2026-02-01" };
    const r = make({ noteList: [a, b] });
    upsertNote(r, { ...a, text: "a2" });
    removeNote(r, "a");
    expect(listNotes(r)).toEqual([b]);
    upsertNote(r, a);
    expect(listNotes(r)).toEqual([a, b]);
  });
  it("laat een verwijderde oude notitie niet terugkomen", () => {
    const r = make({ myNotes: "oud" });
    removeNote(r, "oud");
    expect(listNotes(r)).toEqual([]);
  });
});
