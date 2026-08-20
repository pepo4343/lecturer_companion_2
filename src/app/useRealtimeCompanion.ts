"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
    COMPANION_TOOLS,
    INITIAL_GREETING_INSTRUCTIONS,
    LIVE_MODEL,
    buildCompanionInstructions,
} from "@/lib/companion";

export type CompanionStatus = "idle" | "connecting" | "listening" | "error";

export type RealtimeToolCall = {
    callId: string;
    name: string;
    arguments: unknown;
};

type GeminiFunctionCall = {
    id?: string;
    name?: string;
    args?: unknown;
};

type GeminiPart = {
    text?: string;
    inlineData?: {
        data?: string;
        mimeType?: string;
    };
    inline_data?: {
        data?: string;
        mime_type?: string;
    };
};

type GeminiServerContent = {
    modelTurn?: { parts?: GeminiPart[] };
    model_turn?: { parts?: GeminiPart[] };
    interrupted?: boolean;
    turnComplete?: boolean;
    turn_complete?: boolean;
};

type GeminiServerMessage = {
    setupComplete?: object;
    setup_complete?: object;
    serverContent?: GeminiServerContent;
    server_content?: GeminiServerContent;
    toolCall?: { functionCalls?: GeminiFunctionCall[] };
    tool_call?: { function_calls?: GeminiFunctionCall[] };
    toolCallCancellation?: { ids?: string[] };
    tool_call_cancellation?: { ids?: string[] };
    sessionResumptionUpdate?: {
        resumable?: boolean;
        newHandle?: string;
        lastConsumedClientMessageIndex?: string;
    };
    session_resumption_update?: {
        resumable?: boolean;
        new_handle?: string;
        last_consumed_client_message_index?: string;
    };
    goAway?: object;
    go_away?: object;
    proxyError?: { message?: string };
    error?: { message?: string };
};

type GeminiSessionContext = {
    socket: WebSocket;
    generation: number;
};

type BufferedClientMessage = {
    index: number;
    wire: string;
    bytes: number;
    realtimeAudio: boolean;
};

type PendingToolResponse = {
    id: string;
    name: string;
    response: { result: unknown };
};

type UseRealtimeCompanionOptions = {
    onToolCall: (call: RealtimeToolCall) => unknown | Promise<unknown>;
};

const INPUT_SAMPLE_RATE = 16_000;
const OUTPUT_SAMPLE_RATE = 24_000;
const MAX_SOCKET_BUFFERED_BYTES = 512 * 1024;
const MAX_RESUMPTION_BUFFER_BYTES = 4 * 1024 * 1024;
const RESUMPTION_BUFFER_TARGET_BYTES = 3 * 1024 * 1024;
const MAX_RESUMPTION_AUDIO_BYTES = 256 * 1024;
const RESUMPTION_AUDIO_TARGET_BYTES = 192 * 1024;
const MAX_PENDING_AUDIO_SAMPLES = INPUT_SAMPLE_RATE;
const MAX_AUDIO_BATCH_SAMPLES = 1_536;
const AUDIO_FLUSH_RETRY_MS = 25;
const AUDIO_CONGESTION_RECONNECT_MS = 5_000;
const MAX_AUDIO_BATCHES_PER_FLUSH = 4;
const SETUP_TIMEOUT_MS = 20_000;
const GREETING_TIMEOUT_MS = 20_000;

class StartCancelledError extends Error {}

function websocketUrl() {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}/api/gemini/live`;
}

function setupMessage(sessionHandle: string | null) {
    return {
        setup: {
            model: LIVE_MODEL,
            generation_config: {
                response_modalities: ["AUDIO"],
            },
            system_instruction: {
                role: "system",
                parts: [{ text: buildCompanionInstructions() }],
            },
            tools: [
                {
                    function_declarations: COMPANION_TOOLS.map((tool) => ({
                        name: tool.name,
                        description: tool.description,
                        parameters_json_schema: tool.parameters,
                    })),
                },
            ],
            proactivity: {
                proactive_audio: true,
            },
            realtime_input_config: {
                automatic_activity_detection: {
                    disabled: false,
                    start_of_speech_sensitivity: "START_SENSITIVITY_LOW",
                    end_of_speech_sensitivity: "END_SENSITIVITY_HIGH",
                    prefix_padding_ms: 300,
                    silence_duration_ms: 500,
                },
                activity_handling: "START_OF_ACTIVITY_INTERRUPTS",
                turn_coverage: "TURN_INCLUDES_ONLY_ACTIVITY",
            },
            session_resumption: sessionHandle
                ? { handle: sessionHandle, transparent: true }
                : { transparent: true },
            context_window_compression: {
                trigger_tokens: "100000",
                sliding_window: {
                    target_tokens: "80000",
                },
            },
        },
    };
}

function encodePcm16(samples: Float32Array) {
    const bytes = new Uint8Array(samples.length * 2);
    const view = new DataView(bytes.buffer);

    for (let index = 0; index < samples.length; index += 1) {
        const sample = Math.max(-1, Math.min(1, samples[index]));
        const value =
            sample < 0
                ? Math.round(sample * 32768)
                : Math.round(sample * 32767);
        view.setInt16(index * 2, value, true);
    }

    let binary = "";
    for (let index = 0; index < bytes.length; index += 1) {
        binary += String.fromCharCode(bytes[index]);
    }
    return btoa(binary);
}

function decodePcm16(data: string) {
    const binary = atob(data);
    if (binary.length === 0 || binary.length % 2 !== 0) {
        throw new Error("Gemini returned malformed PCM audio.");
    }

    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }

    const view = new DataView(bytes.buffer);
    const samples = new Float32Array(bytes.length / 2);
    for (let index = 0; index < samples.length; index += 1) {
        samples[index] = view.getInt16(index * 2, true) / 32768;
    }
    return samples;
}

function delay(milliseconds: number) {
    return new Promise<void>((resolve) => {
        window.setTimeout(resolve, milliseconds);
    });
}

export function useRealtimeCompanion({
    onToolCall,
}: UseRealtimeCompanionOptions) {
    const socketRef = useRef<WebSocket | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const inputWorkletRef = useRef<AudioWorkletNode | null>(null);
    const silentGainRef = useRef<GainNode | null>(null);
    const outputSourcesRef = useRef(new Set<AudioBufferSourceNode>());
    const nextOutputStartRef = useRef(0);
    const activeRef = useRef(false);
    const startingRef = useRef(false);
    const microphoneForwardingRef = useRef(false);
    const reconnectingRef = useRef(false);
    const connectionGenerationRef = useRef(0);
    const sessionHandleRef = useRef<string | null>(null);
    const startupGreetingActiveRef = useRef(false);
    const startupGreetingTurnCompleteRef = useRef(false);
    const greetingTimeoutRef = useRef<number | null>(null);
    const handledToolCallIdsRef = useRef(new Set<string>());
    const inFlightToolCallIdsRef = useRef(new Set<string>());
    const cancelledToolCallIdsRef = useRef(new Set<string>());
    const pendingToolResponsesRef = useRef(
        new Map<string, PendingToolResponse>()
    );
    const resumptionBufferRef = useRef<BufferedClientMessage[]>([]);
    const resumptionBufferBytesRef = useRef(0);
    const resumptionAudioBytesRef = useRef(0);
    const pendingInputAudioRef = useRef<Float32Array[]>([]);
    const pendingInputAudioSamplesRef = useRef(0);
    const audioFlushTimerRef = useRef<number | null>(null);
    const audioBackpressureStartedAtRef = useRef<number | null>(null);
    const flushInputAudioRef = useRef<(generation: number) => void>(
        () => {}
    );
    const nextClientMessageIndexRef = useRef(1);
    const eventQueueRef = useRef(Promise.resolve());
    const toolQueueRef = useRef(Promise.resolve());
    const onToolCallRef = useRef(onToolCall);
    const handleMessageRef = useRef<
        (message: GeminiServerMessage, session: GeminiSessionContext) => void
    >(() => {});
    const reconnectRef = useRef<(generation: number) => void>(() => {});
    const [status, setStatus] = useState<CompanionStatus>("idle");
    const [error, setError] = useState<string | null>(null);
    const [talking, setTalking] = useState(false);

    useEffect(() => {
        onToolCallRef.current = onToolCall;
    }, [onToolCall]);

    const stopOutputAudio = useCallback(() => {
        for (const source of outputSourcesRef.current) {
            source.onended = null;
            try {
                source.stop();
            } catch {
                // The source may already have ended.
            }
            source.disconnect();
        }
        outputSourcesRef.current.clear();
        nextOutputStartRef.current = 0;
        setTalking(false);
    }, []);

    const closeConnection = useCallback(() => {
        connectionGenerationRef.current += 1;
        activeRef.current = false;
        startingRef.current = false;
        microphoneForwardingRef.current = false;
        reconnectingRef.current = false;
        sessionHandleRef.current = null;
        startupGreetingActiveRef.current = false;
        startupGreetingTurnCompleteRef.current = false;
        handledToolCallIdsRef.current.clear();
        inFlightToolCallIdsRef.current.clear();
        cancelledToolCallIdsRef.current.clear();
        pendingToolResponsesRef.current.clear();
        resumptionBufferRef.current = [];
        resumptionBufferBytesRef.current = 0;
        resumptionAudioBytesRef.current = 0;
        nextClientMessageIndexRef.current = 1;
        pendingInputAudioRef.current = [];
        pendingInputAudioSamplesRef.current = 0;
        if (audioFlushTimerRef.current !== null) {
            window.clearTimeout(audioFlushTimerRef.current);
            audioFlushTimerRef.current = null;
        }
        eventQueueRef.current = Promise.resolve();
        toolQueueRef.current = Promise.resolve();

        if (greetingTimeoutRef.current !== null) {
            window.clearTimeout(greetingTimeoutRef.current);
            greetingTimeoutRef.current = null;
        }

        const socket = socketRef.current;
        socketRef.current = null;
        if (
            socket &&
            socket.readyState !== WebSocket.CLOSED &&
            socket.readyState !== WebSocket.CLOSING
        ) {
            socket.close(1000, "Stopped");
        }
        audioBackpressureStartedAtRef.current = null;

        inputWorkletRef.current?.disconnect();
        if (inputWorkletRef.current) {
            inputWorkletRef.current.port.onmessage = null;
        }
        inputWorkletRef.current = null;
        inputSourceRef.current?.disconnect();
        inputSourceRef.current = null;
        silentGainRef.current?.disconnect();
        silentGainRef.current = null;

        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;

        const inputContext = inputAudioContextRef.current;
        inputAudioContextRef.current = null;
        if (inputContext && inputContext.state !== "closed") {
            void inputContext.close();
        }

        stopOutputAudio();
        const outputContext = outputAudioContextRef.current;
        outputAudioContextRef.current = null;
        if (outputContext && outputContext.state !== "closed") {
            void outputContext.close();
        }
    }, [stopOutputAudio]);

    const stop = useCallback(() => {
        closeConnection();
        setError(null);
        setStatus("idle");
    }, [closeConnection]);

    const failSession = useCallback(
        (message: string, generation: number) => {
            if (generation !== connectionGenerationRef.current) {
                return;
            }
            closeConnection();
            setError(message);
            setStatus("error");
        },
        [closeConnection]
    );

    const sendMessage = useCallback(
        (
            message: object,
            session?: GeminiSessionContext,
            allowBackpressure = false
        ) => {
            const socket = session?.socket ?? socketRef.current;
            const generation =
                session?.generation ?? connectionGenerationRef.current;

            if (
                !socket ||
                generation !== connectionGenerationRef.current ||
                socket !== socketRef.current ||
                socket.readyState !== WebSocket.OPEN
            ) {
                return false;
            }
            if (
                !allowBackpressure &&
                socket.bufferedAmount > MAX_SOCKET_BUFFERED_BYTES
            ) {
                return false;
            }

            const wire = JSON.stringify(message);
            const realtimeAudio =
                Object.prototype.hasOwnProperty.call(
                    message,
                    "realtime_input"
                ) ||
                Object.prototype.hasOwnProperty.call(
                    message,
                    "realtimeInput"
                );
            let recordsForResumption = !Object.prototype.hasOwnProperty.call(
                message,
                "setup"
            );
            const advancesClientMessageIndex = recordsForResumption;
            const bytes = wire.length;
            if (
                recordsForResumption &&
                realtimeAudio &&
                resumptionAudioBytesRef.current + bytes >
                    MAX_RESUMPTION_AUDIO_BYTES
            ) {
                let audioBytesToRemove =
                    resumptionAudioBytesRef.current +
                    bytes -
                    RESUMPTION_AUDIO_TARGET_BYTES;
                const retained: BufferedClientMessage[] = [];

                for (const entry of resumptionBufferRef.current) {
                    if (entry.realtimeAudio && audioBytesToRemove > 0) {
                        audioBytesToRemove -= entry.bytes;
                        resumptionAudioBytesRef.current -= entry.bytes;
                        resumptionBufferBytesRef.current -= entry.bytes;
                    } else {
                        retained.push(entry);
                    }
                }
                resumptionBufferRef.current = retained;

                if (
                    resumptionAudioBytesRef.current + bytes >
                    MAX_RESUMPTION_AUDIO_BYTES
                ) {
                    recordsForResumption = false;
                }
            }
            if (
                recordsForResumption &&
                resumptionBufferBytesRef.current + bytes >
                    MAX_RESUMPTION_BUFFER_BYTES
            ) {
                let bytesToRemove =
                    resumptionBufferBytesRef.current +
                    bytes -
                    RESUMPTION_BUFFER_TARGET_BYTES;
                const retained: BufferedClientMessage[] = [];

                for (const entry of resumptionBufferRef.current) {
                    if (entry.realtimeAudio && bytesToRemove > 0) {
                        bytesToRemove -= entry.bytes;
                        resumptionBufferBytesRef.current -= entry.bytes;
                        resumptionAudioBytesRef.current -= entry.bytes;
                    } else {
                        retained.push(entry);
                    }
                }
                resumptionBufferRef.current = retained;

                if (
                    resumptionBufferBytesRef.current + bytes >
                    MAX_RESUMPTION_BUFFER_BYTES
                ) {
                    if (realtimeAudio) {
                        recordsForResumption = false;
                    } else {
                        return false;
                    }
                }
            }

            try {
                socket.send(wire);
            } catch {
                return false;
            }

            if (recordsForResumption) {
                resumptionBufferRef.current.push({
                    index: nextClientMessageIndexRef.current,
                    wire,
                    bytes,
                    realtimeAudio,
                });
                resumptionBufferBytesRef.current += bytes;
                if (realtimeAudio) {
                    resumptionAudioBytesRef.current += bytes;
                }
            }
            if (advancesClientMessageIndex) {
                nextClientMessageIndexRef.current += 1;
            }
            return true;
        },
        []
    );

    const replayBufferedMessages = useCallback(
        (
            session: GeminiSessionContext,
            messages: BufferedClientMessage[]
        ) => {
            if (
                session.generation !== connectionGenerationRef.current ||
                session.socket !== socketRef.current ||
                session.socket.readyState !== WebSocket.OPEN
            ) {
                return false;
            }

            const replayed: BufferedClientMessage[] = [];
            let totalBytes = 0;
            let totalAudioBytes = 0;
            let nextIndex = 1;
            try {
                for (const message of messages) {
                    const { bytes, realtimeAudio, wire } = message;
                    totalBytes += bytes;
                    if (realtimeAudio) {
                        totalAudioBytes += bytes;
                    }
                    if (
                        totalBytes > MAX_RESUMPTION_BUFFER_BYTES ||
                        session.socket.bufferedAmount >
                            MAX_RESUMPTION_BUFFER_BYTES
                    ) {
                        return false;
                    }
                    session.socket.send(wire);
                    replayed.push({
                        index: nextIndex,
                        wire,
                        bytes,
                        realtimeAudio,
                    });
                    nextIndex += 1;
                }
            } catch {
                return false;
            }

            resumptionBufferRef.current = replayed;
            resumptionBufferBytesRef.current = totalBytes;
            resumptionAudioBytesRef.current = totalAudioBytes;
            nextClientMessageIndexRef.current = nextIndex;
            return true;
        },
        []
    );

    const flushInputAudio = useCallback(
        (generation: number) => {
            const scheduleRetry = (delayMs: number) => {
                if (audioFlushTimerRef.current !== null) {
                    return;
                }
                audioFlushTimerRef.current = window.setTimeout(() => {
                    audioFlushTimerRef.current = null;
                    flushInputAudioRef.current(generation);
                }, delayMs);
            };

            if (
                generation !== connectionGenerationRef.current ||
                !activeRef.current ||
                !microphoneForwardingRef.current ||
                reconnectingRef.current
            ) {
                return;
            }

            const socket = socketRef.current;
            if (!socket || socket.readyState !== WebSocket.OPEN) {
                return;
            }

            let batchesSent = 0;
            while (
                pendingInputAudioRef.current.length > 0 &&
                batchesSent < MAX_AUDIO_BATCHES_PER_FLUSH
            ) {
                if (socket.bufferedAmount > MAX_SOCKET_BUFFERED_BYTES) {
                    const now = Date.now();
                    const congestionStartedAt =
                        audioBackpressureStartedAtRef.current;
                    if (congestionStartedAt === null) {
                        audioBackpressureStartedAtRef.current = now;
                    } else if (
                        now - congestionStartedAt >=
                            AUDIO_CONGESTION_RECONNECT_MS &&
                        sessionHandleRef.current
                    ) {
                        pendingInputAudioRef.current = [];
                        pendingInputAudioSamplesRef.current = 0;
                        audioBackpressureStartedAtRef.current = null;
                        reconnectRef.current(generation);
                        return;
                    }
                    scheduleRetry(AUDIO_FLUSH_RETRY_MS);
                    return;
                }
                audioBackpressureStartedAtRef.current = null;

                let frameCount = 0;
                let batchSamples = 0;
                for (const frame of pendingInputAudioRef.current) {
                    if (
                        frameCount > 0 &&
                        batchSamples + frame.length >
                            MAX_AUDIO_BATCH_SAMPLES
                    ) {
                        break;
                    }
                    frameCount += 1;
                    batchSamples += frame.length;
                    if (batchSamples >= MAX_AUDIO_BATCH_SAMPLES) {
                        break;
                    }
                }

                const frames = pendingInputAudioRef.current.slice(
                    0,
                    frameCount
                );
                const samples =
                    frames.length === 1
                        ? frames[0]
                        : new Float32Array(batchSamples);
                if (frames.length > 1) {
                    let offset = 0;
                    for (const frame of frames) {
                        samples.set(frame, offset);
                        offset += frame.length;
                    }
                }

                const delivered = sendMessage({
                    realtime_input: {
                        media_chunks: [
                            {
                                mime_type:
                                    "audio/pcm;rate=" + INPUT_SAMPLE_RATE,
                                data: encodePcm16(samples),
                            },
                        ],
                    },
                });
                if (!delivered) {
                    scheduleRetry(AUDIO_FLUSH_RETRY_MS);
                    return;
                }

                pendingInputAudioRef.current.splice(0, frameCount);
                pendingInputAudioSamplesRef.current -= batchSamples;
                batchesSent += 1;
            }

            if (pendingInputAudioRef.current.length > 0) {
                scheduleRetry(0);
            }
        },
        [sendMessage]
    );
    useEffect(() => {
        flushInputAudioRef.current = flushInputAudio;
    }, [flushInputAudio]);

    const enqueueInputAudio = useCallback(
        (samples: Float32Array, generation: number) => {
            if (
                generation !== connectionGenerationRef.current ||
                !activeRef.current ||
                !microphoneForwardingRef.current ||
                reconnectingRef.current
            ) {
                return;
            }

            pendingInputAudioRef.current.push(samples);
            pendingInputAudioSamplesRef.current += samples.length;
            while (
                pendingInputAudioSamplesRef.current >
                    MAX_PENDING_AUDIO_SAMPLES &&
                pendingInputAudioRef.current.length > 1
            ) {
                const dropped = pendingInputAudioRef.current.shift();
                pendingInputAudioSamplesRef.current -= dropped?.length ?? 0;
            }
            flushInputAudioRef.current(generation);
        },
        []
    );

    const finishStartupGreeting = useCallback((generation: number) => {
        if (
            generation !== connectionGenerationRef.current ||
            !startupGreetingActiveRef.current ||
            !startupGreetingTurnCompleteRef.current ||
            outputSourcesRef.current.size > 0
        ) {
            return;
        }

        startupGreetingActiveRef.current = false;
        if (greetingTimeoutRef.current !== null) {
            window.clearTimeout(greetingTimeoutRef.current);
            greetingTimeoutRef.current = null;
        }
        microphoneForwardingRef.current = true;
        setError(null);
        setStatus("listening");
    }, []);

    const queueOutputAudio = useCallback(
        (encodedAudio: string, session: GeminiSessionContext) => {
            if (
                session.generation !== connectionGenerationRef.current ||
                session.socket !== socketRef.current
            ) {
                return;
            }

            const context = outputAudioContextRef.current;
            if (!context || context.state !== "running") {
                failSession(
                    "The browser cannot play Sophie's audio. Press Start in the main window and allow audio playback.",
                    session.generation
                );
                return;
            }

            let samples: Float32Array;
            try {
                samples = decodePcm16(encodedAudio);
            } catch (audioError) {
                failSession(
                    audioError instanceof Error
                        ? audioError.message
                        : "Gemini returned invalid audio.",
                    session.generation
                );
                return;
            }

            const buffer = context.createBuffer(
                1,
                samples.length,
                OUTPUT_SAMPLE_RATE
            );
            buffer.copyToChannel(samples, 0);

            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(context.destination);
            const startAt = Math.max(
                context.currentTime + 0.015,
                nextOutputStartRef.current
            );
            nextOutputStartRef.current = startAt + buffer.duration;
            outputSourcesRef.current.add(source);
            setTalking(true);

            source.onended = () => {
                source.disconnect();
                outputSourcesRef.current.delete(source);
                if (
                    session.generation !== connectionGenerationRef.current
                ) {
                    return;
                }
                if (outputSourcesRef.current.size === 0) {
                    nextOutputStartRef.current = 0;
                    setTalking(false);
                    finishStartupGreeting(session.generation);
                }
            };
            source.start(startAt);
        },
        [failSession, finishStartupGreeting]
    );

    const flushPendingToolResponses = useCallback(
        (generation: number, allowBackpressure = false) => {
            if (generation !== connectionGenerationRef.current) {
                return false;
            }

            const responses = [...pendingToolResponsesRef.current.values()];
            if (responses.length === 0) {
                return true;
            }
            if (
                !sendMessage(
                    {
                        tool_response: {
                            function_responses: responses,
                        },
                    },
                    undefined,
                    allowBackpressure
                )
            ) {
                return false;
            }

            for (const response of responses) {
                pendingToolResponsesRef.current.delete(response.id);
                handledToolCallIdsRef.current.add(response.id);
            }
            return true;
        },
        [sendMessage]
    );

    const queueToolCalls = useCallback(
        (calls: GeminiFunctionCall[], session: GeminiSessionContext) => {
            toolQueueRef.current = toolQueueRef.current
                .then(async () => {
                    for (const call of calls) {
                        const callId = call.id;
                        const name = call.name;
                        if (
                            !callId ||
                            !name ||
                            handledToolCallIdsRef.current.has(callId) ||
                            inFlightToolCallIdsRef.current.has(callId) ||
                            pendingToolResponsesRef.current.has(callId) ||
                            cancelledToolCallIdsRef.current.has(callId)
                        ) {
                            continue;
                        }
                        if (
                            session.generation !==
                            connectionGenerationRef.current
                        ) {
                            return;
                        }

                        inFlightToolCallIdsRef.current.add(callId);
                        let result: unknown;
                        try {
                            result = await onToolCallRef.current({
                                callId,
                                name,
                                arguments: call.args ?? {},
                            });
                        } catch (toolError) {
                            result = {
                                ok: false,
                                error:
                                    toolError instanceof Error
                                        ? toolError.message
                                        : "The display tool failed.",
                            };
                        } finally {
                            inFlightToolCallIdsRef.current.delete(callId);
                        }

                        if (
                            session.generation !==
                            connectionGenerationRef.current
                        ) {
                            return;
                        }
                        if (cancelledToolCallIdsRef.current.has(callId)) {
                            continue;
                        }

                        pendingToolResponsesRef.current.set(callId, {
                            id: callId,
                            name,
                            response: {
                                result: result ?? { ok: true },
                            },
                        });

                        const socket = socketRef.current;
                        if (
                            !reconnectingRef.current &&
                            socket?.readyState === WebSocket.OPEN &&
                            !flushPendingToolResponses(session.generation)
                        ) {
                            failSession(
                                "The Gemini Live session could not deliver a tool result.",
                                session.generation
                            );
                            return;
                        }
                    }
                })
                .catch(() => {
                    if (
                        session.generation ===
                        connectionGenerationRef.current
                    ) {
                        failSession(
                            "A Gemini tool call could not be processed.",
                            session.generation
                        );
                    }
                });
        },
        [failSession, flushPendingToolResponses]
    );

    const handleServerMessage = useCallback(
        (message: GeminiServerMessage, session: GeminiSessionContext) => {
            if (
                session.generation !== connectionGenerationRef.current ||
                session.socket !== socketRef.current
            ) {
                return;
            }

            if (message.proxyError?.message) {
                failSession(message.proxyError.message, session.generation);
                return;
            }
            if (message.error) {
                failSession(
                    message.error.message ||
                        "Gemini Live reported a session error.",
                    session.generation
                );
                return;
            }

            const resumption =
                message.sessionResumptionUpdate ??
                (message.session_resumption_update
                    ? {
                          resumable:
                              message.session_resumption_update.resumable,
                          newHandle:
                              message.session_resumption_update.new_handle,
                          lastConsumedClientMessageIndex:
                              message.session_resumption_update
                                  .last_consumed_client_message_index,
                      }
                    : undefined);
            if (resumption) {
                const acknowledged = Number(
                    resumption.lastConsumedClientMessageIndex
                );
                if (
                    Number.isSafeInteger(acknowledged) &&
                    acknowledged >= 0
                ) {
                    resumptionBufferRef.current =
                        resumptionBufferRef.current.filter(
                            (entry) => entry.index > acknowledged
                        );
                    resumptionBufferBytesRef.current =
                        resumptionBufferRef.current.reduce(
                            (total, entry) => total + entry.bytes,
                            0
                        );
                    resumptionAudioBytesRef.current =
                        resumptionBufferRef.current.reduce(
                            (total, entry) =>
                                total + (entry.realtimeAudio ? entry.bytes : 0),
                            0
                        );
                }

                if (resumption.resumable && resumption.newHandle) {
                    sessionHandleRef.current =
                        resumption.newHandle;
                }
            }

            const cancellation =
                message.toolCallCancellation ??
                message.tool_call_cancellation;
            for (const callId of cancellation?.ids ?? []) {
                cancelledToolCallIdsRef.current.add(callId);
                pendingToolResponsesRef.current.delete(callId);
            }

            const toolCalls =
                message.toolCall?.functionCalls ??
                message.tool_call?.function_calls ??
                [];
            if (toolCalls.length > 0) {
                queueToolCalls(toolCalls, session);
            }

            const serverContent =
                message.serverContent ?? message.server_content;
            if (serverContent?.interrupted) {
                stopOutputAudio();
                if (startupGreetingActiveRef.current) {
                    startupGreetingTurnCompleteRef.current = true;
                    finishStartupGreeting(session.generation);
                }
            }

            const parts =
                serverContent?.modelTurn?.parts ??
                serverContent?.model_turn?.parts ??
                [];
            for (const part of parts) {
                const inlineData = part.inlineData ?? part.inline_data;
                if (inlineData?.data) {
                    queueOutputAudio(inlineData.data, session);
                }
            }

            if (
                serverContent?.turnComplete ||
                serverContent?.turn_complete
            ) {
                if (startupGreetingActiveRef.current) {
                    startupGreetingTurnCompleteRef.current = true;
                    finishStartupGreeting(session.generation);
                }
            }

            if (message.goAway || message.go_away) {
                reconnectRef.current(session.generation);
            }
        },
        [
            failSession,
            finishStartupGreeting,
            queueOutputAudio,
            queueToolCalls,
            stopOutputAudio,
        ]
    );
    useEffect(() => {
        handleMessageRef.current = handleServerMessage;
    }, [handleServerMessage]);

    const connectTransport = useCallback(
        (generation: number, sessionHandle: string | null) =>
            new Promise<GeminiSessionContext>((resolve, reject) => {
                if (generation !== connectionGenerationRef.current) {
                    reject(
                        new StartCancelledError(
                            "Gemini Live startup was cancelled."
                        )
                    );
                    return;
                }

                const socket = new WebSocket(websocketUrl());
                socketRef.current = socket;
                const session = { socket, generation };
                let setupComplete = false;
                let settled = false;
                const timeout = window.setTimeout(() => {
                    if (!settled) {
                        settled = true;
                        reject(
                            new Error(
                                "Timed out while configuring Gemini Live."
                            )
                        );
                        socket.close(1000, "Setup timed out");
                    }
                }, SETUP_TIMEOUT_MS);

                const finishSetup = () => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    setupComplete = true;
                    window.clearTimeout(timeout);
                    resolve(session);
                };

                const failSetup = (message: string) => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    window.clearTimeout(timeout);
                    reject(new Error(message));
                };

                socket.addEventListener("open", () => {
                    if (
                        generation !== connectionGenerationRef.current ||
                        socketRef.current !== socket
                    ) {
                        socket.close(1000, "Stale connection");
                        return;
                    }
                    if (
                        !sendMessage(
                            setupMessage(sessionHandle),
                            session,
                            true
                        )
                    ) {
                        failSetup(
                            "The Gemini Live setup message could not be sent."
                        );
                    }
                });

                socket.addEventListener("message", (event) => {
                    eventQueueRef.current = eventQueueRef.current
                        .then(async () => {
                            const raw =
                                typeof event.data === "string"
                                    ? event.data
                                    : event.data instanceof Blob
                                      ? await event.data.text()
                                      : "";
                            if (
                                !raw ||
                                generation !==
                                    connectionGenerationRef.current ||
                                socketRef.current !== socket
                            ) {
                                return;
                            }

                            const message = JSON.parse(
                                raw
                            ) as GeminiServerMessage;
                            const setupError =
                                message.proxyError?.message ||
                                message.error?.message;
                            if (!setupComplete && setupError) {
                                failSetup(setupError);
                                if (
                                    socket.readyState === WebSocket.OPEN
                                ) {
                                    socket.close(
                                        1000,
                                        "Gemini setup failed"
                                    );
                                }
                                return;
                            }
                            if (
                                message.setupComplete ||
                                message.setup_complete
                            ) {
                                finishSetup();
                            }
                            handleMessageRef.current(message, session);
                        })
                        .catch(() => {
                            if (!setupComplete) {
                                failSetup(
                                    "Gemini Live returned an invalid setup response."
                                );
                            } else {
                                failSession(
                                    "A Gemini Live event could not be processed.",
                                    generation
                                );
                            }
                        });
                });

                socket.addEventListener("error", () => {
                    if (!setupComplete) {
                        failSetup(
                            "The Gemini Live WebSocket could not be opened."
                        );
                    }
                });

                socket.addEventListener("close", (event) => {
                    if (!setupComplete) {
                        const closeDetail = event.reason.trim();
                        failSetup(
                            closeDetail
                                ? `The Gemini Live connection closed during setup (${event.code}: ${closeDetail}).`
                                : `The Gemini Live connection closed during setup (code ${event.code}).`
                        );
                        return;
                    }
                    if (
                        generation !== connectionGenerationRef.current ||
                        socketRef.current !== socket
                    ) {
                        return;
                    }
                    if (activeRef.current) {
                        reconnectRef.current(generation);
                    }
                });
            }),
        [failSession, sendMessage]
    );

    const reconnectTransport = useCallback(
        async (generation: number) => {
            if (
                generation !== connectionGenerationRef.current ||
                !activeRef.current ||
                reconnectingRef.current
            ) {
                return;
            }

            const sessionHandle = sessionHandleRef.current;
            if (!sessionHandle) {
                failSession(
                    "The Gemini Live connection ended before it supplied a resumption handle. Press Record to reconnect.",
                    generation
                );
                return;
            }
            const unacknowledgedMessages =
                resumptionBufferRef.current.map((entry) => ({ ...entry }));

            reconnectingRef.current = true;
            microphoneForwardingRef.current = false;
            pendingInputAudioRef.current = [];
            pendingInputAudioSamplesRef.current = 0;
            if (audioFlushTimerRef.current !== null) {
                window.clearTimeout(audioFlushTimerRef.current);
                audioFlushTimerRef.current = null;
            }
            audioBackpressureStartedAtRef.current = null;
            setError(null);
            setStatus("connecting");

            const oldSocket = socketRef.current;
            socketRef.current = null;
            if (
                oldSocket &&
                oldSocket.readyState !== WebSocket.CLOSED &&
                oldSocket.readyState !== WebSocket.CLOSING
            ) {
                oldSocket.close(1000, "Resuming session");
            }

            const retryDelays = [0, 750, 2_000];
            for (const retryDelay of retryDelays) {
                if (retryDelay > 0) {
                    await delay(retryDelay);
                }
                if (generation !== connectionGenerationRef.current) {
                    return;
                }

                try {
                    const session = await connectTransport(
                        generation,
                        sessionHandle
                    );
                    if (
                        generation !== connectionGenerationRef.current ||
                        session.socket.readyState !== WebSocket.OPEN ||
                        session.socket !== socketRef.current
                    ) {
                        throw new StartCancelledError(
                            "The resumed Gemini transport closed."
                        );
                    }
                    if (
                        !replayBufferedMessages(
                            session,
                            unacknowledgedMessages
                        )
                    ) {
                        throw new Error(
                            "Gemini Live could not replay unacknowledged audio."
                        );
                    }
                    if (
                        !flushPendingToolResponses(generation, true)
                    ) {
                        throw new Error(
                            "Gemini Live could not deliver a pending tool result."
                        );
                    }

                    reconnectingRef.current = false;
                    startupGreetingActiveRef.current = false;
                    startupGreetingTurnCompleteRef.current = false;
                    microphoneForwardingRef.current = true;
                    setError(null);
                    setStatus("listening");
                    return;
                } catch {
                    const failedSocket =
                        socketRef.current as WebSocket | null;
                    socketRef.current = null;
                    if (
                        failedSocket &&
                        failedSocket.readyState !== WebSocket.CLOSED &&
                        failedSocket.readyState !== WebSocket.CLOSING
                    ) {
                        failedSocket.close(1000, "Retrying");
                    }
                }
            }

            reconnectingRef.current = false;
            failSession(
                "Sophie could not resume the Gemini Live session. Press Record to reconnect.",
                generation
            );
        },
        [
            connectTransport,
            failSession,
            flushPendingToolResponses,
            replayBufferedMessages,
        ]
    );
    useEffect(() => {
        reconnectRef.current = (generation) => {
            void reconnectTransport(generation);
        };
    }, [reconnectTransport]);

    const start = useCallback(async () => {
        if (activeRef.current || startingRef.current) {
            return;
        }

        closeConnection();
        startingRef.current = true;
        const generation = connectionGenerationRef.current;
        setError(null);
        setStatus("connecting");

        const ensureCurrent = () => {
            if (generation !== connectionGenerationRef.current) {
                throw new StartCancelledError(
                    "Gemini Live startup was cancelled."
                );
            }
        };

        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1,
                },
                video: false,
            });
            if (generation !== connectionGenerationRef.current) {
                mediaStream.getTracks().forEach((track) => track.stop());
                throw new StartCancelledError(
                    "Gemini Live startup was cancelled."
                );
            }
            mediaStreamRef.current = mediaStream;

            const inputContext = new AudioContext();
            inputAudioContextRef.current = inputContext;
            await inputContext.audioWorklet.addModule(
                "/pcm-capture-processor.js"
            );
            await inputContext.resume();
            ensureCurrent();

            const outputContext = new AudioContext();
            outputAudioContextRef.current = outputContext;
            await outputContext.resume();
            ensureCurrent();

            if (
                inputContext.state !== "running" ||
                outputContext.state !== "running"
            ) {
                throw new Error(
                    "The browser blocked audio. Press Start in the main window to allow microphone and speaker playback."
                );
            }

            const inputSource =
                inputContext.createMediaStreamSource(mediaStream);
            inputSourceRef.current = inputSource;
            const inputWorklet = new AudioWorkletNode(
                inputContext,
                "pcm-capture-processor"
            );
            inputWorkletRef.current = inputWorklet;
            const silentGain = inputContext.createGain();
            silentGain.gain.value = 0;
            silentGainRef.current = silentGain;
            inputSource
                .connect(inputWorklet)
                .connect(silentGain)
                .connect(inputContext.destination);

            inputWorklet.port.onmessage = (
                event: MessageEvent<Float32Array>
            ) => {
                const samples = event.data;
                if (!(samples instanceof Float32Array)) {
                    return;
                }
                enqueueInputAudio(samples, generation);
            };

            const session = await connectTransport(generation, null);
            ensureCurrent();
            if (
                session.socket !== socketRef.current ||
                session.socket.readyState !== WebSocket.OPEN
            ) {
                throw new Error(
                    "The Gemini Live connection closed during startup."
                );
            }

            activeRef.current = true;
            startupGreetingActiveRef.current = true;
            startupGreetingTurnCompleteRef.current = false;
            microphoneForwardingRef.current = false;

            const greetingSent = sendMessage({
                client_content: {
                    turns: [
                        {
                            role: "user",
                            parts: [
                                {
                                    text: `[APPLICATION STARTUP] ${INITIAL_GREETING_INSTRUCTIONS} Do not call a tool.`,
                                },
                            ],
                        },
                    ],
                    turn_complete: true,
                },
            });
            if (!greetingSent) {
                throw new Error(
                    "The Gemini Live session closed before Sophie could greet you."
                );
            }

            greetingTimeoutRef.current = window.setTimeout(() => {
                if (
                    generation !== connectionGenerationRef.current ||
                    !startupGreetingActiveRef.current
                ) {
                    return;
                }
                failSession(
                    "Sophie did not complete the startup greeting. Press Record to try again.",
                    generation
                );
            }, GREETING_TIMEOUT_MS);

            startingRef.current = false;
        } catch (startError) {
            const cancelled =
                startError instanceof StartCancelledError ||
                generation !== connectionGenerationRef.current;
            if (cancelled) {
                return;
            }

            closeConnection();
            const message =
                startError instanceof Error
                    ? startError.message
                    : "Unable to start the Gemini Live companion.";
            setError(message);
            setStatus("error");
            throw startError;
        }
    }, [
        closeConnection,
        connectTransport,
        enqueueInputAudio,
        failSession,
        sendMessage,
    ]);

    useEffect(() => closeConnection, [closeConnection]);

    return {
        error,
        start,
        status,
        stop,
        talking,
    };
}
