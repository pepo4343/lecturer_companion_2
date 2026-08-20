# Sophie - Lecturer Companion

Sophie is a hands-free teaching companion powered by `gemini-live-2.5-flash-native-audio` on Vertex AI. Proactive Audio lets her hear the lecture context while generally remaining silent until the lecturer addresses Sophie directly. Thai is the primary language; she follows an addressed English request in English.

## Requirements

- Node.js 22.12 or newer
- A Google Cloud project with billing enabled
- The Vertex AI API (`aiplatform.googleapis.com`) enabled
- Application Default Credentials (ADC) with `roles/aiplatform.user`
- A microphone

The default region is `us-central1`. This model is available only in supported US and Europe regions, not APAC.

## Local setup

Install dependencies:

```bash
npm install
```

Authenticate ADC and enable Vertex AI for your project:

```powershell
gcloud auth login
gcloud auth application-default login
gcloud services enable aiplatform.googleapis.com --project YOUR_PROJECT_ID
```

Create the local environment file:

```powershell
Copy-Item .env.example .env.local
```

Set at least the project ID in `.env.local`:

```dotenv
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_CLOUD_LOCATION=us-central1
GEMINI_LIVE_VOICE=Leda
APP_ORIGIN=http://localhost:3000
```

Start the browser version:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If the browser blocks the controller popup, use the **Controller** button in the main window. Start and Stop controls are available in both windows.

Use the npm scripts above: running `next dev` or `next start` directly bypasses the authenticated Gemini WebSocket relay.

For the local Electron version (which currently expects port 3000):

```bash
npm run dev:electron
```

## Using Sophie

1. Allow microphone and audio playback access.
2. Select **Start** in the main window or **Record** in the controller.
3. Sophie gives one brief Thai greeting, then begins forwarding microphone audio.
4. Address her at the start of a request: **Sophie**, **โซฟี**, or **โซฟี่**.
5. She answers in Thai by default and switches naturally to English when the addressed request is in English.
6. Speaking while Sophie is replying interrupts and stops her current response so she can listen to the new request.
7. Select **Stop** when finished.

Thai example: "โซฟีช่วยอธิบายเรื่องนี้ด้วยตัวอย่างง่าย ๆ ได้ไหม"

English example: "Sophie, can you explain that with a simple everyday example?"

Proactive Audio is probabilistic. The system instruction reinforces the address-only behavior, but it is not a hard security boundary or a deterministic wake-word detector.

## Reusable slide decks

The app includes **AI + IoT: เกษตรอัจฉริยะที่คิดเป็นระบบ**, a Thai-first 20-slide lesson planned for exactly 60 minutes for high-school students. Every slide carries presenter notes, Sophie-only context, and authoritative source links.

### During a lecture

- The projection starts in a clean Sophie-only view; slides stay hidden until explicitly opened.
- Choose the active deck from the **Active deck** dropdown in the controller.
- Open or hide slides from the controller. On the main screen, click central Sophie to open, click floating Sophie or press **Esc** to hide.
- While slides are visible, use the current-slide dropdown, **Previous** / **Next**, or the keyboard arrow keys.
- Deck choice and each deck's last slide are saved locally and restored for the next session.

Sophie examples:

- "โซฟี เปิดสไลด์"
- "โซฟี ซ่อนสไลด์"
- "โซฟี ไปสไลด์ถัดไป"
- "โซฟี กลับไปสไลด์ก่อนหน้า"
- "โซฟี ไปสไลด์ที่ 12"
- "โซฟี ช่วยอธิบายสไลด์นี้เพิ่ม และบอกแหล่งข้อมูลด้วย"

Deck selection is intentionally lecturer-only. Sophie can navigate the active deck and read its trusted context, but cannot replace the selected deck.

### Add another session

1. Create another typed deck beside `src/lib/decks/ai-iot-agriculture-th.ts`.
2. Give every slide concise visible content plus `speakerNotes`, `assistantContext`, and `sources`.
3. Export the deck and add it to the `slideDecks` registry in `src/lib/decks/index.ts`.
4. Restart the app. The new deck appears automatically in the controller dropdown.

Deck and slide position are persisted as identifiers only; slide content and credentials are never written to browser storage.

## Architecture and privacy

The renderer never receives Google credentials. It sends PCM microphone audio to the same-origin application WebSocket relay at `/api/gemini/live`; the relay authenticates to Vertex AI with server-side ADC. Audio and session context are processed by Google Cloud while a session is active.

Gemini Live connections rotate after roughly 10 minutes. The app requests session resumption and context-window compression, reconnects with the latest handle, preserves unacknowledged control/tool messages, and keeps only a short rolling tail of microphone audio for replay. It does not replay the startup greeting during transport rotation. Session resumption retains session context; review that behavior against your institution's privacy requirements.

For production, use an attached service account or workload identity. Do not bundle a service-account JSON file, ADC credentials, or an access token into a distributed Electron app.

## Deployment security

The local relay enforces an exact `APP_ORIGIN`, bounded WebSocket frames, per-IP concurrency, and a byte-rate limit. These are safeguards, not user authentication. Before public deployment:

- Put the app behind HTTPS/WSS and an authenticated reverse proxy.
- Add real user authorization and durable per-user quotas.
- Set `APP_ORIGIN` to the exact public origin.
- Set `TRUST_PROXY=1` only when the app is behind a trusted proxy that overwrites forwarding headers.
- Run the relay with a least-privilege identity that has `roles/aiplatform.user`.
- Deploy a long-lived Node process (or separate relay service) whose proxy supports WebSocket upgrades; a request-only serverless route cannot host this session.

The old repository history contains a Google service-account private key and previously exposed a Gemini API key in browser code. Revoke and rotate both credentials, inspect their use, and scrub Git history before sharing or publishing the repository. Deleting the old source files did not invalidate those credentials.

## Model lifecycle

The requested model is GA, but Proactive Audio is Preview. Google lists `gemini-live-2.5-flash-native-audio` for retirement on **December 13, 2026**. Keep the provider boundary isolated and plan another model evaluation before that date.

- [Model details and lifecycle](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/gemini/2-5-flash-live-api)
- [Proactive Audio configuration](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/live-api/configure-gemini-capabilities)
- [Session resumption and compression](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/live-api/start-manage-session)
- [Google's WebSocket proxy tutorial](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/live-api/get-started-websocket)
