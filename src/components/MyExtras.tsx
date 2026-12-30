import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { MAX_PHOTOS, type Recipe } from "@/lib/recipes";
import { addOwnPhoto, deleteOwnPhoto, restoreOwnPhoto, saveMyNotes } from "@/lib/recipes.functions";
import { compressImage } from "@/lib/image";

/** Eigen notities en foto's bij een recept, los van het recept zelf. */
export function MyExtras({ recipe }: { recipe: Recipe }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["recipes"] });
  const saveFn = useServerFn(saveMyNotes);
  const addFn = useServerFn(addOwnPhoto);
  const deleteFn = useServerFn(deleteOwnPhoto);
  const restoreFn = useServerFn(restoreOwnPhoto);
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const saved = recipe.myNotes ?? "";
  const notes = draft ?? saved;
  const photos = recipe.photos ?? [];

  const notesMut = useMutation({
    mutationFn: (text: string) => saveFn({ data: { id: recipe.id, myNotes: text } }),
    onSuccess: async () => {
      await refresh();
      setDraft(null);
      toast.success("Notities bewaard");
    },
    onError: () => toast.error("Notities bewaren is niet gelukt"),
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

  const removeMut = useMutation({
    mutationFn: (name: string) => deleteFn({ data: { id: recipe.id, name } }),
    onSuccess: async (_, name) => {
      close();
      await refresh();
      toast.success("Foto verwijderd", {
        duration: 10000,
        action: {
          label: "Ongedaan maken",
          onClick: () => {
            restoreFn({ data: { id: recipe.id, name } }).then(refresh, () => toast.error("Terugzetten is niet gelukt"));
          },
        },
      });
    },
    onError: () => toast.error("Foto verwijderen is niet gelukt"),
  });

  function close() {
    setOpen(null);
    setConfirming(false);
  }

  function pick(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length) photoMut.mutate(files);
  }

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <h2 className="mb-3">Mijn notities en foto's</h2>
      <textarea
        className="field min-h-28 w-full print:hidden"
        aria-label="Mijn notities"
        placeholder="Bv. volgende keer minder suiker, 5 minuten langer bakken…"
        maxLength={10000}
        value={notes}
        onChange={(e) => setDraft(e.target.value)}
      />
      <p className="hidden whitespace-pre-wrap print:block">{saved}</p>
      {notes !== saved && (
        <div className="mt-2 flex gap-2 print:hidden">
          <button className="btn-primary" disabled={notesMut.isPending} onClick={() => notesMut.mutate(notes)}>Notities bewaren</button>
          <button className="btn-outline" onClick={() => setDraft(null)}>Annuleren</button>
        </div>
      )}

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
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/85 p-4 print:hidden" role="dialog" aria-label="Foto" onClick={close}>
          <img src={`/api/foto/${open}`} alt="Eigen foto" className="min-h-0 max-w-full flex-1 object-contain" />
          <button className="btn absolute right-4 top-4 h-10 w-10 bg-card p-0 text-foreground" aria-label="Sluiten"><X className="h-5 w-5" /></button>
          {/* Verwijderen kan alleen hier, in twee stappen. */}
          <div className="flex flex-wrap items-center justify-center gap-3" onClick={(e) => e.stopPropagation()}>
            {confirming ? (
              <>
                <span className="w-full text-center text-white">Deze foto echt verwijderen?</span>
                <button className="btn-outline bg-card" onClick={() => setConfirming(false)}>Nee, behouden</button>
                <button className="btn-danger bg-card" disabled={removeMut.isPending} onClick={() => removeMut.mutate(open)}>Ja, verwijderen</button>
              </>
            ) : (
              <button className="btn-outline bg-card" onClick={() => setConfirming(true)}><Trash2 className="h-4 w-4" /> Foto verwijderen</button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
