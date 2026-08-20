"use client";

import Image from "next/image";
import { createElement, useState } from "react";
import {
  ArrowRight,
  CircleHelp,
  Clock3,
  Gauge,
  GitCompareArrows,
  Leaf,
  List,
  Quote,
  Rocket,
  Sparkles,
  Sprout,
  TriangleAlert,
  UsersRound,
} from "lucide-react";

import type { DeckSlide, SlideDeck, SlideVisual } from "@/lib/decks/types";

type SlideCanvasProps = {
  deck: SlideDeck;
  slideIndex: number;
  className?: string;
};

type Phrase = {
  lead?: string;
  text: string;
};

const layoutIcons = {
  cover: Sparkles,
  prompt: CircleHelp,
  statement: Quote,
  flow: ArrowRight,
  compare: GitCompareArrows,
  list: List,
  case: Sprout,
  activity: UsersRound,
  metrics: Gauge,
  closing: Rocket,
} satisfies Record<DeckSlide["layout"], typeof Sparkles>;

function isLocalAsset(src: string) {
  return src.startsWith("/") && !src.startsWith("//") && !src.includes("..") && !src.includes("\\");
}

function shorten(text: string, limit = 72) {
  const clean = text.replace(/\s+/g, " ").trim();
  const characters = Array.from(clean);
  return characters.length > limit ? `${characters.slice(0, limit - 1).join("")}…` : clean;
}

function phrasesFor(slide: DeckSlide): Phrase[] {
  const phrases: Phrase[] = [];
  const seen = new Set([shorten(slide.title).toLocaleLowerCase("th")]);
  const add = (text?: string, lead?: string) => {
    if (!text || phrases.length >= 3) return;
    const concise = shorten(text);
    const key = concise.toLocaleLowerCase("th");
    if (!concise || seen.has(key)) return;
    seen.add(key);
    phrases.push({ lead: lead ? shorten(lead, 18) : undefined, text: concise });
  };

  const { content } = slide;
  switch (content.kind) {
    case "bullets":
      content.items.slice(0, 3).forEach((item) => add(item.title ?? item.text));
      break;
    case "columns":
      content.columns.slice(0, 3).forEach((column) => add(column.heading));
      break;
    case "steps":
      content.steps.slice(0, 3).forEach((step) => add(step.title, step.label));
      break;
    case "table":
      content.rows.slice(0, 3).forEach((row) => {
        const [first, second] = row;
        add(second === undefined ? String(first ?? "") : `${first} — ${second}`);
      });
      break;
    case "metrics":
      content.metrics.slice(0, 3).forEach((metric) => add(metric.label, metric.value));
      break;
    case "callout":
      add(content.statement);
      add(content.detail);
      add(content.prompt);
      break;
  }

  if (phrases.length < 3) add(content.takeaway);
  return phrases;
}

function sourceLabel(slide: DeckSlide) {
  const source = slide.sources[0];
  if (!source) return undefined;
  return source.organization ? `${source.organization} · ${source.label}` : source.label;
}

function VisualFallback({ slide }: { slide: DeckSlide }) {
  if (slide.layout === "flow" && slide.content.kind === "steps") {
    const steps = slide.content.steps.slice(0, 3);
    return (
      <div
        aria-label={`แผนภาพขั้นตอน: ${slide.title}`}
        className="absolute inset-0 overflow-hidden bg-[#e7f5ee]"
        role="img"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_12%,rgba(56,189,248,0.32),transparent_32%),radial-gradient(circle_at_10%_90%,rgba(16,185,129,0.3),transparent_34%)]" />
        <div className="absolute inset-x-[7cqw] top-[43%] grid grid-cols-3 items-center gap-[4cqw]">
          {steps.map((step, index) => (
            <div className="relative" key={step.title}>
              <span className="text-[clamp(0.58rem,0.9cqw,0.9rem)] font-black uppercase tracking-[0.14em] text-emerald-700">
                {step.label}
              </span>
              <p className="mt-[0.4cqw] text-[clamp(0.9rem,1.8cqw,1.8rem)] font-black leading-tight text-slate-950">
                {shorten(step.title, 34)}
              </p>
              {index < steps.length - 1 ? (
                <ArrowRight
                  aria-hidden="true"
                  className="absolute -right-[3.25cqw] top-1/2 size-[2.3cqw] -translate-y-1/2 text-emerald-600"
                  strokeWidth={1.7}
                />
              ) : null}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const icon = createElement(layoutIcons[slide.layout], {
    "aria-hidden": true,
    className: "size-[13cqw]",
    strokeWidth: 1.1,
  });

  return (
    <div
      aria-label={`ภาพประกอบสำหรับ ${slide.title}`}
      className="absolute inset-0 grid place-items-center overflow-hidden bg-[#dff2e8] text-emerald-700"
      role="img"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_76%_18%,rgba(56,189,248,0.42),transparent_35%),radial-gradient(circle_at_15%_82%,rgba(245,158,11,0.24),transparent_32%)]" />
      <div className="relative opacity-45">{icon}</div>
    </div>
  );
}

function PhotoCredit({ visual, muted = false }: { visual?: SlideVisual; muted?: boolean }) {
  if (!visual?.credit) return null;
  return (
    <p
      className={`absolute bottom-[1.2cqw] right-[1.5cqw] z-20 max-w-[70%] truncate text-right text-[clamp(0.46rem,0.68cqw,0.68rem)] font-medium ${
        muted ? "text-slate-500" : "text-white/70 [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]"
      }`}
    >
      ภาพ: {visual.credit}
    </p>
  );
}

function VisualStage({ slide, mutedCredit = false }: { slide: DeckSlide; mutedCredit?: boolean }) {
  const [hasError, setHasError] = useState(false);
  const visual = slide.visual;
  const source = visual && isLocalAsset(visual.src) ? visual.src : undefined;

  return (
    <div className="absolute inset-0 overflow-hidden">
      {visual && source && !hasError ? (
        <Image
          alt={visual.alt}
          className="object-cover"
          draggable={false}
          fill
          onError={() => setHasError(true)}
          sizes="100vw"
          src={source}
          style={{ objectPosition: visual.focalPoint ?? "center" }}
          unoptimized
        />
      ) : (
        <VisualFallback slide={slide} />
      )}
      <PhotoCredit muted={mutedCredit && (!source || hasError)} visual={visual} />
    </div>
  );
}

function ResearchCredit({ slide, invert }: { slide: DeckSlide; invert: boolean }) {
  const source = sourceLabel(slide);
  if (!source) return <span aria-hidden="true" />;
  return (
    <p
      className={`max-w-[52cqw] truncate text-[clamp(0.46rem,0.68cqw,0.68rem)] font-semibold ${
        invert ? "text-white/65" : "text-slate-500"
      }`}
    >
      แหล่งข้อมูล: {source}
    </p>
  );
}

function EditorialPhrases({ slide, invert }: { slide: DeckSlide; invert: boolean }) {
  const phrases = phrasesFor(slide);
  const textClass = invert ? "text-white/85" : "text-slate-700";
  const ruleClass = invert ? "bg-emerald-300" : "bg-emerald-500";

  if (slide.layout === "flow" && !slide.visual) {
    const takeaway = slide.content.takeaway;
    return takeaway ? (
      <p className={`mt-[1.1cqw] max-w-[44cqw] text-[clamp(0.68rem,1.2cqw,1.2rem)] font-semibold ${textClass}`}>
        {shorten(takeaway)}
      </p>
    ) : null;
  }

  if (slide.content.kind === "metrics") {
    return (
      <div className="mt-[2cqw] flex flex-wrap items-end gap-x-[2.8cqw] gap-y-[1cqw]">
        {slide.content.metrics.slice(0, 3).map((metric) => (
          <div key={`${metric.value}-${metric.label}`}>
            <strong className={`block text-[clamp(1.2rem,3.2cqw,3.2rem)] font-black leading-none tracking-[-0.05em] ${invert ? "text-emerald-300" : "text-emerald-700"}`}>
              {shorten(metric.value, 18)}
            </strong>
            <span className={`mt-[0.4cqw] block text-[clamp(0.6rem,1.05cqw,1.05rem)] font-bold ${textClass}`}>
              {shorten(metric.label, 38)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (!phrases.length) return null;

  return (
    <ul className={`mt-[1.8cqw] flex max-w-[56cqw] flex-wrap gap-x-[2.4cqw] gap-y-[0.85cqw] ${textClass}`}>
      {phrases.map((phrase, index) => (
        <li className="flex max-w-[24cqw] items-baseline gap-[0.7cqw]" key={`${phrase.lead ?? ""}-${phrase.text}`}>
          {phrase.lead ? (
            <strong className={`shrink-0 text-[clamp(0.75rem,1.45cqw,1.45rem)] font-black ${invert ? "text-emerald-300" : "text-emerald-700"}`}>
              {phrase.lead}
            </strong>
          ) : (
            <span aria-hidden="true" className={`size-[0.48cqw] min-h-1.5 min-w-1.5 shrink-0 rounded-full ${ruleClass}`} />
          )}
          <span className="text-[clamp(0.62rem,1.08cqw,1.08rem)] font-bold leading-snug">
            {phrase.text}
          </span>
          {slide.layout === "flow" && index < phrases.length - 1 ? (
            <ArrowRight aria-hidden="true" className="ml-[0.6cqw] size-[1.15cqw] shrink-0 opacity-60" />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function EditorialText({
  slide,
  invert,
  compact = false,
  centered = false,
}: {
  slide: DeckSlide;
  invert: boolean;
  compact?: boolean;
  centered?: boolean;
}) {
  const isQuestion = slide.layout === "prompt";
  const titleSize = compact
    ? "text-[clamp(1.15rem,3.45cqw,3.55rem)]"
    : isQuestion
      ? "text-[clamp(1.65rem,5.2cqw,5.4rem)]"
      : "text-[clamp(1.55rem,4.5cqw,4.7rem)]";

  return (
    <div className={centered ? "mx-auto text-center" : ""}>
      {slide.kicker ? (
        <p className={`mb-[0.8cqw] text-[clamp(0.54rem,0.9cqw,0.9rem)] font-black uppercase tracking-[0.16em] ${invert ? "text-emerald-300" : "text-emerald-700"}`}>
          {slide.kicker}
        </p>
      ) : null}
      <h1 className={`${titleSize} text-balance font-black leading-[1.04] tracking-[-0.055em] ${invert ? "text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.28)]" : "text-slate-950"}`}>
        {slide.title}
      </h1>
      <EditorialPhrases invert={invert} slide={slide} />
      {slide.layout === "activity" ? (
        <p className={`mt-[1.5cqw] inline-flex items-center gap-[0.55cqw] text-[clamp(0.58rem,0.92cqw,0.92rem)] font-black ${invert ? "text-white/75" : "text-slate-600"}`}>
          <Clock3 aria-hidden="true" className="size-[1.15cqw] min-h-4 min-w-4" />
          ลงมือทำ {slide.durationMinutes} นาที
        </p>
      ) : null}
    </div>
  );
}

function FullBleedSlide({ deck, slide, page }: { deck: SlideDeck; slide: DeckSlide; page: string }) {
  const hasPhoto = Boolean(slide.visual && isLocalAsset(slide.visual.src));
  const nativeFlow = slide.layout === "flow" && !hasPhoto;
  const invert = hasPhoto && slide.visual?.tone !== "light";
  const centered = slide.layout === "prompt" || slide.layout === "closing";

  return (
    <div className="absolute inset-0">
      <VisualStage key={`${slide.id}:${slide.visual?.src ?? "fallback"}`} slide={slide} />
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${
          invert
            ? "bg-[linear-gradient(90deg,rgba(3,16,12,0.82)_0%,rgba(3,16,12,0.52)_58%,rgba(3,16,12,0.12)_100%)]"
            : "bg-[linear-gradient(90deg,rgba(248,251,249,0.96)_0%,rgba(248,251,249,0.8)_52%,rgba(248,251,249,0.18)_100%)]"
        }`}
      />
      <header className={`absolute inset-x-[4.2cqw] top-[2.8cqw] z-20 flex items-center justify-between text-[clamp(0.5rem,0.78cqw,0.78rem)] font-black uppercase tracking-[0.13em] ${invert ? "text-white/75" : "text-emerald-900"}`}>
        <span className="flex items-center gap-[0.65cqw]"><Leaf aria-hidden="true" className="size-[1.05cqw] min-h-4 min-w-4" />{deck.shortTitle}</span>
        <span className="tabular-nums">{page}</span>
      </header>
      <main
        className={`absolute inset-x-[4.2cqw] z-20 flex ${
          nativeFlow
            ? "top-[9cqw] items-start"
            : centered
              ? "inset-y-[7.5cqw] items-center justify-center"
              : "bottom-[5.4cqw] top-[8cqw] items-end"
        }`}
      >
        <div className={centered ? "w-[82%]" : nativeFlow ? "w-[48%]" : "w-[72%]"}>
          <EditorialText centered={centered} invert={invert} slide={slide} />
        </div>
      </main>
      <footer className="absolute bottom-[1.35cqw] left-[4.2cqw] z-20">
        <ResearchCredit invert={invert} slide={slide} />
      </footer>
    </div>
  );
}

function SplitSlide({
  deck,
  slide,
  page,
  placement,
}: {
  deck: SlideDeck;
  slide: DeckSlide;
  page: string;
  placement: "left" | "right";
}) {
  const imageFirst = placement === "left";
  return (
    <div className={`absolute inset-0 grid ${imageFirst ? "grid-cols-[57%_43%]" : "grid-cols-[43%_57%]"}`}>
      <div className={`${imageFirst ? "order-2" : "order-1"} flex min-h-0 flex-col bg-[#f8fbf9] px-[3.4cqw] pb-[2.2cqw] pt-[2.7cqw]`}>
        <header className="flex items-center justify-between text-[clamp(0.48rem,0.74cqw,0.74rem)] font-black uppercase tracking-[0.12em] text-emerald-800">
          <span className="flex min-w-0 items-center gap-[0.55cqw]"><Leaf aria-hidden="true" className="size-[1cqw] min-h-3.5 min-w-3.5" /><span className="truncate">{deck.shortTitle}</span></span>
          <span className="tabular-nums text-slate-500">{page}</span>
        </header>
        <main className="flex min-h-0 flex-1 items-center">
          <EditorialText compact invert={false} slide={slide} />
        </main>
        <ResearchCredit invert={false} slide={slide} />
      </div>
      <div className={`${imageFirst ? "order-1" : "order-2"} relative min-h-0 overflow-hidden bg-emerald-100`}>
        <VisualStage key={`${slide.id}:${slide.visual?.src ?? "fallback"}`} slide={slide} />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[12cqw] bg-gradient-to-b from-black/20 to-transparent" />
      </div>
    </div>
  );
}

function placementFor(slide: DeckSlide): "full" | "left" | "right" {
  if (slide.visual?.placement) return slide.visual.placement;
  if (["cover", "prompt", "statement", "case", "activity", "closing"].includes(slide.layout)) {
    return "full";
  }
  if (slide.layout === "flow" && !slide.visual) return "full";
  return slide.layout === "compare" ? "left" : "right";
}

export function SlideCanvas({ deck, slideIndex, className = "" }: SlideCanvasProps) {
  const safeIndex = Math.min(Math.max(0, slideIndex), Math.max(0, deck.slides.length - 1));
  const slide = deck.slides[safeIndex];

  if (!slide) {
    return (
      <section aria-label="ไม่มีสไลด์ในชุดนี้" className={`aspect-video w-full overflow-hidden bg-slate-950 text-white ${className}`}>
        <div className="grid h-full place-items-center text-center">
          <div><TriangleAlert aria-hidden="true" className="mx-auto mb-3 size-10 text-amber-300" /><p className="font-bold">ยังไม่มีสไลด์ในชุดนี้</p></div>
        </div>
      </section>
    );
  }

  const page = `${String(safeIndex + 1).padStart(2, "0")} / ${String(deck.slides.length).padStart(2, "0")}`;
  const placement = placementFor(slide);

  return (
    <section
      aria-label={`สไลด์ ${safeIndex + 1} จาก ${deck.slides.length}: ${slide.title}`}
      aria-roledescription="slide"
      className={`relative aspect-video w-full overflow-hidden rounded-[clamp(0.45rem,1.1cqw,1.1rem)] bg-[#f8fbf9] text-[#102019] shadow-[0_2cqw_6cqw_-3cqw_rgba(15,45,36,0.42)] ring-1 ring-slate-900/5 ${className}`}
      role="group"
      style={{ containerType: "inline-size", fontFamily: '"Noto Sans Thai", "Leelawadee UI", "Tahoma", ui-sans-serif, system-ui, sans-serif' }}
    >
      {placement === "full" ? (
        <FullBleedSlide deck={deck} page={page} slide={slide} />
      ) : (
        <SplitSlide deck={deck} page={page} placement={placement} slide={slide} />
      )}
    </section>
  );
}

export type { SlideCanvasProps };

export default SlideCanvas;