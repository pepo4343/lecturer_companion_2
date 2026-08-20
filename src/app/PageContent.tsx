"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AuroraEffect from "./AuroraEffect";
import SlideCanvas from "./SlideCanvas";
import TalkingHead from "./TalkingHead";
import {
    type RealtimeToolCall,
    useRealtimeCompanion,
} from "./useRealtimeCompanion";
import { useSlideDeck } from "./useSlideDeck";
import { COMPANION_NAME } from "@/lib/companion";

type ControllerMessage = {
    type: "companion:controller";
    action: "start" | "stop" | "ready";
};

type SlidesControllerMessage =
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

const STATUS_LABELS = {
    idle: "Stopped",
    connecting: "Connecting to Sophie...",
    listening: "Listening - say Sophie at the start",
    error: "Connection needs attention",
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isBoundedString(value: unknown, maxLength: number): value is string {
    return (
        typeof value === "string" &&
        value.trim().length > 0 &&
        value.length <= maxLength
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

function isControllerMessage(value: unknown): value is ControllerMessage {
    if (!isRecord(value) || value.type !== "companion:controller") {
        return false;
    }

    return (
        value.action === "start" ||
        value.action === "stop" ||
        value.action === "ready"
    );
}

function isSlidesControllerMessage(
    value: unknown
): value is SlidesControllerMessage {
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

export const PageContent: React.FC = () => {
    const popupRef = useRef<Window | null>(null);
    const reduceMotion = useReducedMotion();
    const [slidesVisible, setSlidesVisible] = useState(false);
    const [slideDirection, setSlideDirection] = useState(1);
    const {
        activeDeck,
        activeSlide,
        activeDeckId,
        slideNumber,
        deckSummaries,
        selectDeck,
        nextSlide,
        previousSlide,
        goToSlide,
        getActiveSlideContext,
    } = useSlideDeck();

    const showSlides = useCallback(() => setSlidesVisible(true), []);
    const hideSlides = useCallback(() => setSlidesVisible(false), []);

    const selectActiveDeck = useCallback(
        (deckId: string) => {
            setSlideDirection(1);
            return selectDeck(deckId);
        },
        [selectDeck]
    );

    const goNext = useCallback(() => {
        setSlideDirection(1);
        return nextSlide();
    }, [nextSlide]);

    const goPrevious = useCallback(() => {
        setSlideDirection(-1);
        return previousSlide();
    }, [previousSlide]);

    const goToSlideAnimated = useCallback(
        (requestedSlide: number) => {
            setSlideDirection(requestedSlide >= slideNumber ? 1 : -1);
            return goToSlide(requestedSlide);
        },
        [goToSlide, slideNumber]
    );

    const slidesStateSnapshot = useMemo(() => {
        const slideCount = Math.min(activeDeck.slides.length, MAX_SLIDES);
        const safeSlideNumber = Math.min(slideNumber, slideCount);

        return {
            type: "companion:slides-state" as const,
            slidesVisible,
            decks: deckSummaries.slice(0, MAX_DECKS).map((deck) => ({
                id: deck.id.slice(0, MAX_DECK_ID_LENGTH),
                title: deck.title.slice(0, MAX_TITLE_LENGTH),
                slideCount: Math.min(deck.slideCount, MAX_SLIDES),
            })),
            activeDeckId: activeDeckId.slice(0, MAX_DECK_ID_LENGTH),
            activeDeckTitle: activeDeck.title.slice(0, MAX_TITLE_LENGTH),
            slideNumber: safeSlideNumber,
            slideCount,
            slideTitle: activeSlide.title.slice(0, MAX_TITLE_LENGTH),
            slides: activeDeck.slides
                .slice(0, MAX_SLIDES)
                .map((slide, index) => ({
                    slideNumber: index + 1,
                    title: slide.title.slice(0, MAX_TITLE_LENGTH),
                })),
        };
    }, [
        activeDeck,
        activeDeckId,
        activeSlide.title,
        deckSummaries,
        slideNumber,
        slidesVisible,
    ]);

    const handleToolCall = useCallback(
        (call: RealtimeToolCall) => {
            const before = getActiveSlideContext();

            switch (call.name) {
                case "show_slides":
                    showSlides();
                    return { ok: true, visible: true, ...before };
                case "hide_slides":
                    hideSlides();
                    return { ok: true, visible: false, ...before };
                case "next_slide": {
                    goNext();
                    const context = getActiveSlideContext();
                    return {
                        ok: true,
                        moved: context.slideNumber !== before.slideNumber,
                        ...context,
                    };
                }
                case "previous_slide": {
                    goPrevious();
                    const context = getActiveSlideContext();
                    return {
                        ok: true,
                        moved: context.slideNumber !== before.slideNumber,
                        ...context,
                    };
                }
                case "go_to_slide": {
                    if (!isRecord(call.arguments)) {
                        return {
                            ok: false,
                            error: "slide_number must be an integer.",
                        };
                    }

                    const requested = call.arguments.slide_number;
                    if (
                        !isBoundedInteger(requested, 1, before.totalSlides)
                    ) {
                        return {
                            ok: false,
                            error:
                                "slide_number must be an integer from 1 to " +
                                before.totalSlides +
                                ".",
                        };
                    }

                    goToSlideAnimated(requested);
                    const context = getActiveSlideContext();
                    return {
                        ok: true,
                        moved: context.slideNumber !== before.slideNumber,
                        ...context,
                    };
                }
                case "get_active_slide_context":
                    return { ok: true, visible: slidesVisible, ...before };
                default:
                    return {
                        ok: false,
                        error: "Unknown slide tool: " + call.name,
                    };
            }
        },
        [
            getActiveSlideContext,
            goNext,
            goPrevious,
            goToSlideAnimated,
            hideSlides,
            showSlides,
            slidesVisible,
        ]
    );

    const { error, start, status, stop, talking } = useRealtimeCompanion({
        onToolCall: handleToolCall,
    });

    const handleStart = useCallback(async () => {
        await start();
    }, [start]);

    const handleStop = useCallback(() => {
        stop();
    }, [stop]);

    const openController = useCallback(() => {
        if (popupRef.current && !popupRef.current.closed) {
            popupRef.current.focus();
            return;
        }

        popupRef.current = window.open(
            "/controller",
            "ControllerPopup",
            "width=1000,height=800,left=200,top=120,resizable,scrollbars=yes,status=no,toolbar=no,menubar=no,location=no"
        );
    }, []);

    const postStatus = useCallback(() => {
        popupRef.current?.postMessage(
            {
                type: "companion:status",
                status: STATUS_LABELS[status],
                error,
            },
            window.location.origin
        );
    }, [error, status]);

    const postSlidesState = useCallback(() => {
        popupRef.current?.postMessage(
            slidesStateSnapshot,
            window.location.origin
        );
    }, [slidesStateSnapshot]);

    useEffect(() => {
        openController();

        return () => {
            if (popupRef.current && !popupRef.current.closed) {
                popupRef.current.close();
            }
        };
    }, [openController]);

    useEffect(() => {
        const handleMessage = (event: MessageEvent<unknown>) => {
            if (
                event.origin !== window.location.origin ||
                event.source !== popupRef.current
            ) {
                return;
            }

            if (isControllerMessage(event.data)) {
                if (event.data.action === "start") {
                    void handleStart().catch(() => undefined);
                } else if (event.data.action === "stop") {
                    handleStop();
                } else {
                    postStatus();
                    postSlidesState();
                }
                return;
            }

            if (!isSlidesControllerMessage(event.data)) {
                return;
            }

            if (event.data.action === "select-deck") {
                selectActiveDeck(event.data.deckId);
            } else if (event.data.action === "previous") {
                goPrevious();
            } else if (event.data.action === "next") {
                goNext();
            } else if (event.data.action === "show") {
                showSlides();
            } else if (event.data.action === "hide") {
                hideSlides();
            } else if (
                event.data.action === "go-to" &&
                event.data.slideNumber <= activeDeck.slides.length
            ) {
                goToSlideAnimated(event.data.slideNumber);
            }
        };

        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [
        activeDeck.slides.length,
        goNext,
        goPrevious,
        goToSlideAnimated,
        handleStart,
        handleStop,
        hideSlides,
        postSlidesState,
        postStatus,
        selectActiveDeck,
        showSlides,
    ]);

    useEffect(() => {
        const popup = popupRef.current;
        if (!popup || popup.closed) {
            return;
        }

        postStatus();
    }, [postStatus]);

    useEffect(() => {
        const popup = popupRef.current;
        if (!popup || popup.closed) {
            return;
        }

        postSlidesState();
    }, [postSlidesState]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const target = event.target;
            if (
                target instanceof HTMLElement &&
                (target.isContentEditable ||
                    target.matches("input, textarea, select, button"))
            ) {
                return;
            }

            if (event.key === "Escape" && slidesVisible) {
                event.preventDefault();
                hideSlides();
            } else if (event.key === "ArrowLeft" && slidesVisible) {
                event.preventDefault();
                goPrevious();
            } else if (event.key === "ArrowRight" && slidesVisible) {
                event.preventDefault();
                goNext();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [goNext, goPrevious, hideSlides, slidesVisible]);

    const statusColor =
        status === "listening"
            ? "bg-emerald-400"
            : status === "connecting"
              ? "animate-pulse bg-amber-300"
              : status === "error"
                ? "bg-red-400"
                : "bg-white/45";

    const viewTransition = reduceMotion
        ? { duration: 0.01 }
        : { duration: 0.62, ease: [0.22, 1, 0.36, 1] as const };
    const slideTransition = reduceMotion
        ? { duration: 0.01 }
        : { duration: 0.52, ease: [0.22, 1, 0.36, 1] as const };

    return (
        <main className="relative h-screen w-screen overflow-hidden bg-[#05070c] text-white">
            <AnimatePresence initial={false} mode="wait">
                {!slidesVisible ? (
                    <motion.section
                        key="sophie"
                        aria-label="Sophie companion"
                        className="absolute inset-0 isolate flex items-center justify-center overflow-hidden"
                        initial={{ opacity: 0, scale: 0.985 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{
                            opacity: 0,
                            scale: 1.018,
                            filter: "blur(8px)",
                        }}
                        transition={viewTransition}
                    >
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_36%,rgba(37,99,235,0.16),transparent_35%),radial-gradient(circle_at_20%_80%,rgba(210,102,189,0.10),transparent_38%)]"
                        />
                        <AuroraEffect isTalking={talking} />

                        <motion.button
                            type="button"
                            onClick={showSlides}
                            aria-label="เปิดสไลด์เต็มหน้าจอ"
                            title="เปิดสไลด์"
                            className="group relative z-10 flex flex-col items-center rounded-[3rem] px-8 py-7 outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80"
                            whileHover={
                                reduceMotion ? undefined : { scale: 1.025 }
                            }
                            whileTap={
                                reduceMotion ? undefined : { scale: 0.985 }
                            }
                        >
                            <div className="relative drop-shadow-[0_34px_60px_rgba(37,99,235,0.28)]">
                                <TalkingHead
                                    talking={talking}
                                    className="h-[clamp(12rem,36vmin,22rem)] w-[clamp(12rem,36vmin,22rem)]"
                                />
                                <span
                                    aria-hidden="true"
                                    className={`absolute bottom-[9%] right-[9%] h-4 w-4 rounded-full ring-4 ring-[#05070c] ${statusColor}`}
                                />
                            </div>
                            <h1 className="mt-5 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
                                {COMPANION_NAME}
                            </h1>
                            <span className="mt-3 translate-y-1 text-sm font-medium text-white/0 transition duration-300 group-hover:translate-y-0 group-hover:text-white/55 group-focus-visible:translate-y-0 group-focus-visible:text-white/70">
                                คลิกเพื่อเปิดสไลด์
                            </span>
                        </motion.button>

                        <p className="sr-only" aria-live="polite">
                            {error || STATUS_LABELS[status]}
                        </p>
                    </motion.section>
                ) : (
                    <motion.section
                        key="slides"
                        aria-label="Slide presentation"
                        className="absolute inset-0 isolate flex items-center justify-center overflow-hidden bg-black"
                        initial={{
                            opacity: 0,
                            scale: 0.99,
                            filter: "blur(6px)",
                        }}
                        animate={{
                            opacity: 1,
                            scale: 1,
                            filter: "blur(0px)",
                        }}
                        exit={{
                            opacity: 0,
                            scale: 0.985,
                            filter: "blur(8px)",
                        }}
                        transition={viewTransition}
                    >
                        <AnimatePresence initial={false}>
                            <motion.div
                                key={`${activeDeckId}:${slideNumber}`}
                                className="absolute inset-0 flex items-center justify-center"
                                initial={{
                                    opacity: 0,
                                    x: reduceMotion ? 0 : slideDirection * 72,
                                    scale: reduceMotion ? 1 : 0.992,
                                    filter: reduceMotion
                                        ? "blur(0px)"
                                        : "blur(3px)",
                                }}
                                animate={{
                                    opacity: 1,
                                    x: 0,
                                    scale: 1,
                                    filter: "blur(0px)",
                                }}
                                exit={{
                                    opacity: 0,
                                    x: reduceMotion ? 0 : slideDirection * -52,
                                    scale: reduceMotion ? 1 : 0.996,
                                    filter: reduceMotion
                                        ? "blur(0px)"
                                        : "blur(2px)",
                                }}
                                transition={slideTransition}
                            >
                                <SlideCanvas
                                    deck={activeDeck}
                                    slideIndex={slideNumber - 1}
                                    className="max-w-[177.778vh] !rounded-none !shadow-none !ring-0"
                                />
                            </motion.div>
                        </AnimatePresence>

                        <motion.button
                            type="button"
                            onClick={hideSlides}
                            aria-label="ซ่อนสไลด์"
                            title="ซ่อนสไลด์"
                            className="group absolute right-2 top-2 z-30 rounded-full bg-slate-950/12 p-1.5 shadow-lg outline-none backdrop-blur-sm transition-colors hover:bg-slate-950/22 focus-visible:ring-2 focus-visible:ring-cyan-400 sm:right-3 sm:top-3"
                            whileHover={
                                reduceMotion ? undefined : { scale: 1.08 }
                            }
                            whileTap={
                                reduceMotion ? undefined : { scale: 0.94 }
                            }
                        >
                            <TalkingHead
                                talking={talking}
                                className="h-12 w-12 drop-shadow-md sm:h-14 sm:w-14"
                            />
                            <span
                                aria-hidden="true"
                                className={`absolute bottom-1 right-1 h-2.5 w-2.5 rounded-full ring-2 ring-white ${statusColor}`}
                            />
                            <span className="pointer-events-none absolute right-[calc(100%+0.5rem)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-slate-950/75 px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg backdrop-blur transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                                ซ่อนสไลด์
                            </span>
                        </motion.button>

                        <p className="sr-only" aria-live="polite">
                            สไลด์ {slideNumber} จาก {activeDeck.slides.length}: {activeSlide.title}
                        </p>
                    </motion.section>
                )}
            </AnimatePresence>

            <button
                type="button"
                onClick={openController}
                className="absolute left-3 top-3 z-40 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
                Controller
            </button>
        </main>
    );
};
