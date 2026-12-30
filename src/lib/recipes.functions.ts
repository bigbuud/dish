import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { MAX_PHOTOS, recipeInputSchema, withImageLink, type Recipe } from "./recipes";
import { removeNote, upsertNote } from "./notes";
import { requireAuth } from "./auth.functions";

const store = () => import("./store.server");

export const listRecipes = createServerFn({ method: "GET" }).middleware([requireAuth]).handler(async () => {
  const { readRecipes } = await store();
  return (await readRecipes()).map(withImageLink);
});

export const getRecipe = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const { readRecipes } = await store();
    return (await readRecipes()).find((r) => r.id === data.id) ?? null;
  });

export const saveRecipe = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(recipeInputSchema)
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    return mutateRecipes((all) => {
      const now = new Date().toISOString();
      const { id, ...fields } = data;
      const existing = id ? all.find((r) => r.id === id) : undefined;
      if (existing) {
        Object.assign(existing, fields, { updatedAt: now });
        return existing;
      }
      const created: Recipe = {
        ...fields, id: crypto.randomUUID(), rating: 0, favorite: false, createdAt: now, updatedAt: now,
      };
      all.push(created);
      return created;
    });
  });

export const updateRecipeMeta = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string(), favorite: z.boolean().optional(), needsReview: z.boolean().optional(), rating: z.number().int().min(0).max(5).optional() }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    return mutateRecipes((all) => {
      const r = all.find((x) => x.id === data.id);
      if (!r) throw new Error("Recept niet gevonden");
      if (data.favorite !== undefined) r.favorite = data.favorite;
      if (data.rating !== undefined) r.rating = data.rating;
      if (data.needsReview !== undefined) r.needsReview = data.needsReview;
      return r;
    });
  });

/** Zet de foto van een geïmporteerd recept, zonder een bestaande foto te overschrijven. */
export const addRecipePhoto = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string(), image: z.string().startsWith("data:image/jpeg;base64,").max(8_000_000) }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    await mutateRecipes((all) => {
      const r = all.find((x) => x.id === data.id);
      if (r && !r.image) {
        r.image = data.image;
        r.updatedAt = new Date().toISOString();
      }
    });
    return { ok: true };
  });

// Notities wijzigen `updatedAt` niet: anders herlaadt het bewerkformulier en ben je niet-bewaarde wijzigingen kwijt.
export const saveMyNote = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({
    id: z.string(),
    // Zonder id is het een nieuwe notitie.
    note: z.object({ id: z.string().max(50).optional(), text: z.string().trim().min(1).max(10000), date: z.string().max(40).optional() }),
  }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    await mutateRecipes((all) => {
      const r = all.find((x) => x.id === data.id);
      if (!r) throw new Error("Recept niet gevonden");
      const { id, text, date } = data.note;
      upsertNote(r, { id: id ?? crypto.randomUUID(), text, date: date ?? new Date().toISOString() });
    });
    return { ok: true };
  });

export const deleteMyNote = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string(), noteId: z.string().max(50) }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    await mutateRecipes((all) => {
      const r = all.find((x) => x.id === data.id);
      if (r) removeNote(r, data.noteId);
    });
    return { ok: true };
  });

export const addOwnPhoto = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string(), image: z.string().startsWith("data:image/jpeg;base64,").max(8_000_000) }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    const { writePhoto, removePhotos } = await import("./photos.server");
    const name = await writePhoto(data.image);
    try {
      await mutateRecipes((all) => {
        const r = all.find((x) => x.id === data.id);
        if (!r) throw new Error("Recept niet gevonden");
        if ((r.photos?.length ?? 0) >= MAX_PHOTOS) throw new Error("Te veel foto's bij dit recept");
        r.photos = [...(r.photos ?? []), name];
        r.updatedAt = new Date().toISOString();
      });
    } catch (e) {
      await removePhotos([name]);
      throw e;
    }
    return { ok: true };
  });

export const deleteOwnPhoto = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string(), name: z.string().max(100) }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    const found = await mutateRecipes((all) => {
      const r = all.find((x) => x.id === data.id);
      if (!r?.photos?.includes(data.name)) return false;
      r.photos = r.photos.filter((n) => n !== data.name);
      return true;
    });
    if (found) {
      const { removePhotos } = await import("./photos.server");
      await removePhotos([data.name]);
    }
    return { ok: true };
  });

/** "Ongedaan maken" na het verwijderen van een eigen foto. */
export const restoreOwnPhoto = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string(), name: z.string().max(100) }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    const { restorePhoto, removePhotos } = await import("./photos.server");
    if (!(await restorePhoto(data.name))) throw new Error("Foto niet gevonden");
    const added = await mutateRecipes((all) => {
      const r = all.find((x) => x.id === data.id);
      if (!r) return false;
      if (!r.photos?.includes(data.name)) r.photos = [...(r.photos ?? []), data.name];
      return true;
    });
    if (!added) await removePhotos([data.name]);
    return { ok: true };
  });

export const deleteRecipe = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const { mutateRecipes } = await store();
    const photos = await mutateRecipes((all) => {
      const i = all.findIndex((r) => r.id === data.id);
      return i >= 0 ? (all.splice(i, 1)[0].photos ?? []) : [];
    });
    const { removePhotos } = await import("./photos.server");
    await removePhotos(photos);
    return { ok: true };
  });

export const recipesQuery = () => queryOptions({ queryKey: ["recipes"], queryFn: () => listRecipes() });
export const recipeQuery = (id: string) =>
  queryOptions({ queryKey: ["recipes", id], queryFn: () => getRecipe({ data: { id } }) });
