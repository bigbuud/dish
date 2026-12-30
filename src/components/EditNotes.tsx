import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { MyNote, Recipe } from "@/lib/recipes";
import { deleteMyNote, saveMyNote } from "@/lib/recipes.functions";
import { listNotes, noteDate } from "@/lib/notes";

/** Eigen notities aanpassen en verwijderen, op de bewerkpagina. */
export function EditNotes({ recipe }: { recipe: Recipe }) {
  const notes = listNotes(recipe);
  return (
    <section id="mijn-notities" className="card mt-8 scroll-mt-24 p-5 sm:p-6">
      <h2>Mijn notities</h2>
      {notes.length ? (
        <>
          <p className="mb-4 text-muted-foreground">Elke notitie bewaar of verwijder je apart, los van de knop "Recept bewaren".</p>
          <ul className="space-y-5">
            {[...notes].reverse().map((n) => <NoteEditor key={n.id} recipeId={recipe.id} note={n} />)}
          </ul>
        </>
      ) : (
        <p className="text-muted-foreground">Nog geen eigen notities. Toevoegen doe je op de receptpagina.</p>
      )}
    </section>
  );
}

function NoteEditor({ recipeId, note }: { recipeId: string; note: MyNote }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["recipes"] });
  const saveFn = useServerFn(saveMyNote);
  const deleteFn = useServerFn(deleteMyNote);
  const [text, setText] = useState(note.text);
  const [confirming, setConfirming] = useState(false);
  const changed = text.trim() !== note.text;

  const saveMut = useMutation({
    mutationFn: () => saveFn({ data: { id: recipeId, note: { ...note, text } } }),
    onSuccess: async () => {
      await refresh();
      setText(text.trim());
      toast.success("Notitie bewaard");
    },
    onError: () => toast.error("Notitie bewaren is niet gelukt"),
  });

  const deleteMut = useMutation({
    mutationFn: () => deleteFn({ data: { id: recipeId, noteId: note.id } }),
    onSuccess: async () => {
      // Deze regel verdwijnt na het verversen: daarom geen state meer aanraken in "Ongedaan maken".
      toast.success("Notitie verwijderd", {
        duration: 10000,
        action: {
          label: "Ongedaan maken",
          onClick: () => {
            saveFn({ data: { id: recipeId, note } }).then(refresh, () => toast.error("Terugzetten is niet gelukt"));
          },
        },
      });
      await refresh();
    },
    onError: () => toast.error("Notitie verwijderen is niet gelukt"),
  });

  return (
    <li>
      {note.date && <p className="mb-1 font-display text-xl font-bold text-muted-foreground">{noteDate(note.date)}</p>}
      <textarea className="field min-h-24 w-full" aria-label="Notitie" maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {changed && (
          <>
            <button type="button" className="btn-primary" disabled={!text.trim() || saveMut.isPending} onClick={() => saveMut.mutate()}>Notitie bewaren</button>
            <button type="button" className="btn-outline" onClick={() => setText(note.text)}>Annuleren</button>
          </>
        )}
        {confirming ? (
          <>
            <span className="ml-auto">Echt verwijderen?</span>
            <button type="button" className="btn-outline" onClick={() => setConfirming(false)}>Nee, behouden</button>
            <button type="button" className="btn-danger" disabled={deleteMut.isPending} onClick={() => deleteMut.mutate()}>Ja, verwijderen</button>
          </>
        ) : (
          <button type="button" className="btn-outline ml-auto" onClick={() => setConfirming(true)}><Trash2 className="h-4 w-4" /> Verwijderen</button>
        )}
      </div>
    </li>
  );
}
