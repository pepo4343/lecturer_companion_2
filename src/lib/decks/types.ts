export type SlideLayout =
  | "cover"
  | "prompt"
  | "statement"
  | "flow"
  | "compare"
  | "list"
  | "case"
  | "activity"
  | "metrics"
  | "closing";

export type SlideAccent =
  | "leaf"
  | "water"
  | "sun"
  | "soil"
  | "sky"
  | "warning"
  | "neutral";

export interface SlideSource {
  readonly label: string;
  readonly url: string;
  readonly organization?: string;
  readonly note?: string;
}

export type SlideVisualPlacement = "full" | "left" | "right";

export type SlideVisualTone = "dark" | "light";

export interface SlideVisual {
  /** Project-local public path, for example `/slides/ai-iot-agriculture/01-cover.webp`. */
  readonly src: string;
  readonly alt: string;
  readonly credit: string;
  readonly creditUrl?: string;
  readonly placement?: SlideVisualPlacement;
  readonly tone?: SlideVisualTone;
  /** CSS object-position syntax, for example `62% 45%`. */
  readonly focalPoint?: string;
}

export interface SlideBullet {
  readonly title?: string;
  readonly text: string;
  readonly icon?: string;
  readonly accent?: SlideAccent;
}

export interface SlideColumn {
  readonly heading: string;
  readonly body?: string;
  readonly bullets?: readonly string[];
  readonly accent?: SlideAccent;
  readonly icon?: string;
}

export interface SlideStep {
  readonly label: string;
  readonly title: string;
  readonly description: string;
  readonly accent?: SlideAccent;
}

export interface SlideMetric {
  readonly value: string;
  readonly label: string;
  readonly detail?: string;
  readonly accent?: SlideAccent;
}

export interface BulletsContent {
  readonly kind: "bullets";
  readonly items: readonly SlideBullet[];
  readonly takeaway?: string;
}

export interface ColumnsContent {
  readonly kind: "columns";
  readonly columns: readonly SlideColumn[];
  readonly takeaway?: string;
}

export interface StepsContent {
  readonly kind: "steps";
  readonly steps: readonly SlideStep[];
  readonly centerLabel?: string;
  readonly takeaway?: string;
}

export interface TableContent {
  readonly kind: "table";
  readonly columns: readonly string[];
  readonly rows: readonly (readonly (string | number)[])[];
  readonly footnote?: string;
  readonly takeaway?: string;
}

export interface MetricsContent {
  readonly kind: "metrics";
  readonly metrics: readonly SlideMetric[];
  readonly takeaway?: string;
}

export interface CalloutContent {
  readonly kind: "callout";
  readonly eyebrow?: string;
  readonly statement: string;
  readonly detail?: string;
  readonly prompt?: string;
  readonly takeaway?: string;
}

export type SlideContent =
  | BulletsContent
  | ColumnsContent
  | StepsContent
  | TableContent
  | MetricsContent
  | CalloutContent;

export interface DeckSlide {
  readonly id: string;
  readonly title: string;
  readonly kicker?: string;
  readonly layout: SlideLayout;
  readonly durationMinutes: number;
  readonly visual?: SlideVisual;
  readonly content: SlideContent;
  readonly speakerNotes: readonly string[];
  readonly assistantContext: string;
  readonly sources: readonly SlideSource[];
}

export interface SlideDeck {
  readonly id: string;
  readonly title: string;
  readonly shortTitle: string;
  readonly description: string;
  readonly audience: string;
  readonly language: string;
  readonly durationMinutes: number;
  readonly slides: readonly DeckSlide[];
}

export interface DeckSummary {
  readonly id: string;
  readonly title: string;
  readonly shortTitle: string;
  readonly description: string;
  readonly slideCount: number;
  readonly durationMinutes: number;
}

export interface ActiveSlideContext {
  readonly deckId: string;
  readonly deckTitle: string;
  readonly slideNumber: number;
  readonly totalSlides: number;
  readonly slideId: string;
  readonly title: string;
  readonly visibleContent: SlideContent;
  readonly speakerNotes: readonly string[];
  readonly assistantContext: string;
  readonly sources: readonly SlideSource[];
  readonly outline: readonly {
    readonly slideNumber: number;
    readonly slideId: string;
    readonly title: string;
  }[];
}
