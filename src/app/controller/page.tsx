"use client";

import { useEffect, useState } from "react";

type ConnectionState = "checking" | "connected" | "direct";
type ControlAction = "start" | "stop";

type SlideDeckSummary = {
    id: string;
    title: string;
    slideCount: number;
};

type SlideSummary = {
    slideNumber: number;
    title: string;
};

type CompanionSlidesStateMessage = {
    type: "companion:slides-state";
    slidesVisible: boolean;
    decks: SlideDeckSummary[];
    activeDeckId: string;
    activeDeckTitle: string;
    slideNumber: number;
    slideCount: number;
    slideTitle: string;
    slides: SlideSummary[];
};

type SlideControlMessage =
    | {
          type: "companion:slides";
          action: "select-deck";
          deckId: string;
      }
    | {
          type: "companion:slides";
          action: "previous" | "next" | "show" | "hide";
      }
    | {
          type: "companion:slides";
          action: "go-to";
          slideNumber: number;
      };

const MAX_DECKS = 64;
const MAX_SLIDES = 500;
const MAX_DECK_ID_LENGTH = 128;
const MAX_TITLE_LENGTH = 240;

type CompanionStatusMessage = {
    type: "companion:status";
    status: string;
    error?: string | null;
};

function isCompanionStatusMessage(
    value: unknown
): value is CompanionStatusMessage {
    if (!value || typeof value !== "object") {
        return false;
    }

    const message = value as Record<string, unknown>;
    const validError =
        message.error === undefined ||
        message.error === null ||
        (typeof message.error === "string" &&
            message.error.length <= 1_000);

    return (
        message.type === "companion:status" &&
        typeof message.status === "string" &&
        message.status.trim().length > 0 &&
        message.status.length <= 300 &&
        validError
    );
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isBoundedString(
    value: unknown,
    maxLength: number,
    allowEmpty = false
): value is string {
    return (
        typeof value === "string" &&
        value.length <= maxLength &&
        (allowEmpty || value.trim().length > 0)
    );
}

function isBoundedInteger(
    value: unknown,
    minimum: number,
    maximum: number
): value is number {
    return (
        typeof value === "number" &&
        Number.isInteger(value) &&
        value >= minimum &&
        value <= maximum
    );
}

function isSlideDeckSummary(value: unknown): value is SlideDeckSummary {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isBoundedString(value.id, MAX_DECK_ID_LENGTH) &&
        isBoundedString(value.title, MAX_TITLE_LENGTH) &&
        isBoundedInteger(value.slideCount, 0, MAX_SLIDES)
    );
}

function isSlideSummary(value: unknown): value is SlideSummary {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isBoundedInteger(value.slideNumber, 1, MAX_SLIDES) &&
        isBoundedString(value.title, MAX_TITLE_LENGTH)
    );
}

function isCompanionSlidesStateMessage(
    value: unknown
): value is CompanionSlidesStateMessage {
    if (!isRecord(value) || value.type !== "companion:slides-state") {
        return false;
    }

    if (
        typeof value.slidesVisible !== "boolean" ||
        !Array.isArray(value.decks) ||
        value.decks.length > MAX_DECKS ||
        !value.decks.every(isSlideDeckSummary) ||
        !Array.isArray(value.slides) ||
        value.slides.length > MAX_SLIDES ||
        !value.slides.every(isSlideSummary) ||
        !isBoundedString(value.activeDeckId, MAX_DECK_ID_LENGTH, true) ||
        !isBoundedString(value.activeDeckTitle, MAX_TITLE_LENGTH, true) ||
        !isBoundedInteger(value.slideNumber, 0, MAX_SLIDES) ||
        !isBoundedInteger(value.slideCount, 0, MAX_SLIDES) ||
        !isBoundedString(value.slideTitle, MAX_TITLE_LENGTH, true)
    ) {
        return false;
    }

    const decks = value.decks as SlideDeckSummary[];
    const slides = value.slides as SlideSummary[];
    const deckIds = new Set(decks.map((deck) => deck.id));

    if (deckIds.size !== decks.length) {
        return false;
    }

    if (decks.length === 0) {
        return (
            value.activeDeckId === "" &&
            value.activeDeckTitle === "" &&
            value.slideNumber === 0 &&
            value.slideCount === 0 &&
            value.slideTitle === "" &&
            slides.length === 0
        );
    }

    const activeDeck = decks.find((deck) => deck.id === value.activeDeckId);

    if (
        !activeDeck ||
        activeDeck.title !== value.activeDeckTitle ||
        activeDeck.slideCount !== value.slideCount ||
        slides.length !== value.slideCount ||
        slides.some((slide, index) => slide.slideNumber !== index + 1)
    ) {
        return false;
    }

    if (value.slideCount === 0) {
        return value.slideNumber === 0 && value.slideTitle === "";
    }

    const activeSlide = slides[value.slideNumber - 1];
    return Boolean(activeSlide) && activeSlide.title === value.slideTitle;
}

function isSlideControlMessage(value: unknown): value is SlideControlMessage {
    if (!isRecord(value) || value.type !== "companion:slides") {
        return false;
    }

    if (value.action === "select-deck") {
        return isBoundedString(value.deckId, MAX_DECK_ID_LENGTH);
    }

    if (value.action === "go-to") {
        return isBoundedInteger(value.slideNumber, 1, MAX_SLIDES);
    }

    return (
        value.action === "previous" ||
        value.action === "next" ||
        value.action === "show" ||
        value.action === "hide"
    );
}

function getSameOriginOpener() {
    const opener = window.opener;

    if (!opener || opener.closed) {
        return null;
    }

    try {
        return opener.location.origin === window.location.origin
            ? opener
            : null;
    } catch {
        return null;
    }
}

export default function ControllerPage() {
    const [connection, setConnection] =
        useState<ConnectionState>("checking");
    const [status, setStatus] = useState(
        "Checking the companion connection..."
    );
    const [error, setError] = useState<string | null>(null);
    const [slideState, setSlideState] =
        useState<CompanionSlidesStateMessage | null>(null);

    useEffect(() => {
        const opener = getSameOriginOpener();
        const connectionUpdate = window.setTimeout(() => {
            setConnection(opener ? "connected" : "direct");
            setStatus(opener ? "Ready" : "Not connected");

            if (opener) {
                opener.postMessage(
                    { type: "companion:controller", action: "ready" },
                    window.location.origin
                );
            }
        }, 0);

        if (!opener) {
            return () => window.clearTimeout(connectionUpdate);
        }

        const handleMessage = (event: MessageEvent<unknown>) => {
            if (
                event.origin !== window.location.origin ||
                event.source !== opener
            ) {
                return;
            }

            if (isCompanionStatusMessage(event.data)) {
                setStatus(event.data.status.trim());
                setError(event.data.error?.trim() || null);
                return;
            }

            if (isCompanionSlidesStateMessage(event.data)) {
                setSlideState(event.data);
            }
        };

        window.addEventListener("message", handleMessage);
        return () => {
            window.clearTimeout(connectionUpdate);
            window.removeEventListener("message", handleMessage);
        };
    }, []);

    const sendAction = (action: ControlAction) => {
        const opener = getSameOriginOpener();

        if (!opener) {
            setConnection("direct");
            setStatus("Not connected");
            setError(
                "Open this controller from the main companion window."
            );
            return;
        }

        opener.postMessage(
            {
                type: "companion:controller",
                action,
            },
            window.location.origin
        );

        setConnection("connected");
        setStatus(
            action === "start"
                ? "Record requested..."
                : "Stop requested..."
        );
        setError(null);
    };

    const sendSlideAction = (message: SlideControlMessage) => {
        if (!isSlideControlMessage(message)) {
            return;
        }

        const opener = getSameOriginOpener();

        if (!opener) {
            setConnection("direct");
            setStatus("Not connected");
            setError(
                "Open this controller from the main companion window."
            );
            setSlideState(null);
            return;
        }

        opener.postMessage(message, window.location.origin);
        setConnection("connected");
    };

    const connected = connection === "connected";
    const hasSlides = Boolean(slideState && slideState.slideCount > 0);
    const canGoPrevious = Boolean(
        connected &&
            hasSlides &&
            slideState &&
            slideState.slideNumber > 1
    );
    const canGoNext = Boolean(
        connected &&
            hasSlides &&
            slideState &&
            slideState.slideNumber < slideState.slideCount
    );

    return (
        <main className="flex min-h-screen items-center justify-center bg-[#171717] p-6 text-white">
            <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#222] p-6 shadow-2xl">
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-white/50">
                    Sophie controller
                </p>
                <h1 className="mt-2 text-3xl font-semibold">
                    Lecture controls
                </h1>

                {connection === "direct" && (
                    <div
                        className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-100"
                        role="alert"
                    >
                        Open this controller from the main companion
                        window. Directly opened or cross-origin pages are
                        intentionally blocked.
                    </div>
                )}

                <div
                    className="mt-6 rounded-2xl bg-black/25 p-4"
                    aria-live="polite"
                    role="status"
                >
                    <p className="text-xs font-medium uppercase tracking-wider text-white/45">
                        Status
                    </p>
                    <p className="mt-1 text-lg">{status}</p>
                </div>

                {error && (
                    <div
                        className="mt-4 rounded-2xl border border-red-400/40 bg-red-400/10 p-4 text-sm text-red-100"
                        role="alert"
                    >
                        {error}
                    </div>
                )}

                <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        disabled={!connected}
                        onClick={() => sendAction("start")}
                        className="rounded-2xl bg-emerald-500 px-5 py-4 text-lg font-semibold text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Record
                    </button>
                    <button
                        type="button"
                        disabled={!connected}
                        onClick={() => sendAction("stop")}
                        className="rounded-2xl bg-white/10 px-5 py-4 text-lg font-semibold transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Stop
                    </button>
                </div>

                <div className="my-6 h-px bg-white/10" />

                <div className="space-y-5">
                    <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-white/45">
                                    Projection
                                </p>
                                <p className="mt-1 text-sm text-white/65">
                                    เปิดหรือซ่อนสไลด์บนจอหลัก
                                </p>
                            </div>
                            <span
                                className={
                                    "shrink-0 rounded-full px-3 py-1 text-xs font-semibold " +
                                    (slideState?.slidesVisible
                                        ? "bg-emerald-400/15 text-emerald-200"
                                        : "bg-white/10 text-white/55")
                                }
                            >
                                {slideState
                                    ? slideState.slidesVisible
                                        ? "กำลังแสดง"
                                        : "ซ่อนอยู่"
                                    : "รอสถานะ"}
                            </span>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                disabled={
                                    !connected ||
                                    !hasSlides ||
                                    Boolean(slideState?.slidesVisible)
                                }
                                onClick={() =>
                                    sendSlideAction({
                                        type: "companion:slides",
                                        action: "show",
                                    })
                                }
                                className="rounded-xl bg-blue-500 px-4 py-3 font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-35"
                            >
                                เปิดสไลด์
                            </button>
                            <button
                                type="button"
                                disabled={
                                    !connected ||
                                    !hasSlides ||
                                    !slideState?.slidesVisible
                                }
                                onClick={() =>
                                    sendSlideAction({
                                        type: "companion:slides",
                                        action: "hide",
                                    })
                                }
                                className="rounded-xl bg-white/10 px-4 py-3 font-semibold transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                            >
                                ซ่อนสไลด์
                            </button>
                        </div>
                    </div>
                    <div>
                        <label
                            htmlFor="active-deck"
                            className="text-xs font-medium uppercase tracking-wider text-white/45"
                        >
                            Active deck
                        </label>
                        <select
                            id="active-deck"
                            value={slideState?.activeDeckId ?? ""}
                            disabled={
                                !connected ||
                                !slideState ||
                                slideState.decks.length === 0
                            }
                            onChange={(event) => {
                                const deckId = event.target.value;
                                if (
                                    slideState?.decks.some(
                                        (deck) => deck.id === deckId
                                    )
                                ) {
                                    sendSlideAction({
                                        type: "companion:slides",
                                        action: "select-deck",
                                        deckId,
                                    });
                                }
                            }}
                            className="mt-2 w-full rounded-xl border border-white/10 bg-[#171717] px-4 py-3 text-base text-white outline-none transition focus:border-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {!slideState?.decks.length && (
                                <option value="">
                                    No slide decks available
                                </option>
                            )}
                            {slideState?.decks.map((deck) => (
                                <option key={deck.id} value={deck.id}>
                                    {deck.title} ({deck.slideCount} slides)
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="rounded-2xl bg-black/25 p-4">
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <p className="text-xs font-medium uppercase tracking-wider text-white/45">
                                    Current slide
                                </p>
                                <p className="mt-1 truncate text-lg font-semibold">
                                    {slideState?.slideTitle ||
                                        "Waiting for slides"}
                                </p>
                            </div>
                            <p className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-sm text-white/70">
                                {slideState
                                    ? String(slideState.slideNumber) +
                                      " / " +
                                      String(slideState.slideCount)
                                    : "— / —"}
                            </p>
                        </div>

                        <select
                            aria-label="Current slide"
                            value={slideState?.slideNumber || ""}
                            disabled={!connected || !hasSlides}
                            onChange={(event) => {
                                const slideNumber = Number(event.target.value);
                                if (
                                    slideState?.slides.some(
                                        (slide) =>
                                            slide.slideNumber === slideNumber
                                    )
                                ) {
                                    sendSlideAction({
                                        type: "companion:slides",
                                        action: "go-to",
                                        slideNumber,
                                    });
                                }
                            }}
                            className="mt-4 w-full rounded-xl border border-white/10 bg-[#171717] px-4 py-3 text-sm text-white outline-none transition focus:border-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {!hasSlides && <option value="">No slides</option>}
                            {slideState?.slides.map((slide) => (
                                <option
                                    key={slide.slideNumber}
                                    value={slide.slideNumber}
                                >
                                    {slide.slideNumber}. {slide.title}
                                </option>
                            ))}
                        </select>

                        <div className="mt-3 grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                disabled={!canGoPrevious}
                                onClick={() =>
                                    sendSlideAction({
                                        type: "companion:slides",
                                        action: "previous",
                                    })
                                }
                                className="rounded-xl bg-white/10 px-4 py-3 font-semibold transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                disabled={!canGoNext}
                                onClick={() =>
                                    sendSlideAction({
                                        type: "companion:slides",
                                        action: "next",
                                    })
                                }
                                className="rounded-xl bg-blue-500 px-4 py-3 font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </div>
            </section>
        </main>
    );
}
