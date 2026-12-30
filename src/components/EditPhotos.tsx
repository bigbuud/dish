import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Recipe } from "@/lib/recipes";
import { deleteOwnPhoto, restoreOwnPhoto } from "@/lib/recipes.functions";

/** Eigen foto's verwijderen: alleen op de bewerkpagina, in twee stappen en terug te draaien. */
export function EditPhotos({ recipe }: { recipe: Recipe }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["recipes"] });
  const deleteFn = useServerFn(deleteOwnPhoto);
  const restoreFn = useServerFn(restoreOwnPhoto);
  const [confirming, setConfirming] = useState<string | null>(null);

  const removeMut = useMutation({
    mutationFn: (name: string) => deleteFn({ data: { id: recipe.id, name } }),
    onSuccess: async (_, name) => {
      setConfirming(null);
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

  if (!recipe.photos?.length) return null;
  return (
    <section className="card mt-8 p-5 sm:p-6">
      <h2>Mijn foto's</h2>
      <p className="mb-4 text-muted-foreground">Verwijderen gebeurt meteen, ook zonder het recept te bewaren.</p>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {recipe.photos.map((name) => (
          <li key={name} className="flex flex-col gap-2">
            <img src={`/api/foto/${name}`} alt="Eigen foto" className="wobbly-sm aspect-square w-full border-2 border-foreground/80 object-cover" loading="lazy" />
            {confirming === name ? (
              <>
                <span className="text-center">Echt verwijderen?</span>
                <button type="button" className="btn-outline" onClick={() => setConfirming(null)}>Nee, behouden</button>
                <button type="button" className="btn-danger" disabled={removeMut.isPending} onClick={() => removeMut.mutate(name)}>Ja, verwijderen</button>
              </>
            ) : (
              <button type="button" className="btn-outline" onClick={() => setConfirming(name)}><Trash2 className="h-4 w-4" /> Verwijderen</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
