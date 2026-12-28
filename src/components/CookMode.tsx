import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { BellRing, ChevronLeft, ChevronRight, RotateCcw, Timer, Volume2, X } from "lucide-react";
import type { Recipe } from "@/lib/recipes";

const TIMER_RADIUS = 38;
const TIMER_CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS;

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const time = `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return hours > 0 ? `${String(hours).padStart(2, "0")}:${time}` : time;
}

function CookTimer() {
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState("0");
  const [minutes, setMinutes] = useState("5");
  const [duration, setDuration] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const end = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const alerted = useRef(false);

  const playAlarm = useCallback(() => {
    const element = audioRef.current;
    if (!element) return;
    element.currentTime = 0;
    element.muted = false;
    setAudioBlocked(false);
    try {
      const playback = element.play();
      if (playback) void playback.catch(() => setAudioBlocked(true));
    } catch {
      setAudioBlocked(true);
    }
  }, []);

  function primeAudio() {
    const element = audioRef.current;
    if (!element) return;
    element.muted = true;
    try {
      const playback = element.play();
      if (playback) {
        void playback.then(() => {
          element.pause();
          element.currentTime = 0;
          element.muted = false;
        }).catch(() => {
          element.muted = false;
        });
      }
    } catch {
      element.muted = false;
    }
  }

  useEffect(() => {
    if (!running) return;
    const update = () => {
      const left = Math.max(0, Math.ceil(((end.current ?? Date.now()) - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        end.current = null;
        setRunning(false);
        if (!alerted.current) {
          alerted.current = true;
          playAlarm();
        }
      }
    };
    update();
    const interval = window.setInterval(update, 250);
    return () => window.clearInterval(interval);
  }, [running, playAlarm]);

  const parsedHours = Math.min(99, Math.max(0, Math.floor(Number(hours) || 0)));
  const parsedMinutes = Math.min(59, Math.max(0, Math.floor(Number(minutes) || 0)));
  const customSeconds = parsedHours * 3600 + parsedMinutes * 60;
  const finished = duration > 0 && remaining === 0;
  const progress = duration > 0 ? Math.min(1, remaining / duration) : customSeconds > 0 ? 1 : 0;
  const displaySeconds = duration > 0 ? remaining : customSeconds;
  const centerLabel = finished ? "Klaar!" : displaySeconds > 0 ? formatTime(displaySeconds) : "Timer";
  const status = duration === 0 ? "Zet je timer" : finished ? "Timer afgelopen" : running ? "Timer loopt" : "Gepauzeerd";
  const toggleLabel = running ? "Pauze" : finished ? "Opnieuw" : remaining === duration ? "Start" : "Hervat";

  function start(seconds: number) {
    if (seconds <= 0) return;
    alerted.current = false;
    setAlertDismissed(false);
    setAudioBlocked(false);
    primeAudio();
    setDuration(seconds);
    setRemaining(seconds);
    end.current = Date.now() + seconds * 1000;
    setRunning(true);
  }

  function startCustom() {
    setHours(String(parsedHours));
    setMinutes(String(parsedMinutes));
    start(customSeconds);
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
    alerted.current = false;
    setAlertDismissed(false);
    setAudioBlocked(false);
    primeAudio();
    setRemaining(seconds);
    end.current = Date.now() + seconds * 1000;
    setRunning(true);
  }

  function reset() {
    end.current = null;
    alerted.current = false;
    setAlertDismissed(false);
    setRunning(false);
    setRemaining(duration);
  }

  function clear() {
    end.current = null;
    alerted.current = false;
    setAlertDismissed(false);
    setRunning(false);
    setDuration(0);
    setRemaining(0);
  }

  return (
    <div className="relative">
      <audio ref={audioRef} src="/timer.mp3" preload="auto" />
      <button type="button" className="btn-ghost relative z-50 h-10 min-w-10 gap-1 px-2" aria-label="Timer" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Timer className="h-5 w-5" />
        {duration > 0 && <span className={`font-sans text-sm tabular-nums ${finished ? "text-destructive" : ""}`}>{formatTime(remaining)}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
          <div className="card absolute right-0 top-full z-50 mt-2 w-64 p-4">
            <div className="flex items-center gap-3">
              <div className="relative h-24 w-24 shrink-0">
                <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90" aria-hidden="true">
                  <circle cx="50" cy="50" r="46" fill="none" stroke="var(--border)" strokeWidth="1" strokeDasharray="1 4" />
                  <circle cx="50" cy="50" r={TIMER_RADIUS} fill="none" stroke="var(--muted)" strokeWidth="7" />
                  <circle cx="50" cy="50" r={TIMER_RADIUS} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" strokeDasharray={TIMER_CIRCUMFERENCE} strokeDashoffset={TIMER_CIRCUMFERENCE * (1 - progress)} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <Timer className="mb-1 h-4 w-4 text-primary" />
                  <span className={`font-display font-bold leading-none tabular-nums ${finished ? "text-base" : "text-lg"}`}>{centerLabel}</span>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-bold leading-tight">{status}</p>
                {duration === 0 ? (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="text-sm text-muted-foreground">Uren
                      <input type="number" min="0" max="99" inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} className="field mt-1 px-2 py-1 text-center text-lg" />
                    </label>
                    <label className="text-sm text-muted-foreground">Minuten
                      <input type="number" min="0" max="59" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} className="field mt-1 px-2 py-1 text-center text-lg" />
                    </label>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">{formatTime(duration)} ingesteld</p>
                )}
              </div>
            </div>
            {duration === 0 ? (
              <button type="button" className="btn-primary mt-4 w-full" disabled={customSeconds === 0} onClick={startCustom}><Timer className="h-4 w-4" />Start timer</button>
            ) : (
              <>
                <div className="mt-4 flex gap-2">
                  <button type="button" className="btn-primary flex-1" onClick={toggle}>{toggleLabel}</button>
                  <button type="button" className="btn-outline px-3" aria-label="Timer resetten" onClick={reset}><RotateCcw className="h-4 w-4" /></button>
                </div>
                <button type="button" className="btn-ghost mt-2 w-full px-2 py-1 text-base" onClick={clear}>Andere tijd instellen</button>
              </>
            )}
          </div>
        </>
      )}
      {finished && !alertDismissed && (
        <div role="alert" className="fixed inset-x-4 top-20 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border-2 border-destructive bg-destructive p-4 text-destructive-foreground shadow-card">
          <BellRing className="h-7 w-7 shrink-0 motion-safe:animate-pulse" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl font-bold">Timer afgelopen!</p>
            <p className="text-sm">Je kunt nu verder koken.</p>
          </div>
          {audioBlocked && (
            <button type="button" className="btn-outline shrink-0 px-3 py-1 text-base" onClick={playAlarm}><Volume2 className="h-4 w-4" />Geluid</button>
          )}
          <button type="button" className="shrink-0 rounded-full p-2 text-destructive-foreground transition hover:bg-card/20" aria-label="Melding sluiten" onClick={() => setAlertDismissed(true)}><X className="h-5 w-5" /></button>
        </div>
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
