import { createFileRoute } from "@tanstack/react-router";

/** Een eigen foto bij een recept. Alleen voor ingelogde gebruikers. */
export const Route = createFileRoute("/api/foto/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { isAuthed } = await import("@/lib/auth.server");
        if (!(await isAuthed())) return new Response("Niet ingelogd", { status: 401 });
        const { readPhoto } = await import("@/lib/photos.server");
        const photo = await readPhoto(params.name);
        if (!photo) return new Response("Niet gevonden", { status: 404 });
        return new Response(photo as unknown as BodyInit, {
          headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable" },
        });
      },
    },
  },
});
