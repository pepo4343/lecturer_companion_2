import { aiIotAgricultureThaiDeck } from "./ai-iot-agriculture-th";
import type { DeckSummary, SlideDeck } from "./types";

export * from "./types";
export { aiIotAgricultureThaiDeck } from "./ai-iot-agriculture-th";

/** Add future decks to this array; the registry, summaries, and selector update automatically. */
export const slideDecks = [aiIotAgricultureThaiDeck] as const satisfies readonly SlideDeck[];

export const defaultDeckId: string = aiIotAgricultureThaiDeck.id;

export const deckRegistry: Readonly<Record<string, SlideDeck>> = Object.freeze(
  Object.fromEntries(slideDecks.map((deck) => [deck.id, deck])),
);

export const deckSummaries: readonly DeckSummary[] = slideDecks.map((deck) => ({
  id: deck.id,
  title: deck.title,
  shortTitle: deck.shortTitle,
  description: deck.description,
  slideCount: deck.slides.length,
  durationMinutes: deck.durationMinutes,
}));

export function getDeckById(deckId: string): SlideDeck | undefined {
  return deckRegistry[deckId];
}
