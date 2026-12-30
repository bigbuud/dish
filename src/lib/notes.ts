// Eigen notities bij een recept: losse notities met een datum.
import type { MyNote, Recipe } from "./recipes";

/** Oudere recepten hadden één tekstveld `myNotes`: dat telt als één notitie zonder datum. Oudste eerst. */
export function listNotes(r: Pick<Recipe, "noteList" | "myNotes">): MyNote[] {
  if (r.noteList) return r.noteList;
  return r.myNotes?.trim() ? [{ id: "oud", text: r.myNotes, date: "" }] : [];
}

/** Voegt een notitie toe of vervangt die met hetzelfde id. */
export function upsertNote(r: Recipe, note: MyNote): void {
  const others = listNotes(r).filter((n) => n.id !== note.id);
  r.noteList = [...others, note].sort((a, b) => a.date.localeCompare(b.date));
  delete r.myNotes;
}

export function removeNote(r: Recipe, noteId: string): void {
  r.noteList = listNotes(r).filter((n) => n.id !== noteId);
  delete r.myNotes;
}

export const noteDate = (date: string) =>
  date ? new Date(date).toLocaleDateString("nl-BE", { day: "numeric", month: "long", year: "numeric" }) : "";

/** "30 december 2026: 5 minuten langer bakken", voor delen en de pdf. */
export const noteLine = (n: MyNote) => (n.date ? `${noteDate(n.date)}: ${n.text}` : n.text);
