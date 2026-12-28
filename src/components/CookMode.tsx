import { useEffect, useRef, useState, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, Timer, X } from "lucide-react";
import type { Recipe } from "@/lib/recipes";

const TIMER_MINUTES = [5, 10, 15, 30];

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function CookTimer() {
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const end = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const update = () => {
      const left = Math.max(0, Math.ceil(((end.current ?? Date.now()) - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        end.current = null;
        setRunning(false);
      }
    };
    update();
    const interval = window.setInterval(update, 250);
    return () => window.clearInterval(interval);
  }, [running]);

  function start(minutes: number) {
    const seconds = minutes * 60;
    setDuration(seconds);
    setRemaining(seconds);
    end.current = Date.now() + seconds * 1000;
    setRunning(true);
  }

  function toggle() {
    if (running) {
      const left = Math.max(0, Math.ceil(((end.current ?? Date.now()) - Date.now()) / 1000));
      setRemaining(left);
      end.current = null;
      setRunning(false);
      return;
    }
    const seconds = remaining || duration;
    if (!seconds) return;
    setRemaining(seconds);
    end.current = Date.now() + seconds * 1000;
    setRunning(true);
  }

  function reset() {
    end.current = null;
    setRunning(false);
    setRemaining(duration);
  }

  const finished = duration > 0 && remaining === 0;

  return (
    <div className="relative">
      <button type="button" className="btn-ghost relative z-50 h-10 min-w-10 gap-1 px-2" aria-label="Timer" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Timer className="h-5 w-5" />
        {duration > 0 && <span className={`font-sans text-sm tabular-nums ${finished ? "text-destructive" : ""}`}>{formatTime(remaining)}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
          <div className="card absolute right-0 top-full z-50 mt-2 w-48 p-3">
            {duration > 0 ? (
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-display text-2xl font-bold tabular-nums">{finished ? "Klaar!" : formatTime(remaining)}</span>
                <button type="button" className="btn-ghost h-8 w-8 p-0" aria-label="Timer resetten" onClick={reset}><RotateCcw className="h-4 w-4" /></button>
              </div>
            ) : (
              <p className="mb-2 font-display text-xl font-bold">Timer starten</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {TIMER_MINUTES.map((minutes) => (
                <button key={minutes} type="button" className="btn-outline px-2 py-1 text-base" onClick={() => start(minutes)}>{minutes} min</button>
              ))}
            </div>
            {duration > 0 && (
              <button type="button" className="btn-ghost mt-2 w-full px-2 py-1 text-base" onClick={toggle}>
                {running ? "Pauze" : finished ? "Opnieuw" : remaining === duration ? "Start" : "Hervat"}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Fullscreen step-by-step view that keeps the screen awake. */
export function CookMode({ recipe, ingredients, onClose }: { recipe: Recipe; ingredients: string[]; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [awake, setAwake] = useState(false);
  const total = recipe.steps.length;
  const touch = useRef<{ x: number; y: number } | null>(null);

  const next = () => setStep((s) => Math.min(total, s + 1));
  const prev = () => setStep((s) => Math.max(0, s - 1));

  // Vegen: naar links = volgende stap, naar rechts = vorige. Verticaal scrollen blijft werken.
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touch.current = t ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    const t = e.changedTouches[0];
    touch.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) next();
    else prev();
  };

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock?.request("screen");
        setAwake(!!lock);
      } catch { setAwake(false); }
    };
    const onVis = () => document.visibilityState === "visible" && acquire();
    acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); lock?.release(); };
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setStep((s) => Math.min(total, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [total, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top)]">
      <header className="flex items-center justify-between border-b-2 border-foreground px-5 py-3">
        <div className="min-w-0">
          <p className="font-display text-xl font-bold text-destructive">Kookmodus {awake && "· scherm blijft aan"}</p>
          <h2 className="line-clamp-2 text-3xl">{recipe.title}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <CookTimer />
          <button className="btn-ghost h-11 w-11 p-0" onClick={onClose} aria-label="Sluiten"><X className="h-5 w-5" /></button>
        </div>
      </header>
      <main className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto p-5" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="m-auto w-full max-w-3xl">
          {step === 0 ? (
            <>
              <h2 className="mb-4"><span className="scribble">Klaarzetten</span></h2>
              <ul className="grid grid-cols-1 gap-x-8 gap-y-2 text-xl sm:grid-cols-2">
                {ingredients.map((i, n) => <li key={n} className="border-b border-border py-1">{i}</li>)}
              </ul>
            </>
          ) : (
            <>
              <p className="mb-4 font-display text-8xl font-bold text-destructive">{step}<span className="text-4xl text-muted-foreground">/{total}</span></p>
              <p className="text-3xl leading-relaxed sm:text-4xl">{recipe.steps[step - 1]}</p>
            </>
          )}
        </div>
      </main>
      <footer className="flex items-center gap-3 border-t-2 border-foreground p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4">
        <button className="btn-outline shrink-0 px-4 py-2 text-base sm:px-6 sm:py-3" disabled={step === 0} onClick={prev} aria-label="Vorige">
          <ChevronLeft className="h-5 w-5" /> <span className="hidden min-[380px]:inline">Vorige</span>
        </button>
        <div className="h-3 min-w-0 flex-1 overflow-hidden rounded-full border-2 border-foreground bg-card" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={step}>
          <div className="h-full bg-accent transition-all" style={{ width: `${total ? (step / total) * 100 : 100}%` }} />
        </div>
        {step < total ? (
          <button className="btn-primary shrink-0 px-4 py-2 text-base sm:px-6 sm:py-3" onClick={next} aria-label="Volgende">
            <span className="hidden min-[380px]:inline">Volgende</span> <ChevronRight className="h-5 w-5" />
          </button>
        ) : (
          <button className="btn-primary shrink-0 px-4 py-2 text-base sm:px-6 sm:py-3" onClick={onClose}>Smakelijk!</button>
        )}
      </footer>
    </div>
  );
}
