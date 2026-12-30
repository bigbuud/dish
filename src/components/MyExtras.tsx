import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Camera, ImagePlus, Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { MAX_PHOTOS, type Recipe } from "@/lib/recipes";
import { addOwnPhoto, saveMyNote } from "@/lib/recipes.functions";
import { compressImage } from "@/lib/image";
import { listNotes, noteDate } from "@/lib/notes";

/** Eigen notities en foto's bij een recept, los van het recept zelf. */
export function MyExtras({ recipe }: { recipe: Recipe }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["recipes"] });
  const saveFn = useServerFn(saveMyNote);
  const addFn = useServerFn(addOwnPhoto);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const notes = [...listNotes(recipe)].reverse(); // nieuwste eerst
  const photos = recipe.photos ?? [];

  const notesMut = useMutation({
    mutationFn: (text: string) => saveFn({ data: { id: recipe.id, note: { text } } }),
    onSuccess: async () => {
      await refresh();
      setDraft("");
      toast.success("Notitie toegevoegd");
    },
    onError: () => toast.error("Notitie bewaren is niet gelukt"),
  });

  const photoMut = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
        await addFn({ data: { id: recipe.id, image: await compressImage(file) } });
      }
    },
    onError: () => toast.error("Niet alle foto's konden bewaard worden"),
    onSettled: refresh,
  });

  function pick(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length) photoMut.mutate(files);
  }

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <h2 className="mb-3">Mijn notities en foto's</h2>
      {notes.length > 0 && (
        <ul className="mb-4 space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="wobbly-sm border-2 border-foreground/10 bg-accent/40 px-4 py-2">
              {n.date && <p className="font-display text-lg font-bold text-muted-foreground">{noteDate(n.date)}</p>}
              <p className="whitespace-pre-wrap break-words">{n.text}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="print:hidden">
        <textarea
          className="field min-h-20 w-full"
          aria-label="Nieuwe notitie"
          placeholder="Nieuwe notitie, bv. volgende keer 5 minuten langer bakken…"
          maxLength={10000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <button className="btn-primary" disabled={!draft.trim() || notesMut.isPending} onClick={() => notesMut.mutate(draft)}>Notitie toevoegen</button>
          {(notes.length > 0 || photos.length > 0) && (
            <Link to="/recepten/$id/edit" params={{ id: recipe.id }} hash="mijn-notities" className="btn-ghost"><Pencil className="h-4 w-4" /> Aanpassen of verwijderen</Link>
          )}
        </div>
      </div>

      {photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((name) => (
            <li key={name}>
              <button className="block w-full" onClick={() => setOpen(name)} aria-label="Foto vergroten">
                <img src={`/api/foto/${name}`} alt="Eigen foto" className="wobbly-sm aspect-square w-full border-2 border-foreground/80 object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target)} />
      <input ref={picker} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target)} />
      <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
        {photos.length < MAX_PHOTOS && (
          <>
            <button className="btn-outline" disabled={photoMut.isPending} onClick={() => camera.current?.click()}><Camera className="h-4 w-4" /> Foto maken</button>
            <button className="btn-outline" disabled={photoMut.isPending} onClick={() => picker.current?.click()}><ImagePlus className="h-4 w-4" /> Foto kiezen</button>
          </>
        )}
        {photoMut.isPending && <Loader2 className="h-5 w-5 animate-spin" aria-label="Foto wordt bewaard" />}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 print:hidden" role="dialog" aria-label="Foto" onClick={() => setOpen(null)}>
          <img src={`/api/foto/${open}`} alt="Eigen foto" className="max-h-full max-w-full object-contain" />
          <button className="btn absolute right-4 top-4 h-10 w-10 bg-card p-0 text-foreground" aria-label="Sluiten"><X className="h-5 w-5" /></button>
        </div>
      )}
    </section>
  );
}
