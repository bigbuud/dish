import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, ClipboardCheck, Clock, Heart, Search, Users, WheatOff } from "lucide-react";
import { CATEGORIES, categoryLabel } from "@/lib/recipes";
import { searchRecipes } from "@/lib/search";
import { recipesQuery } from "@/lib/recipes.functions";
import { Stars } from "@/components/Stars";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dish — mijn recepten" },
      { name: "description", content: "Zoek in je recepten op naam, ingrediënt of soort: soep, hoofdgerecht, dessert, gebak & brood." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(recipesQuery()),
  component: Index,
});

type Sort = "nieuw" | "az" | "rating";

function Index() {
  const { data: recipes } = useSuspenseQuery(recipesQuery());
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("alle");
  const [favOnly, setFavOnly] = useState(false);
  const [gfOnly, setGfOnly] = useState(false);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("nieuw");

  const hits = useMemo(() => searchRecipes(recipes, q), [recipes, q]);
  const byId = useMemo(() => new Map(hits?.map((h) => [h.recipe.id, h])), [hits]);

  const filtered = useMemo(() => {
    return recipes
      .filter((r) => cat === "alle" || r.category === cat)
      .filter((r) => !favOnly || r.favorite)
      .filter((r) => !gfOnly || r.glutenFree)
      .filter((r) => !reviewOnly || r.needsReview)
      .filter((r) => !hits || byId.has(r.id))
      // Bij zoeken eerst de beste treffers; de gekozen volgorde beslist bij gelijke stand.
      .sort((a, b) =>
        (byId.get(b.id)?.score ?? 0) - (byId.get(a.id)?.score ?? 0) || (sort === "az" ? a.title.localeCompare(b.title, "nl") : sort === "rating" ? b.rating - a.rating : b.createdAt.localeCompare(a.createdAt)),
      );
  }, [recipes, hits, byId, cat, favOnly, gfOnly, reviewOnly, sort]);

  const reviewCount = recipes.filter((r) => r.needsReview).length;
  const count = (id: string) => recipes.filter((r) => r.category === id).length;

  return (
    <main className="page mx-auto max-w-6xl pb-20 pt-8 sm:pt-10">
      <section className="relative overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground shadow-card sm:px-10 sm:py-10">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-accent/20" aria-hidden="true" />
        <div className="absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-secondary/20" aria-hidden="true" />
        <BookOpen className="absolute -bottom-8 right-6 hidden h-52 w-52 rotate-12 text-primary-foreground/10 sm:block" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <p className="font-display text-xl font-bold uppercase tracking-[0.16em] text-accent">Jouw receptenboek</p>
          <h1 className="mt-3 text-5xl leading-[0.95] sm:text-6xl">Wat <span className="text-accent">koken</span> we?</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-primary-foreground/75">Bewaar je favoriete gerechten, ontdek nieuwe recepturen en kook met een overzichtelijk schrift.</p>
          <div className="mt-6">
            <span className="flex items-center gap-2 text-primary-foreground/75">
              <BookOpen className="h-5 w-5" /> {recipes.length} {recipes.length === 1 ? "recept" : "recepten"} in je schrift
            </span>
          </div>
        </div>
      </section>

      <section className="card mt-8 p-3 sm:p-4" aria-label="Recepten zoeken en sorteren">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground/60" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek, bv. kip prei…" aria-label="Recepten zoeken" className="field border-foreground/20 bg-background/70 py-3 pl-12 shadow-none" />
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field border-foreground/20 bg-background/70 sm:w-56" aria-label="Sorteren">
            <option value="nieuw">Nieuwste eerst</option>
            <option value="az">Alfabetisch</option>
            <option value="rating">Beste beoordeling</option>
          </select>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap gap-2" aria-label="Filter op soort">
        <button className={`chip ${cat === "alle" ? "chip-active" : ""}`} aria-pressed={cat === "alle"} onClick={() => setCat("alle")}>Alle ({recipes.length})</button>
        {CATEGORIES.map((c) => (
          <button key={c.id} className={`chip ${cat === c.id ? "chip-active" : ""}`} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label} ({count(c.id)})</button>
        ))}
        <button className={`chip flex items-center gap-1.5 ${favOnly ? "chip-active" : ""}`} aria-pressed={favOnly} onClick={() => setFavOnly(!favOnly)}>
          <Heart className={`h-4 w-4 ${favOnly ? "fill-current" : ""}`} /> Favorieten
        </button>
        <button className={`chip flex items-center gap-1.5 ${gfOnly ? "chip-active" : ""}`} aria-pressed={gfOnly} onClick={() => setGfOnly(!gfOnly)}>
          <WheatOff className="h-4 w-4" /> Glutenvrij ({recipes.filter((r) => r.glutenFree).length})
        </button>
        {reviewCount > 0 && (
          <button className={`chip flex items-center gap-1.5 ${reviewOnly ? "chip-active" : ""}`} aria-pressed={reviewOnly} onClick={() => setReviewOnly(!reviewOnly)}>
            <ClipboardCheck className="h-4 w-4" /> Te controleren ({reviewCount})
          </button>
        )}
      </div>

      <div className="mt-10 flex items-end justify-between gap-4">
        <div>
          <p className="font-display text-xl font-bold text-destructive">Uit je schrift</p>
          <h2 className="mt-1">Mijn recepten</h2>
        </div>
        <span className="pb-1 text-muted-foreground">{filtered.length} {filtered.length === 1 ? "recept" : "recepten"}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center gap-4 px-6 py-16 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-primary">
            <BookOpen className="h-8 w-8" />
          </span>
          <h2>{recipes.length ? "Niets gevonden" : "Je schrift is nog leeg"}</h2>
          <p className="max-w-sm text-muted-foreground">{recipes.length ? "Probeer een ander zoekwoord of soort." : "Scan een recept met je camera of typ er zelf een in."}</p>
          {!recipes.length && <Link to="/recepten/nieuw" className="btn-primary mt-2">Eerste recept toevoegen</Link>}
        </div>
      ) : (
        <div className="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <Link key={r.id} to="/recepten/$id" params={{ id: r.id }} className="note group flex flex-col overflow-hidden">
              <div className="relative aspect-[4/3] overflow-hidden border-b-2 border-foreground/10 bg-muted">
                {r.image ? (
                  <img src={r.image} alt={r.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                ) : (
                  <div className="relative flex h-full items-center justify-center overflow-hidden bg-secondary">
                    <span className="font-display text-8xl text-foreground/60">{r.title.charAt(0).toUpperCase()}</span>
                    <BookOpen className="absolute -bottom-5 -right-4 h-28 w-28 rotate-12 text-foreground/10" aria-hidden="true" />
                  </div>
                )}
                <span className="absolute left-3 top-3 wobbly-sm border-2 border-foreground/80 bg-card/95 px-2.5 py-0.5 font-display text-lg font-bold leading-tight shadow-sm">{categoryLabel(r.category)}</span>
                {r.glutenFree && <span className="absolute bottom-3 left-3 wobbly-sm flex items-center gap-1 border-2 border-foreground/80 bg-card px-2 py-0.5 font-display text-lg font-bold leading-tight"><WheatOff className="h-4 w-4" /> Glutenvrij</span>}
                {r.needsReview && <span className="absolute bottom-3 right-3 wobbly-sm flex items-center gap-1 border-2 border-foreground/80 bg-destructive px-2 py-0.5 font-display text-lg font-bold leading-tight text-destructive-foreground"><ClipboardCheck className="h-4 w-4" /> Te controleren</span>}
                {r.favorite && <Heart className="absolute right-3 top-3 h-7 w-7 fill-destructive text-destructive drop-shadow" />}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-3xl leading-none transition-colors group-hover:text-destructive">{r.title}</h3>
                {byId.get(r.id)?.ingredients.length ? (
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">Met: {byId.get(r.id)!.ingredients.slice(0, 4).join(" · ")}</p>
                ) : null}
                <div className="mt-4 flex items-center justify-between gap-3 text-muted-foreground">
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1.5"><Users className="h-4 w-4" />{r.servings} pers.</span>
                    {r.prepMinutes ? <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />{r.prepMinutes} min</span> : null}
                  </span>
                  {r.rating > 0 && <Stars value={r.rating} size={14} />}
                </div>
                <span className="mt-5 flex items-center gap-2 font-display text-xl font-bold text-primary">Bekijk recept <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
