import { createFileRoute } from "@tanstack/react-router";

/** De foto van een recept als gewoon bestand, zodat ze niet in de receptenlijst hoeft mee te reizen. */
export const Route = createFileRoute("/api/recept-foto/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { isAuthed } = await import("@/lib/auth.server");
        if (!(await isAuthed())) return new Response("Niet ingelogd", { status: 401 });
        const { readImage } = await import("@/lib/store.server");
        const m = (await readImage(params.id))?.match(/^data:(image\/(?:jpeg|png|webp|gif|avif));base64,(.*)$/s);
        if (!m) return new Response("Niet gevonden", { status: 404 });
        return new Response(Buffer.from(m[2], "base64") as unknown as BodyInit, {
          // De link bevat ?v=<laatste wijziging>, dus lang bewaren mag.
          headers: { "content-type": m[1], "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
        });
      },
    },
  },
});
