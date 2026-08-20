"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  deckSummaries,
  defaultDeckId,
  getDeckById,
  slideDecks,
  type ActiveSlideContext,
  type DeckSlide,
  type DeckSummary,
  type SlideDeck,
} from "../lib/decks";

const STORAGE_KEY = "sophie.slide-deck-state.v1";

interface SlideDeckState {
  readonly activeDeckId: string;
  /** Zero-based internally. Public navigation is always one-based. */
  readonly indexByDeck: Readonly<Record<string, number>>;
}

interface StoredSlideDeckState {
  readonly version: 1;
  readonly activeDeckId: string;
  readonly indexByDeck: Readonly<Record<string, number>>;
}

export interface UseSlideDeckResult {
  readonly activeDeck: SlideDeck;
  readonly activeSlide: DeckSlide;
  readonly activeDeckId: string;
  /** One-based slide number. */
  readonly slideNumber: number;
  readonly deckSummaries: readonly DeckSummary[];
  readonly selectDeck: (deckId: string) => boolean;
  /** Returns the resulting one-based slide number. */
  readonly nextSlide: () => number;
  /** Returns the resulting one-based slide number. */
  readonly previousSlide: () => number;
  /** Accepts a one-based number and clamps it to the active deck. */
  readonly goToSlide: (slideNumber: number) => number;
  /** Reads refs, so tool callers receive the new slide immediately after navigation. */
  readonly getActiveSlideContext: () => ActiveSlideContext;
}

function defaultIndexByDeck(): Record<string, number> {
  return Object.fromEntries(slideDecks.map((deck) => [deck.id, 0]));
}

function createDefaultState(): SlideDeckState {
  return {
    activeDeckId: defaultDeckId,
    indexByDeck: defaultIndexByDeck(),
  };
}

function clampIndex(value: unknown, slideCount: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || slideCount <= 0) {
    return 0;
  }

  return Math.min(Math.max(value, 0), slideCount - 1);
}

function validateState(value: unknown): SlideDeckState {
  const fallback = createDefaultState();
  if (!value || typeof value !== "object") {
    return fallback;
  }

  const candidate = value as Partial<StoredSlideDeckState>;
  const activeDeckId =
    typeof candidate.activeDeckId === "string" && getDeckById(candidate.activeDeckId)
      ? candidate.activeDeckId
      : fallback.activeDeckId;
  const candidateIndices: Readonly<Record<string, unknown>> =
    candidate.indexByDeck && typeof candidate.indexByDeck === "object"
      ? candidate.indexByDeck
      : {};
  const indexByDeck = Object.fromEntries(
    slideDecks.map((deck) => [
      deck.id,
      clampIndex(candidateIndices[deck.id], deck.slides.length),
    ]),
  );

  return { activeDeckId, indexByDeck };
}

function readStoredState(): SlideDeckState {
  if (typeof window === "undefined") {
    return createDefaultState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultState();
    }

    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      (parsed as Partial<StoredSlideDeckState>).version !== 1
    ) {
      return createDefaultState();
    }

    return validateState(parsed);
  } catch {
    return createDefaultState();
  }
}

function persistState(state: SlideDeckState): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const payload: StoredSlideDeckState = {
      version: 1,
      activeDeckId: state.activeDeckId,
      indexByDeck: state.indexByDeck,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Navigation must continue if storage is unavailable or full.
  }
}

function resolveDeck(state: SlideDeckState): SlideDeck {
  return getDeckById(state.activeDeckId) ?? slideDecks[0];
}

function contextFromState(state: SlideDeckState): ActiveSlideContext {
  const deck = resolveDeck(state);
  const index = clampIndex(state.indexByDeck[deck.id], deck.slides.length);
  const slide = deck.slides[index];

  return {
    deckId: deck.id,
    deckTitle: deck.title,
    slideNumber: index + 1,
    totalSlides: deck.slides.length,
    slideId: slide.id,
    title: slide.title,
    visibleContent: slide.content,
    speakerNotes: slide.speakerNotes,
    assistantContext: slide.assistantContext,
    sources: slide.sources,
    outline: deck.slides.map((item, outlineIndex) => ({
      slideNumber: outlineIndex + 1,
      slideId: item.id,
      title: item.title,
    })),
  };
}

export function useSlideDeck(): UseSlideDeckResult {
  const [state, setState] = useState<SlideDeckState>(createDefaultState);
  const stateRef = useRef<SlideDeckState>(state);
  const hasCommittedRef = useRef(false);

  const commit = useCallback(
    (update: (current: SlideDeckState) => SlideDeckState): SlideDeckState => {
      const next = validateState(update(stateRef.current));
      hasCommittedRef.current = true;
      stateRef.current = next;
      setState(next);
      persistState(next);
      return next;
    },
    [],
  );

  useEffect(() => {
    const restored = readStoredState();
    const restoreTimer = window.setTimeout(() => {
      if (hasCommittedRef.current) {
        return;
      }

      stateRef.current = restored;
      setState(restored);
    }, 0);

    return () => window.clearTimeout(restoreTimer);
  }, []);

  const selectDeck = useCallback(
    (deckId: string): boolean => {
      if (!getDeckById(deckId)) {
        return false;
      }

      commit((current) => ({ ...current, activeDeckId: deckId }));
      return true;
    },
    [commit],
  );

  const goToSlide = useCallback(
    (slideNumber: number): number => {
      const current = stateRef.current;
      const deck = resolveDeck(current);
      const requestedIndex = Number.isFinite(slideNumber)
        ? Math.trunc(slideNumber) - 1
        : current.indexByDeck[deck.id];
      const nextIndex = clampIndex(requestedIndex, deck.slides.length);

      commit((latest) => ({
        ...latest,
        indexByDeck: { ...latest.indexByDeck, [deck.id]: nextIndex },
      }));
      return nextIndex + 1;
    },
    [commit],
  );

  const nextSlide = useCallback((): number => {
    const current = stateRef.current;
    const deck = resolveDeck(current);
    return goToSlide((current.indexByDeck[deck.id] ?? 0) + 2);
  }, [goToSlide]);

  const previousSlide = useCallback((): number => {
    const current = stateRef.current;
    const deck = resolveDeck(current);
    return goToSlide(current.indexByDeck[deck.id] ?? 0);
  }, [goToSlide]);

  const getActiveSlideContext = useCallback(
    (): ActiveSlideContext => contextFromState(stateRef.current),
    [],
  );

  const activeDeck = resolveDeck(state);
  const activeIndex = clampIndex(
    state.indexByDeck[activeDeck.id],
    activeDeck.slides.length,
  );
  const activeSlide = activeDeck.slides[activeIndex];

  return useMemo(
    () => ({
      activeDeck,
      activeSlide,
      activeDeckId: activeDeck.id,
      slideNumber: activeIndex + 1,
      deckSummaries,
      selectDeck,
      nextSlide,
      previousSlide,
      goToSlide,
      getActiveSlideContext,
    }),
    [
      activeDeck,
      activeIndex,
      activeSlide,
      getActiveSlideContext,
      goToSlide,
      nextSlide,
      previousSlide,
      selectDeck,
    ],
  );
}
