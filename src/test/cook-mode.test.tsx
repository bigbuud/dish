import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CookMode } from "@/components/CookMode";
import type { Recipe } from "@/lib/recipes";

const recipe: Recipe = {
  id: "1",
  title: "Tomatensoep",
  category: "soep",
  servings: 4,
  prepMinutes: 30,
  ingredients: ["1 ui", "500 g tomaten"],
  steps: ["Snipper de ui.", "Kook de soep."],
  notes: "",
  glutenFree: false,
  needsReview: false,
  image: null,
  rating: 0,
  favorite: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function mockAudio() {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  return play;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("CookMode timer", () => {
  it("starts, counts down, pauses and resets", () => {
    vi.useFakeTimers();
    mockAudio();
    render(<CookMode recipe={recipe} ingredients={recipe.ingredients} onClose={() => undefined} />);

    fireEvent.click(screen.getByRole("button", { name: "Timer" }));
    fireEvent.change(screen.getByLabelText("Uren"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Minuten"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    expect(screen.getAllByText("01:30:00").length).toBeGreaterThan(0);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getAllByText("01:29:59").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Pauze" }));
    expect(screen.getByRole("button", { name: "Hervat" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Timer resetten" }));
    expect(screen.getAllByText("01:30:00").length).toBeGreaterThan(0);
  });

  it("shows a visual alert and plays the sound when the timer finishes", () => {
    vi.useFakeTimers();
    const play = mockAudio();
    render(<CookMode recipe={recipe} ingredients={recipe.ingredients} onClose={() => undefined} />);

    fireEvent.click(screen.getByRole("button", { name: "Timer" }));
    fireEvent.change(screen.getByLabelText("Minuten"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    play.mockClear();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Timer afgelopen!");
    expect(play).toHaveBeenCalled();
  });
});
