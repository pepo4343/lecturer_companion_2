import { createServer } from "node:http";
import next from "next";
import nextEnv from "@next/env";
import { GoogleAuth } from "google-auth-library";
import { WebSocket, WebSocketServer } from "ws";

const { loadEnvConfig } = nextEnv;
const dev = process.argv.includes("--dev");
loadEnvConfig(process.cwd(), dev);

const port = Number.parseInt(process.env.PORT || "3000", 10);
const listenHost = process.env.LISTEN_HOST || "localhost";
const websocketPath = "/api/gemini/live";
const modelId = "gemini-live-2.5-flash-native-audio";
const setupDeadlineMs = 10_000;
const heartbeatIntervalMs = 30_000;
const supportedLocations = new Set([
    "us-central1",
    "us-east1",
    "us-east4",
    "us-east5",
    "us-south1",
    "us-west1",
    "us-west4",
    "europe-central2",
    "europe-north1",
    "europe-southwest1",
    "europe-west1",
    "europe-west4",
    "europe-west8",
]);
const allowedFunctionNames = new Set([
    "show_slides",
    "hide_slides",
    "next_slide",
    "previous_slide",
    "go_to_slide",
    "get_active_slide_context",
]);
const maxSessionsPerIp = clampInteger(
    process.env.GEMINI_MAX_SESSIONS_PER_IP,
    1,
    20,
    3
);
const maxBytesPerWindow = clampInteger(
    process.env.GEMINI_MAX_BYTES_PER_10_SECONDS,
    1_000_000,
    20_000_000,
    8_000_000
);
const trustedProxy = process.env.TRUST_PROXY === "1";

const app = next({
    dev,
    hostname: listenHost,
    port,
    turbopack: dev,
});
await app.prepare();

const requestHandler = app.getRequestHandler();
const upgradeHandler = app.getUpgradeHandler();
const server = createServer((request, response) => {
    void requestHandler(request, response);
});
const webSocketServer = new WebSocketServer({
    noServer: true,
    maxPayload: 256 * 1024,
    perMessageDeflate: false,
});
const activeSessionsByIp = new Map();
let googleAuth;

function clampInteger(value, minimum, maximum, fallback) {
    const parsed = Number.parseInt(value || "", 10);
    if (!Number.isFinite(parsed)) {
        return fallback;
    }
    return Math.min(maximum, Math.max(minimum, parsed));
}

function configuredOrigins() {
    const configured = process.env.APP_ORIGIN?.trim();
    if (configured) {
        const origin = new URL(configured).origin;
        return new Set([origin]);
    }

    return new Set([
        `http://localhost:${port}`,
        `http://127.0.0.1:${port}`,
    ]);
}

const allowedOrigins = configuredOrigins();

function requestIp(request) {
    if (trustedProxy) {
        const forwarded = request.headers["x-forwarded-for"];
        const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
        const value = first?.split(",")[0]?.trim();
        if (value) {
            return value;
        }
    }

    return request.socket.remoteAddress || "unknown";
}

function rejectUpgrade(socket, status, message) {
    if (!socket.destroyed) {
        socket.write(
            `HTTP/1.1 ${status} ${message}\r\nConnection: close\r\n\r\n`
        );
        socket.destroy();
    }
}

function sendProxyError(socket, message) {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ proxyError: { message } }));
    }
}

function safeCloseDetail(value) {
    return String(value || "")
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 300);
}

function googleConfiguration() {
    const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
    const location =
        process.env.GOOGLE_CLOUD_LOCATION?.trim() || "us-central1";
    const voice = process.env.GEMINI_LIVE_VOICE?.trim() || "Leda";

    if (!project) {
        throw new Error(
            "GOOGLE_CLOUD_PROJECT is not configured on the server."
        );
    }
    if (!/^[a-z][a-z0-9-]{2,62}$/.test(project)) {
        throw new Error("GOOGLE_CLOUD_PROJECT is not a valid project ID.");
    }
    if (!supportedLocations.has(location)) {
        throw new Error(
            "GOOGLE_CLOUD_LOCATION is not supported by the configured Gemini Live model."
        );
    }
    if (!/^[A-Za-z][A-Za-z0-9_-]{1,63}$/.test(voice)) {
        throw new Error("GEMINI_LIVE_VOICE is not a valid voice name.");
    }

    return { project, location, voice };
}

async function accessToken() {
    googleAuth ??= new GoogleAuth({
        scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    });
    const token = await googleAuth.getAccessToken();
    if (!token) {
        throw new Error("Application Default Credentials returned no token.");
    }
    return token;
}

function enforceSetup(rawMessage, configuration) {
    const message = JSON.parse(rawMessage);
    if (
        !message ||
        typeof message !== "object" ||
        !message.setup ||
        typeof message.setup !== "object" ||
        Array.isArray(message.setup)
    ) {
        throw new Error("The first Gemini message must be a setup message.");
    }

    const setup = { ...message.setup };
    const toolContainer =
        Array.isArray(setup.tools) && setup.tools.length === 1
            ? setup.tools[0]
            : null;
    const declarations = toolContainer?.function_declarations;
    const functionNames = Array.isArray(declarations)
        ? declarations.map((declaration) => declaration?.name)
        : [];
    if (
        !Array.isArray(declarations) ||
        declarations.length !== allowedFunctionNames.size ||
        new Set(functionNames).size !== allowedFunctionNames.size ||
        functionNames.some((name) => !allowedFunctionNames.has(name))
    ) {
        throw new Error("Gemini setup contains unsupported tools.");
    }
    setup.tools = [{ function_declarations: declarations }];

    const generationConfig =
        setup.generation_config &&
        typeof setup.generation_config === "object" &&
        !Array.isArray(setup.generation_config)
            ? { ...setup.generation_config }
            : {};

    generationConfig.response_modalities = ["AUDIO"];
    generationConfig.speech_config = {
        voice_config: {
            prebuilt_voice_config: {
                voice_name: configuration.voice,
            },
        },
    };

    setup.model =
        `projects/${configuration.project}/locations/${configuration.location}/publishers/google/models/${modelId}`;
    setup.generation_config = generationConfig;
    setup.proactivity = { proactive_audio: true };
    delete setup.generationConfig;
    delete setup.enableAffectiveDialog;
    delete setup.enable_affective_dialog;

    return JSON.stringify({ setup });
}

function enforceClientMessage(rawMessage) {
    const message = JSON.parse(rawMessage);
    if (
        !message ||
        typeof message !== "object" ||
        Array.isArray(message)
    ) {
        throw new Error("Gemini client messages must be JSON objects.");
    }

    const allowedKeys = new Set([
        "realtime_input",
        "realtimeInput",
        "client_content",
        "clientContent",
        "tool_response",
        "toolResponse",
    ]);
    const keys = Object.keys(message);
    if (keys.length !== 1 || !allowedKeys.has(keys[0])) {
        throw new Error("Unsupported Gemini client message.");
    }
    return JSON.stringify(message);
}

async function proxyGemini(client, request) {
    const ip = requestIp(request);
    let sessionSlotReleased = false;
    const releaseSessionSlot = () => {
        if (sessionSlotReleased) {
            return;
        }
        sessionSlotReleased = true;
        const remaining = (activeSessionsByIp.get(ip) || 1) - 1;
        if (remaining > 0) {
            activeSessionsByIp.set(ip, remaining);
        } else {
            activeSessionsByIp.delete(ip);
        }
    };
    client.once("close", releaseSessionSlot);

    let configuration;
    try {
        configuration = googleConfiguration();
    } catch (error) {
        sendProxyError(
            client,
            error instanceof Error
                ? error.message
                : "Unable to configure Gemini Live."
        );
        client.close(1011, "Gemini Live configuration failed");
        return;
    }

    let upstream;
    let upstreamStarting = false;
    let upstreamSetupComplete = false;
    let setupSeen = false;
    let queuedBytes = 0;
    const queuedMessages = [];
    let bytesInWindow = 0;
    let windowStartedAt = Date.now();
    let clientAlive = true;
    let upstreamAlive = true;
    let closed = false;

    const clearTimers = () => {
        clearTimeout(setupTimer);
        clearInterval(heartbeat);
    };
    const closeSocket = (socket, code, reason) => {
        if (!socket || socket.readyState >= WebSocket.CLOSING) {
            return;
        }
        if (socket.readyState === WebSocket.CONNECTING) {
            socket.terminate();
        } else {
            socket.close(code, reason);
        }
    };
    const closeBoth = (code = 1000, reason = "Session ended") => {
        if (closed) {
            return;
        }
        closed = true;
        clearTimers();
        closeSocket(upstream, code, reason);
        closeSocket(client, code, reason);
    };

    const setupTimer = setTimeout(() => {
        sendProxyError(client, "Gemini Live setup timed out.");
        closeBoth(1008, "Setup timed out");
    }, setupDeadlineMs);
    const heartbeat = setInterval(() => {
        if (client.readyState === WebSocket.OPEN) {
            if (!clientAlive) {
                client.terminate();
                closeSocket(upstream, 1001, "Client heartbeat timed out");
                return;
            }
            clientAlive = false;
            client.ping();
        }

        if (upstream?.readyState === WebSocket.OPEN) {
            if (!upstreamAlive) {
                upstream.terminate();
                closeSocket(client, 1011, "Gemini heartbeat timed out");
                return;
            }
            upstreamAlive = false;
            upstream.ping();
        }
    }, heartbeatIntervalMs);

    client.on("pong", () => {
        clientAlive = true;
    });
    client.once("close", () => {
        closed = true;
        clearTimers();
        closeSocket(upstream, 1000, "Client closed");
    });
    client.once("error", () => closeBoth(1011, "Client connection failed"));

    const startUpstream = async () => {
        if (upstreamStarting || upstream || closed) {
            return;
        }
        upstreamStarting = true;

        try {
            const token = await accessToken();
            if (closed || client.readyState !== WebSocket.OPEN) {
                return;
            }

            const endpoint =
                `wss://${configuration.location}-aiplatform.googleapis.com/ws/google.cloud.aiplatform.v1.LlmBidiService/BidiGenerateContent`;
            const candidate = new WebSocket(endpoint, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                maxPayload: 8 * 1024 * 1024,
                perMessageDeflate: false,
            });
            upstream = candidate;

            candidate.on("open", () => {
                upstreamAlive = true;
                for (const message of queuedMessages.splice(0)) {
                    if (candidate.readyState !== WebSocket.OPEN) {
                        break;
                    }
                    candidate.send(message);
                }
                queuedBytes = 0;
            });
            candidate.on("pong", () => {
                upstreamAlive = true;
            });
            candidate.on("message", (data, isBinary) => {
                upstreamAlive = true;
                if (!isBinary && !upstreamSetupComplete) {
                    try {
                        const message = JSON.parse(data.toString("utf8"));
                        upstreamSetupComplete = Boolean(
                            message?.setupComplete || message?.setup_complete
                        );
                    } catch {
                        // Forward malformed upstream data so the renderer can
                        // report it through its normal protocol handling.
                    }
                }
                if (client.readyState === WebSocket.OPEN) {
                    client.send(data, { binary: isBinary });
                }
            });
            candidate.on("close", (code, reasonBuffer) => {
                if (upstream === candidate) {
                    upstream = undefined;
                }
                if (!closed && client.readyState === WebSocket.OPEN) {
                    if (!upstreamSetupComplete) {
                        const reason = safeCloseDetail(
                            reasonBuffer.toString("utf8")
                        );
                        const detail = reason
                            ? ` (code ${code}: ${reason})`
                            : ` (code ${code})`;
                        sendProxyError(
                            client,
                            `Gemini Live closed before setup completed${detail}. Check Google Cloud credentials, API access, model availability, region, and quota.`
                        );
                    }
                    client.close(1011, "Gemini Live connection ended");
                }
            });
            candidate.on("error", (error) => {
                const detail = safeCloseDetail(error?.message);
                sendProxyError(
                    client,
                    `The server could not connect to Gemini Live${detail ? `: ${detail}` : ""}. Check Google Cloud credentials, API access, region, and quota.`
                );
                closeBoth(1011, "Gemini Live connection failed");
            });
        } catch (error) {
            sendProxyError(
                client,
                error instanceof Error
                    ? error.message
                    : "Unable to authenticate with Gemini Live."
            );
            closeBoth(1011, "Gemini Live setup failed");
        }
    };

    client.on("message", (data, isBinary) => {
        if (isBinary) {
            closeBoth(1008, "Binary client frames are not supported");
            return;
        }

        const now = Date.now();
        if (now - windowStartedAt >= 10_000) {
            windowStartedAt = now;
            bytesInWindow = 0;
        }
        bytesInWindow += data.length;
        if (bytesInWindow > maxBytesPerWindow) {
            closeBoth(1008, "Client message rate exceeded");
            return;
        }

        let outgoing;
        let receivedSetup = false;
        try {
            const raw = data.toString("utf8");
            if (!setupSeen) {
                outgoing = enforceSetup(raw, configuration);
                setupSeen = true;
                receivedSetup = true;
                clearTimeout(setupTimer);
            } else {
                outgoing = enforceClientMessage(raw);
            }
        } catch {
            closeBoth(1008, "Invalid Gemini client message");
            return;
        }

        if (upstream?.readyState === WebSocket.OPEN) {
            upstream.send(outgoing);
        } else {
            queuedBytes += Buffer.byteLength(outgoing);
            if (queuedBytes > 512 * 1024) {
                closeBoth(1008, "Gemini startup queue exceeded");
                return;
            }
            queuedMessages.push(outgoing);
        }

        if (receivedSetup) {
            void startUpstream();
        }
    });
}

server.on("upgrade", (request, socket, head) => {
    let pathname;
    try {
        pathname = new URL(request.url || "/", "http://localhost").pathname;
    } catch {
        rejectUpgrade(socket, 400, "Bad Request");
        return;
    }

    if (pathname !== websocketPath) {
        void upgradeHandler(request, socket, head).catch(() => socket.destroy());
        return;
    }

    const origin = request.headers.origin;
    if (!origin || !allowedOrigins.has(origin)) {
        rejectUpgrade(socket, 403, "Forbidden");
        return;
    }

    const ip = requestIp(request);
    const currentSessions = activeSessionsByIp.get(ip) || 0;
    if (currentSessions >= maxSessionsPerIp) {
        rejectUpgrade(socket, 429, "Too Many Requests");
        return;
    }
    activeSessionsByIp.set(ip, currentSessions + 1);

    let reservationActive = true;
    const releaseReservation = () => {
        if (!reservationActive) {
            return;
        }
        reservationActive = false;
        const remaining = (activeSessionsByIp.get(ip) || 1) - 1;
        if (remaining > 0) {
            activeSessionsByIp.set(ip, remaining);
        } else {
            activeSessionsByIp.delete(ip);
        }
    };
    socket.once("error", releaseReservation);
    socket.once("close", releaseReservation);

    try {
        webSocketServer.handleUpgrade(request, socket, head, (client) => {
            reservationActive = false;
            webSocketServer.emit("connection", client, request);
        });
    } catch {
        releaseReservation();
        socket.destroy();
    }
});

webSocketServer.on("connection", (client, request) => {
    void proxyGemini(client, request);
});

server.listen(port, listenHost, () => {
    console.log(
        `Sophie is available at http://${listenHost}:${port} (${dev ? "development" : "production"})`
    );
});

async function shutdown() {
    for (const client of webSocketServer.clients) {
        client.close(1001, "Server shutting down");
    }
    webSocketServer.close();
    server.close();
    await app.close();
}

process.once("SIGINT", () => {
    void shutdown().finally(() => process.exit(0));
});
process.once("SIGTERM", () => {
    void shutdown().finally(() => process.exit(0));
});
