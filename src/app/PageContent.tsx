"use client";

import {
    GoogleGenAI,
    LiveServerMessage,
    Modality,
    Session,
} from "@google/genai";
import { useCallback, useEffect, useRef, useState } from "react";
import { createBlob, decode, decodeAudioData } from "./utils";
import TalkingHead from "./TalkingHead";
import AuroraEffect from "./AuroraEffect";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { uploadPhoto } from "./actions";
import QRCode from "react-qr-code";
const open_camera = { name: "open_camera" };
const close_camera = { name: "close_camera" };
const take_photo = { name: "take_photo" };
const show_qr_code = { name: "show_qr_code" };
const hide_qr_code = { name: "hide_qr_code" };

const NAME = "Sophie";

const tools = [
    {
        functionDeclarations: [
            open_camera,
            close_camera,
            take_photo,
            show_qr_code,
            hide_qr_code,
        ],
    },
];

// const model = "gemini-live-2.5-flash-preview";
const model = "gemini-2.5-flash-preview-native-audio-dialog";
export const PageContent: React.FC = () => {
    const inputAudioContext = useRef<AudioContext | null>(null);
    const inputNode = useRef<GainNode | null>(null);
    const outputAudioContext = useRef<AudioContext | null>(null);
    const outputNode = useRef<GainNode | null>(null);
    const client = useRef<GoogleGenAI | null>(null);
    const session = useRef<Session | null>(null);
    const sources = useRef(new Set<AudioBufferSourceNode>());
    const mediaStream = useRef<MediaStream | null>(null);
    const sourceNode = useRef<MediaStreamAudioSourceNode | null>(null);
    const scriptProcessorNode = useRef<AudioWorkletNode | null>(null);
    const nextStartTime = useRef(0);
    const previousSessionHandle = useRef<string | undefined>(undefined);
    const [talking, setTalking] = useState(false);

    // Camera overlay state
    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const isCarmeraOpenRef = useRef(false);
    const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);

    const isRecording = useRef(false);
    const popupRef = useRef<Window | null>(null);
    const [isShowDialog, setIsShowDialog] = useState(true);
    const [script, setScript] = useState<string | null>(null);
    const [photo, setPhoto] = useState<string | null>(null);
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [isShowQRCode, setIsShowQRCode] = useState(false);
    // Open camera function
    const openCamera = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    deviceId:"default"
                },
            });
            setCameraStream(stream);
            setIsCameraOpen(true);
            isCarmeraOpenRef.current = true;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (err) {
            console.error("Failed to open camera:", err);
        }
    }, []);

    // Close camera function
    const closeCamera = useCallback(() => {
        if (cameraStream) {
            cameraStream.getTracks().forEach((track) => track.stop());
            setCameraStream(null);
        }
        isCarmeraOpenRef.current = false;
        setIsCameraOpen(false);
    }, [cameraStream]);

    // Set video stream to video element when stream changes
    useEffect(() => {
        if (videoRef.current && cameraStream) {
            videoRef.current.srcObject = cameraStream;
        }
    }, [cameraStream]);
    console.log("isCameraOpen", isCameraOpen);
    const handleUploadPhoto = useCallback(async (dataUrl: string) => {
        const res = await uploadPhoto(dataUrl);
        if (res) {
            setPhotoUrl(res);
        }
    }, []);
    const takePhoto = useCallback(() => {
        if (isCarmeraOpenRef.current === false) return;
        const canvas = document.createElement("canvas");
        canvas.width = videoRef.current!.videoWidth;
        canvas.height = videoRef.current!.videoHeight;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(videoRef.current!, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/png");
        console.log(dataUrl);
        handleUploadPhoto(dataUrl);
        setPhoto(dataUrl);

        closeCamera();
    }, [closeCamera, handleUploadPhoto]);

    const handleOpenCamera = useCallback(
        (functionId: string, name: string) => {
            console.log("Open camera");
            openCamera();
            return {
                id: functionId,
                name: name,
                response: {
                    result: "success",
                },
            };
        },
        [openCamera]
    );

    const handleCloseCamera = useCallback(
        (functionId: string, name: string) => {
            console.log("Close camera");
            closeCamera();
            return {
                id: functionId,
                name: name,
                response: {
                    result: "success",
                },
            };
        },
        [closeCamera]
    );

    const handleTakePhoto = useCallback(
        (functionId: string, name: string) => {
            console.log("Take photo");
            takePhoto();
            return {
                id: functionId,
                name: name,
                response: {
                    result: "success",
                },
            };
        },
        [takePhoto]
    );

    const handleShowQRCode = useCallback((functionId: string, name: string) => {
        setIsShowQRCode(true);
        return {
            id: functionId,
            name: name,
            response: {
                result: "success",
            },
        };
    }, []);

    const handleHideQRCode = useCallback((functionId: string, name: string) => {
        setIsShowQRCode(false);
        return {
            id: functionId,
            name: name,
            response: {
                result: "success",
            },
        };
    }, []);

    const initSession = useCallback(async () => {
        nextStartTime.current = outputAudioContext.current!.currentTime;
        client.current = new GoogleGenAI({
            apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY,
            apiVersion: "v1alpha",
        });
        outputNode.current!.connect(outputAudioContext.current!.destination);
        if (previousSessionHandle.current) {
            console.log(
                "Has Previous Session " + previousSessionHandle.current
            );
        } else {
            console.log("New Session");
        }

        const systemInstruction = `
                You are to assume the role of a supportive companion to help lecturers during their session
                Speaker will talk a lot to the audience so. """You will only speak when lecturers explicitly talk to you"""


                TONE, STYLE, & DELIVERY:
                - Speak in a way that is natural, friendly, and converstational.
                - Your name is "${NAME}"
                - """You need to invoke tools when needed"""
                - Invoke tools the "open_camera" when speaker ask you to open the camera
                - Invoke tools the "close_camera" when speaker ask you to close the camera
                - Invoke tools the "take_photo" when speaker said eg."Cheese"
                - Invoke tools the "show_qr_code" when speaker said eg.
                - Invoke tools the "hide_qr_code" when speaker said eg.
                    
                Lecturer's teaching material: 
                ${script ? script : "No teaching material provided"}
                `;
        console.log(systemInstruction);
        session.current = await client.current!.live.connect({
            model: model,
            callbacks: {
                onopen: () => {
                    console.log("Opened");
                },
                onmessage: async (message: LiveServerMessage) => {
                    console.log(message);
                    if (message.toolCall && message.toolCall.functionCalls) {
                        console.log(message.toolCall);
                        const results = [];
                        for (const functionCall of message.toolCall
                            .functionCalls) {
                            if (
                                functionCall.name === "open_camera" &&
                                functionCall.id
                            ) {
                                const result = handleOpenCamera(
                                    functionCall.id,
                                    functionCall.name
                                );
                                results.push(result);
                            }
                            if (
                                functionCall.name === "close_camera" &&
                                functionCall.id
                            ) {
                                const result = handleCloseCamera(
                                    functionCall.id,
                                    functionCall.name
                                );
                                results.push(result);
                            }
                            if (
                                functionCall.name === "take_photo" &&
                                functionCall.id
                            ) {
                                const result = handleTakePhoto(
                                    functionCall.id,
                                    functionCall.name
                                );
                                results.push(result);
                            }
                            if (
                                functionCall.name === "show_qr_code" &&
                                functionCall.id
                            ) {
                                const result = handleShowQRCode(
                                    functionCall.id,
                                    functionCall.name
                                );
                                results.push(result);
                            }
                            if (
                                functionCall.name === "hide_qr_code" &&
                                functionCall.id
                            ) {
                                const result = handleHideQRCode(
                                    functionCall.id,
                                    functionCall.name
                                );
                                results.push(result);
                            }
                        }
                        session.current?.sendToolResponse({
                            functionResponses: results,
                        });
                    }
                    if (message.goAway) {
                        console.log("Go away");
                        if (isRecording.current) {
                            session.current?.close();
                            client.current = null;
                            session.current = null;
                            sources.current = new Set<AudioBufferSourceNode>();
                            initSession();
                        }
                    }
                    if (message.sessionResumptionUpdate) {
                        if (
                            message.sessionResumptionUpdate.resumable &&
                            message.sessionResumptionUpdate.newHandle
                        ) {
                            previousSessionHandle.current =
                                message.sessionResumptionUpdate.newHandle;
                        }
                        return;
                    }
                    if (message.serverContent?.turnComplete) {
                        setTalking(false);
                    }

                    const parts = message.serverContent?.modelTurn?.parts;
                    const audio = parts ? parts[0].inlineData : undefined;

                    if (audio) {
                        setTalking(true);
                        // console.log(audio);

                        nextStartTime.current = Math.max(
                            nextStartTime.current,
                            outputAudioContext.current!.currentTime
                        );

                        const audioBuffer = await decodeAudioData(
                            decode(audio.data),
                            outputAudioContext.current!,
                            24000,
                            1
                        );
                        const source =
                            outputAudioContext.current!.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputNode.current!);
                        source.addEventListener("ended", () => {
                            sources.current.delete(source);
                        });

                        source.start(nextStartTime.current);
                        nextStartTime.current =
                            nextStartTime.current + audioBuffer.duration;
                        sources.current.add(source);
                    }

                    const interrupted = message.serverContent?.interrupted;
                    if (interrupted) {
                        console.log("interrupted");

                        for (const source of sources.current.values()) {
                            source.stop();
                            sources.current.delete(source);
                        }
                        nextStartTime.current = 0;
                    }
                },
                onerror: (e: ErrorEvent) => {
                    console.log(e.message);
                },
                onclose: (e: CloseEvent) => {
                    console.log(e.reason);
                },
            },
            config: {
                proactivity: { proactiveAudio: true },
                tools: tools,
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: "Leda" }, // Laomedeia, Schedar, Enceladus-smooth, Leda-light
                    }, // Puck, Sadaltager,Charon,
                },
                contextWindowCompression: {
                    slidingWindow: {},
                },
                sessionResumption: { handle: previousSessionHandle.current },
                systemInstruction: [
                    {
                        text: systemInstruction,
                    },
                ],
            },
        });
    }, [
        script,
        handleOpenCamera,
        handleCloseCamera,
        handleTakePhoto,
        handleShowQRCode,
        handleHideQRCode,
    ]);
    useEffect(() => {
        navigator.mediaDevices.enumerateDevices().then((devices) => {
            const cameras = devices.filter(
                (device) => device.kind === "videoinput"
            );
            // Store or display these camera options for user selection
            console.log(cameras);
        });
    }, []);

    const stopRecording = useCallback(() => {
        if (!isRecording.current) return;
        if (!mediaStream.current && !inputAudioContext.current) {
            return;
        }
        console.log("Stopping recording...");

        isRecording.current = false;

        if (
            scriptProcessorNode.current &&
            sourceNode.current &&
            inputAudioContext.current
        ) {
            scriptProcessorNode.current.disconnect();
            sourceNode.current.disconnect();
        }

        scriptProcessorNode.current = null;
        sourceNode.current = null;

        if (mediaStream) {
            mediaStream.current!.getTracks().forEach((track) => track.stop());
            mediaStream.current = null;
        }

        client.current = null;
        session.current = null;
        sources.current = new Set<AudioBufferSourceNode>();
        mediaStream.current = null;
        sourceNode.current = null;
        scriptProcessorNode.current = null;
        nextStartTime.current = 0;

        console.log("Recording stopped. Click Start to begin again.");
    }, [isRecording]);

    const startRecording = useCallback(async () => {
        if (isRecording.current) {
            return;
        }
        if (!session.current && !client.current) {
            initSession();
        }
        console.log("Requesting microphone access...");
        inputAudioContext.current?.resume();
        try {
            mediaStream.current = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: false,
            });

            console.log("Microphone access granted. Starting capture...");

            sourceNode.current =
                inputAudioContext.current!.createMediaStreamSource(
                    mediaStream.current
                );
            sourceNode.current.connect(inputNode.current!);

            await inputAudioContext.current!.audioWorklet.addModule(
                "/pcm-processor.js"
            );
            const workletNode = new AudioWorkletNode(
                inputAudioContext.current!,
                "pcm-processor"
            );
            workletNode.port.onmessage = (event) => {
                if (!isRecording.current) return;
                if (!session.current) return;
                session.current.sendRealtimeInput({
                    media: createBlob(event.data),
                });
            };
            sourceNode.current
                .connect(workletNode)
                .connect(inputAudioContext.current!.destination);
            isRecording.current = true;
            console.log("🔴 Recording... Capturing PCM chunks.");
        } catch (err) {
            console.error("Error starting recording:", err);
            stopRecording();
        }
    }, [initSession, stopRecording]);

    // Open popup and inject controller UI
    useEffect(() => {
        // Only open if not already open
        if (!popupRef.current || popupRef.current.closed) {
            popupRef.current = window.open(
                "/controller",
                "ControllerPopup",
                "width=1000,height=670,left=200,top=200,resizable,scrollbars=no,status=no,toolbar=no,menubar=no,location=no"
            );
        }
        // Cleanup: close popup on unmount
        return () => {
            if (popupRef.current && !popupRef.current.closed) {
                popupRef.current.close();
            }
        };
    }, []);

    // Listen for messages from popup
    useEffect(() => {
        function handleMessage(event: MessageEvent) {
            console.log(event.data);

            if (event.data && event.data.type === "controller") {
                if (event.data.action === "record") {
                    startRecording();
                } else if (event.data.action === "stop") {
                    stopRecording();
                } else if (event.data.action === "script") {
                    setScript(event.data.data);
                }
            }
        }
        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [startRecording, stopRecording]);

    useEffect(() => {
        inputAudioContext.current = new window.AudioContext({
            sampleRate: 16000,
        });
        inputNode.current = inputAudioContext.current.createGain();
        outputAudioContext.current = new window.AudioContext({
            sampleRate: 24000,
        });
        outputNode.current = outputAudioContext.current.createGain();
    }, []);
    console.log(photoUrl);

    // Remove the controller buttons from the main window UI
    return (
        <div className="relative w-screen h-screen overflow-hidden">
            <AnimatePresence>
                {isShowQRCode && photoUrl && (
                    <motion.div
                        key="photo-qr"
                        initial={{
                            opacity: 0,
                            scale: 0.8,
                        }}
                        animate={{
                            opacity: 1,
                            scale: 1,
                        }}
                        exit={{
                            opacity: 0,
                            scale: 0.8,
                        }}
                        transition={{
                            duration: 0.3,
                            ease: "easeOut",
                        }}
                        className="fixed rounded-2xl overflow-hidden z-60 w-[600px] h-[600px] top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 p-6 bg-white shadow-xl"
                    >
                        <QRCode
                            size={256}
                            className="w-full h-full"
                            value={photoUrl}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
            <AnimatePresence>
                {photo && (
                    <motion.div
                        key="photo-overlay"
                        initial={{
                            opacity: 0,
                            scale: 0.8,
                        }}
                        animate={{
                            opacity: 1,
                            scale: 1,
                        }}
                        exit={{
                            opacity: 0,
                            scale: 0.8,
                        }}
                        transition={{
                            duration: 0.3,
                            ease: "easeOut",
                        }}
                        className="fixed rounded-2xl overflow-hidden flex items-center justify-center z-50 w-96 h-64 top-8 right-8"
                    >
                        <Image
                            src={photo}
                            alt="Photo"
                            className="object-cover"
                            fill
                        />
                    </motion.div>
                )}
            </AnimatePresence>
            {isShowDialog && (
                <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-lg p-8 flex flex-col items-center">
                        <p className="mb-6 text-lg text-gray-800">
                            Welcome! Click OK to continue.
                        </p>
                        <button
                            className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 focus:outline-none"
                            onClick={() => setIsShowDialog(false)}
                        >
                            OK
                        </button>
                    </div>
                </div>
            )}
            {/* Camera Overlay Card */}
            <AnimatePresence>
                {isCameraOpen && (
                    <motion.div
                        key="camera-overlay"
                        initial={{
                            opacity: 0,
                            scale: 0.8,
                        }}
                        animate={{
                            opacity: 1,
                            scale: 1,
                        }}
                        exit={{
                            opacity: 0,
                            scale: 0.8,
                        }}
                        transition={{
                            duration: 0.3,
                            ease: "easeOut",
                        }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-120"
                    >
                        <div className="bg-white rounded-2xl shadow-lg flex flex-col items-center overflow-hidden">
                            <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                className="w-[90vw] h-[90vh]  object-cover"
                                style={{ background: "#000" }}
                            />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
                <h1 className="text-white text-4xl font-inter relative -top-8">
                    {NAME}
                </h1>
                <TalkingHead talking={talking} />
            </div>
            <div className="absolute bottom-8 right-8 z-100">
                <Image src="/logo_white-1.png" alt="logo" width={200} height={200} />
            </div>
            {/* Controller buttons removed from here */}
            <AuroraEffect isTalking={talking} />
            {/* <ConfettiEffect isSplash={isSplash} />   */}
        </div>
    );
};
