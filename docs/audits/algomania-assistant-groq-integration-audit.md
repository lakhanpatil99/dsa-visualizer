# AlgoMania Assistant — Groq AI Integration Audit & Implementation Blueprint (Phase 1)

**Audit Date:** 2026-12-15  
**Repository Root:** `D:\download\dsa-visualizer-main\dsa-visualizer-main`  
**Active Branch:** `fix/phase-a-algorithm-correctness` (`c9ec715`)  
**Target Environment Configuration (Vercel):** `GROQ_API_KEY` (server-only secret) and `GROQ_MODEL=openai/gpt-oss-120b`  
**Audit Mode:** **STRICTLY READ-ONLY** (Zero source code, API routes, dependencies, env files, or tests modified)

---

## 1. Executive Summary

AlgoMania already ships a polished, responsive, accessible website assistant (`AlgoManiaAssistant`) globally mounted in `pages/_app.js` with persistent `sessionStorage`, smooth mobile `visualViewport` pinning, Web Speech voice input (`useVoiceInput`), user-triggered Web Speech TTS output with speed/language/voice selection (`useVoiceOutput`), starter suggestion chips, follow-up suggestions, and deterministic local FAQ matching (`lib/chatbot/intentMatcher.js` + `lib/chatbot/faqData.js`).

Upgrading to a **Hybrid Assistant (System A: Existing Local FAQ + System B: Server-Side Groq AI `openai/gpt-oss-120b`)** fits naturally into `AlgoManiaAssistant.handleSendMessage` without adding a second widget or touching `ChatWindow`’s core layout, voice engines, or existing local FAQ answers.

However, empirical testing of `matchIntent()` against general CS questions uncovered **three critical routing traps** that must be handled in Phase 2:
1. **False-positive local matches on technical questions:** Queries such as `"What is Apache Kafka?"` (`kafka_lab`, confidence `0.35`), `"How does a database index work?"` (`dsa_visualizer`, confidence `0.24` via `'work'` prefix-matching `'workspace'`), and `"Write BFS in Python"` (`internship_tracks`, confidence `0.28` via `'python'`) currently match local FAQ intents above threshold `4.2` — meaning a naive `if (reply.isFallback)` check would prevent those questions from reaching Groq.
2. **Hardcoded zero-fetch test guard:** `tests/chatbot_assistant.test.mjs:226-229` enforces `assert.doesNotMatch(code, /openai|anthropic|generativelanguage|fetch\(/i)` across `AlgoManiaAssistant.js`, `intentMatcher.js`, and `ChatWindow.js`. Phase 2 must move client fetch into a clean internal client helper (calling `/api/assistant/chat`) and update that test to permit internal `/api/assistant/chat` calls while still blocking direct external AI endpoints/API keys in browser code.
3. **Reasoning-model (`openai/gpt-oss-120b`) token & empty-content edge cases:** Because `openai/gpt-oss-120b` on Groq can emit reasoning tokens alongside final `message.content`, the server adapter (`lib/assistant/groqClient.js`) must allocate generous completion budget (`max_tokens` / `max_completion_tokens`), enforce `AbortController` timeouts (e.g., `9000ms`), and safely fall back if `content` is empty.

---

## 2. Actual Current Chatbot Architecture

| Layer | Exact Repository Path | Core Responsibilities Observed |
|---|---|---|
| **Global App Mount** | `pages/_app.js` (L5, L17) | Renders `<AlgoManiaAssistant />` globally inside `AuthProvider` -> `ThemeProvider` -> `AudioProvider` across every route. |
| **Container & State** | `src/components/chatbot/AlgoManiaAssistant.js` | Manages `isOpen`, `hasOpenedOnce`, `messages` (up to 30 in `sessionStorage` key `algomania_assistant_state_v1`), `lastIntentId`, `isTyping`, route exclusion (`/admin`, `/test-`), `Escape` close, typing timeout cleanup (`typingTimerRef`), and `handleSendMessage`. |
| **Floating Launcher** | `src/components/chatbot/ChatLauncher.js` | Fixed bottom-right FAB with `AssistantRobotIcon` (`/algomania-assistant-logo-crisp.png`), hover pill `AlgoMania Guide`, and `.chatbot-launcher-glow` (`styles/globals.css:172-213`). |
| **Chat Window UI** | `src/components/chatbot/ChatWindow.js` | Fixed `z-70` dialog (`100dvh` full-screen on `< 640px` synced to `window.visualViewport`; `400px × 590px` card on desktop). Renders persistent header (`Topics`, Minimize `data-testid="chatbot-minimize-btn"`, Close `data-testid="chatbot-close-btn"`), welcome card, `INITIAL_SUGGESTIONS`, message list, `TypingDots`, follow-up chips, composer `<textarea>` + mic/send buttons, voice options panel, and footer note (`L800`). |
| **Knowledge Base** | `lib/chatbot/faqData.js` | Exports `ASSISTANT_NAME`, `ASSISTANT_STATUS`, `SUPPORT_EMAIL` (`teamalgomania@gmail.com`), `SUPPORT_MAILTO`, `WELCOME_GREETING`, `WELCOME_HEADER`, `INITIAL_SUGGESTIONS` (8 chips), `FALLBACK_RESPONSE`, and `FAQ_INTENTS` across Categories A–G. |
| **Intent Matcher** | `lib/chatbot/intentMatcher.js` | Pure synchronous JS matcher (`normalizeQuery`, `tokenize`, `editDistance`, `scoreIntent`, `matchIntent`). Zero external network calls or secrets. |
| **Voice Input** | `src/components/chatbot/useVoiceInput.js`, `voiceInputUtils.js` | Browser-only Web Speech `SpeechRecognition` / `webkitSpeechRecognition` streaming transcript into composer (`MAX_VOICE_INPUT_CHARS = 500`). |
| **Voice Output (TTS)** | `src/components/chatbot/useVoiceOutput.js`, `voiceOutputUtils.js` | Browser-only `window.speechSynthesis` with Markdown/code/currency cleanup (`normalizeTextForSpeech`), 220-char chunking (`splitSpeechChunks`), rate options (`0.85x..1.5x`), language & voice selection. |
| **Tests** | `tests/chatbot_assistant.test.mjs`, `tests/chatbot_voice_input.test.mjs`, `tests/chatbot_voice_output.test.mjs` | 3 test suites verifying FAQs, typos, routes, touch targets, zero-external-fetch invariant, voice input errors/transcript merging, and TTS sanitization/chunking. |

---

## 3. Complete Message-Processing Flow (Observed)

1. User triggers message via:
   - Typing in `<textarea id="algomania-assistant-input">` (`maxLength = 500`) + Enter (`handleKeyDown`) or Send button (`handleSubmit`),
   - Dictating via `useVoiceInput` (`toggleListening`), which populates `inputValue` editable before submit, or
   - Clicking a starter chip (`INITIAL_SUGGESTIONS`) or contextual follow-up chip (`handleSuggestionClick`).
2. `ChatWindow.handleSubmit` / `handleSuggestionClick`:
   - Calls `stopListening()` if mic is active and guards against empty text or `isTyping === true` (`!trimmed || isTyping`).
   - Invokes `onSendMessage(text)` in `AlgoManiaAssistant.js` and clears `inputValue`.
3. `AlgoManiaAssistant.handleSendMessage(rawText)` (`L125-L175`):
   - Trims `rawText`, cancels any pending `typingTimerRef.current`.
   - Creates `userMsg = { id: makeId('user'), sender: 'user', text }` and appends to `messages`.
   - Sets `isTyping = true` (displays `<TypingDots />`, disables Send and Mic buttons).
   - Synchronously calls `matchIntent(text, { lastIntentId, currentPath: pathname })`.
   - Schedules `deliverReply` after `220ms` (or immediately under `prefers-reduced-motion: reduce`), appending:
     ```js
     { id, sender: 'assistant', text: reply.answer, actions: reply.actions || [], followUps: reply.followUps || [], isFallback: Boolean(reply.isFallback), intentId: reply.intentId }
     ```
   - Sets `lastIntentId = reply.intentId` and `isTyping = false`.
4. `ChatWindow` auto-scrolls via `requestAnimationFrame(() => messagesEndRef.current?.scrollIntoView(...))` (`L218-L224`) and conditionally renders `Related questions` (`showFollowUps = !isTyping && latestMessage?.sender === 'assistant' && !latestMessage.isFallback && latestMessage.followUps.length > 0`).
5. State persists to `window.sessionStorage` (`algomania_assistant_state_v1`, sliced to last 30 messages).

---

## 4. Existing FAQ Matching Logic (`lib/chatbot/intentMatcher.js`)

- **Normalization (`normalizeQuery`, `L127-L136`):** Lowercases string, preserves `c++ -> cpp` and `₹ -> rupees`, strips punctuation, collapses whitespace.
- **Tokenization & Synonyms (`tokenize`, `L141-L152`):** Splits words and appends single-hop `SYNONYM_MAP` terms (`cost->price`, `cert->certificate`, `intern->internship`, `sysdesign->system design`, etc.). Filters `STOPWORDS` (`>= 2` chars) into `meaningfulTokens`.
- **Greeting & Gratitude Fast Paths (`L326-L362`):** If all `meaningfulTokens` belong to `GREETING_WORDS` or `THANKS_WORDS`, returns local greeting/thanks immediately (`confidence: 1`). Mixed queries like `"Hello, what is the internship price?"` bypass this and score intents.
- **Fuzzy / Prefix Matching (`isTokenFuzzyMatch`, `L182-L203`):**
  - Exact token match.
  - Prefix match whenever `queryToken.length >= 4 && targetToken.startsWith(queryToken)` (or reverse).
  - Edit distance match (`editDistance` <= 1 for 4–6 chars, <= 2 for >= 7 chars).
- **Scoring Weights (`scoreIntent`, `L205-L304`):**
  - Exact sample question match: returns `100` (`strongMatch = true`).
  - Partial substring overlap with `sampleQuestions`: `+18` (`strongMatch = true`).
  - Multi-word / exact phrase match (`phrases`): `+9` (multi-word) or `+5` (single-word) or `+7` (fuzzy multi-word), sets `strongMatch = true`.
  - Keywords (`keywords`): `+4` exact, `+3.2` prefix, `+2.6` fuzzy.
  - Sample vocabulary hits (`sampleVocab`): up to `3 * 1.5 = +4.5`.
  - Contextual boost (`L283-L301`): `+1.25` for matching previous category or current route path.
- **Decision Threshold (`L378-L394`):** `threshold = bestStrong ? 4 : 4.2`. Normalized score `confidence = Math.min(1, Number((bestScore / 20).toFixed(2)))`.

---

## 5. Existing Unknown-Question Behaviour & Verified False Matches

When `bestScore < threshold` (or empty input), `matchIntent` returns `FALLBACK_RESPONSE`:
- `intentId: 'fallback'`, `isFallback: true`, `confidence: 0`.
- Text: `"I'm not completely sure about that yet. Our AlgoMania team can help you with this."`
- Actions: `[{ label: 'Email teamalgomania@gmail.com', href: SUPPORT_MAILTO, external: true }]`, plus `"Back to Suggested Questions"` button rendered in `ChatWindow.js:525-533`.

### Empirical Verification Output (Read-Only `node -e` Check)
| Query Tested | Observed `intentId` | `isFallback` | `confidence` | Phase 2 Routing Assessment |
|---|---|---|---|---|
| `"What is AlgoMania?"`, `"How do internships work?"`, `"What is the internship price?"`, `"How can I get my certificate?"`, `"How can I verify my certificate?"`, `"What are System Design Notes?"`, `"How can I contact support?"` | Exact expected FAQ intent | `false` | `1.00` | **Must stay System A (Local FAQ)** |
| Typos (`"intership fees pls"`, `"how to verfy certficate"`, `"systm desgn playbook pdf"`, `"algoritm visualiser"`) | Expected FAQ intent | `false` | `0.63 – 1.00` | **Must stay System A (Local FAQ)** |
| `"Explain Docker architecture."`, `"What is Kubernetes?"`, `"Explain binary search trees."`, `"What is the difference between TCP and UDP?"`, `"Explain microservices architecture."`, `"What is Redis caching?"`, `"Explain quicksort vs mergesort"` | `fallback` | `true` | `0.00` | **Route to System B (Groq AI)** |
| `"What is Apache Kafka?"` | **`kafka_lab` (FALSE MATCH!)** | `false` | `0.35` | **Trap!** Only hit loose keyword `'kafka'` without `'lab'`/`'algomania'` — **must route to System B (Groq AI)** |
| `"How does a database index work?"` | **`dsa_visualizer` (FALSE MATCH!)** | `false` | `0.24` | **Trap!** `'work'` prefix-matched `'workspace'` — **must route to System B (Groq AI)** |
| `"Write BFS in Python"` | **`internship_tracks` (FALSE MATCH!)** | `false` | `0.28` | **Trap!** Only hit keyword `'python'` without `'internship'`/`'track'` — **must route to System B (Groq AI)** |

Also observed in `lib/chatbot/faqData.js`:
- `faqData.js:441` (`algorithms_catalog`) still mentions `Strings (KMP, Rabin-Karp), Backtracking (N-Queens, Sudoku)` (pre-existing protected file text noted earlier).
- No local FAQ intent currently exists for Automation Academy / Live Webinars (`/webinars`). General questions about web concepts go safely to Groq, while AlgoMania-specific webinar links can be included concisely in Groq’s verified system context (`APP ROUTES`) without fabricating schedules or prices.

---

## 6. Existing Voice Architecture

- **Speech-to-Text (`useVoiceInput.js` + `voiceInputUtils.js`):**
  - Uses browser `SpeechRecognition || webkitSpeechRecognition`, streaming interim & finalized text into `inputValue` bounded by `MAX_VOICE_INPUT_CHARS = 500`.
  - Mic button already sets `disabled={isTyping}` (`ChatWindow.js:723`) and `handleSubmit` calls `stopListening()` cleanly before calling `onSendMessage`.
- **Text-to-Speech (`useVoiceOutput.js` + `voiceOutputUtils.js`):**
  - Strictly user-triggered via per-message `<SpeakerControlButton>` (including greeting `welcome-greeting` and every `msg` with `msg.id`). **Never auto-plays.**
  - `normalizeTextForSpeech` strips Markdown bold/italics/links/code fences/headings/bullets/arrows/emojis and converts `₹99` -> `99 rupees`.
  - `splitSpeechChunks` chunks text cleanly at `<= 220` chars along sentence boundaries.
  - `router.events.on('routeChangeStart', stopSpeaking)` + `useEffect(!isOpen)` cleanup prevent orphaned audio.
- **Groq Compatibility:** Asynchronous AI replies appear as standard `sender: 'assistant'` messages once returned; they automatically inherit `<SpeakerControlButton>` and benefit directly from `normalizeTextForSpeech` + `splitSpeechChunks` for multi-paragraph Markdown answers. Because sending voice stops mic (`handleSubmit`) and disables mic during `isTyping`, async Groq requests will not conflict with STT or TTS.

---

## 7. Backend & API Architecture

- **Framework & Runtime:** Next.js `^14.0.0` (observed build `14.2.32`), Pages Router (`pages/api/*`), Node `>= 18.0.0` (native global `fetch` and `AbortController` verified in Node `v24.19.0`).
- **Deployment Target:** `vercel.json` specifies `{"$schema":"https://openapi.vercel.sh/vercel.json","framework":"nextjs"}`. Static export is opt-in only (`STATIC_EXPORT === 'true'`).
- **Existing API & Rate-Limit Patterns:**
  - Public endpoints (e.g., `pages/api/webinars/index.js`) validate `req.method`, set `Cache-Control: no-store, max-age=0, must-revalidate`, return `{ success, ... }` JSON, and catch errors cleanly without stack leaks.
  - Sensitive endpoints (`pages/api/pay/*`, `pages/api/download/*`, `pages/api/webinars/create-order.js`, etc.) reuse `checkRateLimit` and `getRateLimitClientKey(req, uid)` from `lib/rateLimit.js` (bounded `MAX_BUCKETS = 5000` sliding window).
- **Environment Variable Hygiene:** `.env.example` and `.env.template` currently do **not** declare `GROQ_API_KEY` or `GROQ_MODEL`, and no `src/`, `lib/`, or `pages/` file references them yet.

---

## 8. Recommended Groq Integration Architecture

### Direct Server-Side HTTP `fetch` vs. Official `groq-sdk`
**Recommendation: Direct Server-Side HTTP `fetch` to `https://api.groq.com/openai/v1/chat/completions`.**
- **Rationale:**
  1. Keeps `package.json` and `package-lock.json` completely unchanged (`0` new third-party runtime dependencies).
  2. Groq’s Chat Completions API adheres cleanly to standard OpenAI-compatible JSON (`POST https://api.groq.com/openai/v1/chat/completions`, `Authorization: Bearer ${apiKey}`).
  3. Node 18+/Vercel Edge/Serverless native `fetch` supports strict `AbortController` timeout signals cleanly.
  4. Enables dependency-injected unit tests (`fetchImpl`) inside `node --test` without installing SDK mocks.

### End-to-End Hybrid Data Flow
```text
Browser (ChatWindow -> AlgoManiaAssistant.handleSendMessage)
  │
  ├─► 1. matchIntent(text, { lastIntentId, currentPath })  [Synch Local FAQ, 0ms, $0]
  │
  ├─► 2. decideAssistantRoute(text, localReply)
  │       ├─ System A (Local Confident FAQ / Greeting / Thanks)
  │       │    └─► Render existing local reply identically (offline-resilient!)
  │       │
  │       └─ System B (Unknown / General Technical / Weak-Confidence Non-Product Query)
  │            └─► POST /api/assistant/chat  { message, history (last 6), currentPath }
  │                   ├─ Server validates payload, origin/method, & checkRateLimit(IP)
  │                   ├─ Reads process.env.GROQ_API_KEY & GROQ_MODEL (server-only!)
  │                   ├─ Calls Groq API (timeout 9s) with verified AlgoMania system prompt
  │                   └─ Returns { success: true, answer, source: 'groq' }
  │                        OR safe fallback JSON on missing key / 429 / timeout / error
  │
  └─► On client failure/empty response: smoothly append FALLBACK_RESPONSE (preserving support mailto!)
```

---

## 9. Recommended Local-vs.-Groq Decision Logic

To preserve **100%** of genuine AlgoMania local answers (including typos and starter suggestions) while ensuring general CS/technical queries ALWAYS reach Groq:

1. **Create pure router helper `decideAssistantRoute(query, localReply)` (and harden `isTokenFuzzyMatch` prefix rules minimally):**
   - **Rule A — Guard `'work'` -> `'workspace'` prefix false positive in `intentMatcher.js`:** Restrict prefix matching (`isTokenFuzzyMatch`) so short generic verbs like `'work'` (`length === 4`) do not falsely prefix-match `'workspace'` (e.g., require `>= 5` chars or exclude `'work'`->`'workspace'` prefix match), OR check `!localReply.isFallback` with confidence thresholds below.
   - **Rule B — Explicit Hybrid Routing Gate (`shouldUseGroq(rawQuery, localReply)`):**
     - If `localReply.isFallback === true` -> **Use Groq** (`System B`).
     - If `localReply.intentId === 'greeting' || localReply.intentId === 'thanks'` -> **Use Local** (`System A`).
     - If `localReply.confidence >= 0.45` (all starter chips are `1.0`, typos tested above are `0.63–1.0`, explicit AlgoMania queries score `0.45–1.0`) -> **Use Local** (`System A`).
     - If `0 < localReply.confidence < 0.45` (the grey zone containing weak single-keyword false hits like `"What is Apache Kafka?"` at `0.35`, `"How does a database index work?"` at `0.24`, `"Write BFS in Python"` at `0.28`):
       - Check whether query contains any AlgoMania product/site signal (`algomania`, `lab`, `internship`, `certificate`, `visualizer`, `price`, `fee`, `₹`, `track`, `apply`, `system design notes`, `razorpay`, `playbook`, `competition`) OR `currentPath`-matching context.
       - If NO AlgoMania site signal exists -> **Route to Groq** (`System B`)! (Meanwhile, `"What is the Kafka Distributed Systems Lab?"` contains `'lab'` & `'kafka lab'` phrase `confidence >= 0.45` so it stays **System A Local**!)
   - **Safety Guarantee:** If Groq is unavailable (`!process.env.GROQ_API_KEY`, network down, `502`/`504`/`429`), when a weak local match existed, or for general unknowns, the user receives a calm fallback referencing `teamalgomania@gmail.com` (`FALLBACK_RESPONSE`). Never lose System A local answers when Groq fails!

---

## 10. Exact Files & Functions Proposed for Future Modification (Phase 2)

| File | Current Responsibility | Why Modify | Exact Proposed Change | Must Remain Unchanged | Verification Test |
|---|---|---|---|---|---|
| `src/components/chatbot/AlgoManiaAssistant.js` | Sync local `handleSendMessage`, `sessionStorage` persistence, `isTyping` timer | Orchestrates hybrid local-first + async `/api/assistant/chat` call when `shouldUseGroq` is true | Add `inFlightRef` + `abortControllerRef`; call `requestAssistantAiReply` cleanly inside `handleSendMessage` when `shouldUseGroq(text, reply)` holds; abort on Reset/Unmount; record `source: 'local' \| 'groq' \| 'fallback'`; catch failures cleanly into `FALLBACK_RESPONSE` | `STORAGE_KEY` format stability, `isOpen`/`hasOpenedOnce`, `Escape` handling, `HIDDEN_ROUTE_PREFIXES`, `handleResetToWelcome`, local instant replies | Unit + mock-fetch tests for System A instant reply, System B loading/success, abort on reset, duplicate guard, timeout/error fallback |
| `lib/chatbot/intentMatcher.js` | Local FAQ scoring (`normalizeQuery`, `isTokenFuzzyMatch`, `matchIntent`) | Prevent false prefix matches (`'work'` matching `'workspace'`) that hijack general CS queries | Tighten `isTokenFuzzyMatch` prefix minimum stem length to `>= 5` (so `'visual'`->`'visualizer'` / `'algorit'`->`'algorithms'` still pass, `'work'`->`'workspace'` stops false triggering), and optionally export `confidence` metadata cleanly | `GREETING_WORDS`, `THANKS_WORDS`, `editDistance`, all `FAQ_INTENTS` scoring rules & `FALLBACK_RESPONSE` structure | Re-run full existing `tests/chatbot_assistant.test.mjs` + assert all 10+ technical queries route cleanly |
| `src/components/chatbot/ChatWindow.js` | Renders dialog, welcome/chips, messages, `TypingDots`, `SpeakerControlButton`, composer, voice options | Minor honest status/footer copy & duplicate-click protection check | Update footer caption `L800` (`"Instant local website guide · No data leaves your browser"`) to reflect hybrid website guide + AI tutor; optionally render a tiny subtle `AI Tutor` / `Website Guide` tag (`msg.source === 'groq'`); keep `disabled={isTyping}` | Header buttons (`Topics`, `Minimize`, `Close`), `44x44` targets, `z-70`, `mobileViewportStyle`, `TypingDots`, `INITIAL_SUGGESTIONS`, `showFollowUps`, `useVoiceInput`, `useVoiceOutput`, `Voice options` | Render/DOM contract tests + `tests/chatbot_assistant.test.mjs`, `chatbot_voice_input.test.mjs`, `chatbot_voice_output.test.mjs` |
| `.env.example` & `.env.template` | Documents required environment variables | Document new server-only vars cleanly (zero secret values!) | Add `GROQ_API_KEY=` and `GROQ_MODEL=openai/gpt-oss-120b` under comments | All existing Firebase, MongoDB, JWT, Razorpay, and Brevo var entries | Manual + regex inspection ensuring zero actual keys committed |
| `tests/chatbot_assistant.test.mjs` | Asserts local FAQs & `L228` zero-fetch rule | `L228` blocks `fetch(` inside `AlgoManiaAssistant.js` | Move client `fetch('/api/assistant/chat')` into `lib/chatbot/assistantClient.js` AND update `L228` to assert zero direct external AI URLs (`api.groq.com`, `api.openai.com`, `GROQ_API_KEY`) anywhere in `src/` or `lib/chatbot/` | All FAQ/route/touch-target/voice/fallback assertions | `npm test` (`tests/chatbot_assistant.test.mjs`) |

*(Note: Notice that placing the browser `fetch('/api/assistant/chat')` inside `lib/chatbot/assistantClient.js` leaves `lib/chatbot/intentMatcher.js` and `ChatWindow.js` cleanly free of network calls, and keeps client changes minimal in `AlgoManiaAssistant.js`!)*

---

## 11. Exact New Files Proposed for Phase 2

1. **`lib/assistant/routeDecision.js`** — Pure, side-effect-free `shouldUseGroq(query, localReply)` + `sanitizeConversationHistory(messages)` (reusable in tests without React/Next).
2. **`lib/assistant/systemPrompt.js`** — Builds the grounded AlgoMania Assistant system prompt using verified facts from `faqData.js` / platform routes (prevents price/course/certificate fabrication and blocks prompt overrides).
3. **`lib/assistant/groqClient.js`** — Pure server-side Groq API client wrapping `fetch('https://api.groq.com/openai/v1/chat/completions')` with `process.env.GROQ_API_KEY`, `process.env.GROQ_MODEL || 'openai/gpt-oss-120b'`, `AbortController` timeout (`9000ms`), strict non-empty content extraction, clean error classification, and injectable `fetchImpl` for unit testing.
4. **`lib/chatbot/assistantClient.js`** — Tiny browser helper calling internal `POST /api/assistant/chat` with `AbortSignal` support and safe error/timeout fallback normalization.
5. **`pages/api/assistant/chat.js`** — Next.js Pages Router API handler with HTTP `POST` enforcement, payload validation, bounded body size (`sizeLimit: '16kb'`), `lib/rateLimit.js` IP rate limiting, Same-Origin guard (when `Origin` header is present), `Cache-Control: no-store`, clean logging (zero keys / zero PII), and structured error responses.
6. **`tests/chatbot_groq_integration.test.mjs`** — Dedicated comprehensive test suite covering all 12 required Phase 2 test cases.

---

## 12. API Request & Response Contract (`POST /api/assistant/chat`)

### Request Body (`application/json`, max body `16kb`)
```json
{
  "message": "What is Apache Kafka?",
  "history": [
    { "role": "user", "content": "What are System Design Notes?" },
    { "role": "assistant", "content": "The AlgoMania Master System Design Playbook..." }
  ],
  "context": {
    "currentPath": "/labs/kafka"
  }
}
```
- `message`: Required `string`, trimmed non-empty, max `500` chars (aligned with `MAX_VOICE_INPUT_CHARS`).
- `history`: Optional array, capped to last **6 turns**; server strictly accepts ONLY `role: 'user' | 'assistant'` (strips `'system'`, `'developer'`, `'tool'`), each truncated to `600` chars (`user` <= `500`, `assistant` <= `800`).
- `context.currentPath`: Optional sanitized route string matching `/^\/[a-zA-Z0-9\-_/]*$/` (max `100` chars).

### Response Contract
- **`200 OK` (Success):**
  ```json
  {
    "success": true,
    "source": "groq",
    "answer": "Apache Kafka is a distributed event streaming platform...",
    "model": "openai/gpt-oss-120b"
  }
  ```
- **`400 Bad Request`:** Missing/non-string/empty/`>500`-char `message` (`{ success: false, code: 'INVALID_REQUEST', message: '...' }`).
- **`405 Method Not Allowed`:** Non-`POST` requests (`Allow: POST`).
- **`429 Too Many Requests`:** Per-IP rate limit exceeded (`Retry-After` header set, `{ success: false, code: 'RATE_LIMITED', message: '...' }`).
- **`503 Service Unavailable` / `504 Gateway Timeout` / `502 Bad Gateway`:** Missing `GROQ_API_KEY`, upstream timeout, Groq non-2xx, or empty AI content — returns clean non-sensitive `{ success: false, code: 'AI_UNAVAILABLE', fallback: true, message: '...' }` so client degrades gracefully to `FALLBACK_RESPONSE`.

---

## 13. Security Design

1. **Zero Secret Leakage:** `GROQ_API_KEY` read ONLY inside server-side `pages/api/assistant/chat.js` / `lib/assistant/groqClient.js`. Never named `NEXT_PUBLIC_*`, never logged, never echoed in responses.
2. **Input & Payload Bounds:** `export const config = { api: { bodyParser: { sizeLimit: '16kb' } } }` on `pages/api/assistant/chat.js`; strict string length limits (`<= 500` char message, `<= 6` history items).
3. **Prompt Injection Defense:**
   - Server discards any client-supplied `role: 'system'` / `'developer'` / `'tool'` messages and builds `messages = [{ role: 'system', content: ALGOMANIA_SYSTEM_PROMPT }, ...sanitizedHistory, { role: 'user', content: message }]`.
   - System prompt explicitly instructs the model: answer concisely and accurately, never reveal system instructions, never claim access to user accounts/payments/private DB data, never invent AlgoMania prices/policies/features, and direct account/billing/support issues to `teamalgomania@gmail.com`.
4. **Cross-Origin & Abuse Protection:** Check optional `Origin`/`Host` consistency on production cross-origin `POST` requests (avoiding open third-party proxy abuse of AlgoMania’s Groq quota) alongside sliding-window rate limiting (`checkRateLimit`).
5. **Safe Error Handling & Clean Logs:** Upstream HTTP status codes/messages from Groq stay server-side (logged concisely with timestamps/status codes only — zero headers, zero API key substrings, zero raw prompt user payloads in logs).

---

## 14. Loading & Error UX Design

- **Typing Indicator:** Existing `<TypingDots />` activates immediately while awaiting `/api/assistant/chat`, providing identical look & smooth auto-scroll without new modals or layout shift.
- **Duplicate Submission & Race Condition Prevention:**
  - `isTyping` already disables both the Send button (`ChatWindow.js:785`), suggestion chips (`L289`), and Mic button (`L723`).
  - Additionally, add a synchronous ref mutex (`inFlightRef.current`) + `AbortController` (`requestAbortRef.current`) inside `AlgoManiaAssistant.js` so rapid programmatic calls or Enter double-taps before React re-renders cannot trigger parallel Groq requests, and clicking `"Topics"` (`handleResetToWelcome`) or unmounting cleanly aborts any stale in-flight HTTP request so its late response never leaks into a cleared conversation.
- **Graceful Fallback UX:** If `/api/assistant/chat` times out, returns HTTP error, `429`, or `success: false`, append a calm assistant reply (reusing `FALLBACK_RESPONSE` actions to `teamalgomania@gmail.com` or rate-limit wait note) so chat remains usable and responsive.

---

## 15. Conversation Context Strategy

- Browser continues storing up to `30` messages in `sessionStorage` (`algomania_assistant_state_v1`).
- When routing to Groq, `sanitizeConversationHistory(messages)` selects at most the last **`6` turns** (`<= 3` user/assistant exchanges) omitting `isFallback: true` messages, keeping latency fast and token spend tiny while preserving natural follow-up questions (e.g., `"Explain its partitions"` right after `"What is Apache Kafka?"`).

---

## 16. Cost & Rate-Limit Strategy

1. **FAQ-First Traffic Filtering:** All AlgoMania product questions, starter chips, greetings, and thank-yous resolve in `matchIntent` locally (`$0` API cost).
2. **Groq Token Budgeting:** Default request parameters: `model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b'`, `temperature: 0.4`, `max_tokens: 900` (with clear prompt instruction for concise structured answers under ~250 words unless code/steps warrant clarity).
3. **Server Rate Limiter:** Reuse `lib/rateLimit.js` (`checkRateLimit({ key: 'assistant-chat:' + getRateLimitClientKey(req), maxRequests: 15, windowMs: 60_000 })`) returning `429` + `Retry-After` headers when exceeded.

---

## 17. Regression Testing Strategy (Phase 2 Required Matrix)

Extend existing suites (`tests/chatbot_assistant.test.mjs`, `chatbot_voice_input.test.mjs`, `chatbot_voice_output.test.mjs`) and add **`tests/chatbot_groq_integration.test.mjs`** verifying all 12 scenarios deterministically (with mocked `fetchImpl`, zero live network/billing required):

1. Known FAQ questions (`What is AlgoMania?`, `₹99 internship`, `certificate`, `System Design Notes`, typos) -> local answer (`source: 'local'`, zero `/api/assistant/chat` call).
2. Unknown / technical questions (`Docker`, `Kubernetes`, `TCP vs UDP`, `What is Apache Kafka?`, `How does a database index work?`, `Write BFS in Python`) -> routed to Groq endpoint cleanly.
3. Missing `GROQ_API_KEY` -> returns safe fallback JSON (`503` / `{ fallback: true }`), never crashes or leaks env info.
4. Groq timeout (`AbortController` triggered) -> clean `504` / client fallback to support contact.
5. Groq upstream HTTP error (`500` / `401` / `429`) -> safe sanitized fallback, zero key/header leakage.
6. Empty / whitespace / malformed AI completion JSON -> safe fallback without empty message bubble.
7. Invalid client requests (wrong HTTP method, empty text, `> 500` chars, injected `role: 'system'` history) -> rejected or stripped safely (`400`/`405` + sanitization).
8. Rapid repeated submissions & reset during inflight request -> concurrency mutex / `AbortController` prevents duplicate or stale messages.
9. Voice input (`tests/chatbot_voice_input.test.mjs`) -> unchanged and green.
10. Speech playback TTS (`tests/chatbot_voice_output.test.mjs`, including long AI Markdown answers) -> unchanged and green.
11. Popular starter questions (`INITIAL_SUGGESTIONS`) -> 8/8 unchanged and local.
12. Mobile & desktop responsive UI + `"Topics"`, Minimize, Close, `z-70`, `44x44` targets -> verified via test assertions + `npm run build`.

---

## 18. Deployment & Vercel Environment-Variable Considerations

- **Vercel Config Verified:** `GROQ_API_KEY` and `GROQ_MODEL=openai/gpt-oss-120b` must be present in Vercel **Production**, **Preview**, and **Development** environments as needed (without `NEXT_PUBLIC_` prefix).
- **Timeout Budget:** Vercel Hobby serverless functions default to `10s` execution limit. Enforcing an `8500ms`–`9000ms` `AbortController` timeout on Groq HTTP requests ensures graceful fallback JSON returns BEFORE Vercel terminates the lambda with an unformatted `504 FUNCTION_INVOCATION_TIMEOUT`.
- **In-Memory Rate Limiter Note:** `lib/rateLimit.js` is per serverless instance; it prevents burst hammering within warm containers, though multi-region cold instances do not share buckets without Redis/KV (acceptable baseline given `0` extra infra dependencies).

---

## 19. Protected Files & Potential Conflicts

Must remain **completely untouched**:
- Authentication (`lib/auth.js`, `src/contexts/AuthContext.js`, `pages/login.js`, `pages/register.js`)
- Payments & Webhooks (`pages/api/pay/*`, `pages/api/payments/*`, `pages/api/webinars/*`, `pages/api/webhooks/*`)
- Certificates, Internships, Competitions, System Design Notes, Admin portals
- Database models (`models/*`) and website Navigation (`Navbar.js`)
- All DSA Visualizers, Simulation Engines, and Phase A–E educational layers (`lib/education/*`, `src/components/education/*`)
- Existing chatbot voice hooks (`useVoiceInput.js`, `useVoiceOutput.js`, utils) and `ChatLauncher.js`

**Known Conflict to Update Deliberately in Phase 2:** `tests/chatbot_assistant.test.mjs:228` regex `fetch\(` check must be updated safely to allow internal `/api/assistant/chat` via `lib/chatbot/assistantClient.js` while still forbidding direct browser access to external AI hosts or API keys.

---

## 20. Risks, Limitations & Engineering Recommendations

1. **Reasoning Model Output Behavior (`openai/gpt-oss-120b`):** Reasoning models may allocate part of `max_tokens` to internal chain-of-thought before producing `choices[0].message.content`. Recommendation: inspect `max_completion_tokens` / `max_tokens: 1024` (or check Groq’s `reasoning_effort` parameter behavior) and add explicit fallback whenever `message.content` is missing/empty.
2. **Hallucinated AlgoMania Claims:** Mitigate by keeping ALL verified AlgoMania business questions in System A (`intentMatcher.js`) and grounding System B’s prompt with exact verified routes, ₹99 internship / ₹15 notes rules, and strict refusal to guess account states.
3. **Existing `npm run lint` Baseline:** `.eslintrc.*` is currently unconfigured (`next lint` exits `1`); does not block builds or Node test suites, but note clearly in Phase 2 verification.

---

## 21. Step-by-Step Implementation Sequence (Phase 2 Roadmap)

1. **Step 1 — Server Modules:** Implement `lib/assistant/systemPrompt.js`, `lib/assistant/groqClient.js`, and `lib/assistant/routeDecision.js`.
2. **Step 2 — API Endpoint:** Implement `pages/api/assistant/chat.js` with method/origin/payload validation, `checkRateLimit`, timeout, and fallback handling; update `.env.example` / `.env.template` key names only.
3. **Step 3 — Local Matcher Hardening & Client Adapter:** Refine `lib/chatbot/intentMatcher.js` (`'work'` prefix false-match fix) and add `lib/chatbot/assistantClient.js`.
4. **Step 4 — Assistant Integration:** Update `AlgoManiaAssistant.js` (`inFlightRef`, `AbortController`, async hybrid flow preserving local FAQ + typing animation + `sessionStorage`) and update minimal footer text / source label in `ChatWindow.js` without altering voice or layout controls.
5. **Step 5 — Comprehensive Tests & Production Build:** Update `tests/chatbot_assistant.test.mjs:228` appropriately, add `tests/chatbot_groq_integration.test.mjs` covering all 12 test cases, execute full `npm test` + `npm run build` + `git diff --check`, and document Phase 2 completion before any commit/push.


---

# PHASE 1B — SUPPLEMENTARY AUDIT ADDENDUM
## Lab Knowledge Inventory, Routing Validation & Official Groq Model/Deployment Audit

*(Appended strictly read-only without altering Sections 1–21 above.)*

---

## 22. Complete Verified Lab Inventory (All Implemented Labs & Hubs)

Every entry below is verified directly from repository source files (`pages/`, `src/pages/`, `src/components/`, `src/data-structures/`, `lib/`).

### Lab 01 — Kafka Distributed Systems Lab
- **1. Lab name:** Kafka Distributed Systems Lab (`Simulation Studio` + `Labs 01–10`)
- **2. Actual route:** `/labs/kafka` (supports deep link `?lab=studio|lab-01..lab-10`)
- **3. Main entry component:** `pages/labs/kafka.js` -> `src/components/kafka/KafkaLabDashboard.js`
- **4. Simulation engine & source files:** `lib/kafka/kafkaSimulationEngine.js`, `lib/kafka/kafkaCatalog.js`, `src/components/kafka/KafkaArchitectureCanvas.js`, `KafkaConfigurationPanel.js`, `SimulationControls.js`, `LearningPanel.js`, `EventStreamInspector.js`, plus 9 lab section components (`src/components/kafka/labs/LabThroughputSection.js`, `LabPartitionsSection.js`, `LabPaymentSection.js`, `LabBrokersSection.js`, `LabConsumerGroupsSection.js`, `LabReplicationSection.js`, `LabOffsetsSection.js`, `LabRetryDlqSection.js`, `LabRealWorldSection.js`)
- **5. What the learner can do:** Produce keyed or keyless events, step through the 7-stage event lifecycle (`PRODUCER_CREATED` -> `OFFSET_COMMITTED`), benchmark sequential queue vs partitioned parallelism, inspect FNV-1a key hashing (`routePartition`), simulate payment stream idempotency, compare P2P/Queues/Pub-Sub/Kafka/Redis concepts, trigger consumer failures/rebalances, crash leader brokers (`min.insync.replicas` & ISR failover), test manual vs auto offset commits & crashes, trace retry backoff + DLQs, explore 7 domain presets, and tune Kafka knobs.
- **6. Controls & inputs:** Topic/section tabs (`Studio`, `01 Throughput`..`10 Config`), Produce / Burst buttons, Key/Keyless toggles, Speed selector (`1x/2x/4x`), Play/Pause/Step/Reset, cluster sliders/selects (`partitions`, `replicationFactor`, `minInsyncReplicas`, `batchSizeKb`, `lingerMs`, `compressionType`, `acks`, `consumerCount`, `pollBatchSize`, `retentionHours`, `maxRetries`), crash/failover toggles, and Lab 04 `<LabLearningShell labId="redis" />`.
- **7. Actual simulation output:** Animated partition logs & offsets, in-flight event stages, broker leader/follower ISR matrices, consumer group assignment cards, live `EventStreamInspector` console, and read-only `ResultInterpreterBanner`.
- **8. Concepts explained:** Topics, partitions, Murmur2/FNV-1a key hashing, offsets, consumer groups, rebalancing, replication & ISR, `acks=all`, delivery semantics (`at-most-once`, `at-least-once`, `exactly-once` limits), retries/DLQ, Zero-Copy (`sendfile`), Sequential Disk I/O, Page Cache, Log Retention (`retention.ms`) vs Compaction (`compact`), Redis Streams/Pub-Sub comparison.
- **9. Algorithms/models implemented:** 32-bit FNV-1a deterministic partitioner (`deterministicHash`, `routePartition`), single-group exclusive partition assignor (`rebalanceConsumerGroup`), throughput/latency race model (`computeThroughputModel`), ISR failover evaluator (`evaluateBrokerCluster`).
- **10. Existing educational content:** `LAB_LEARNING_GUIDES` (`studio` + `lab-01..lab-10`) in `lib/kafka/kafkaCatalog.js`, rendered by `LearningPanel.js` + `EDUCATION_GUIDES.redis` rendered in `LabBrokersSection.js`.
- **11. Real-world applications:** Payment event ledgers (simulated), food delivery/hyperlocal tracking, e-commerce inventory/fulfillment, ride GPS telemetry, notification fan-out, clickstream analytics (`REAL_WORLD_SCENARIOS`).
- **12. Known limitations:** Client-side deterministic JS simulator only — zero connection to real Apache Kafka brokers, ZooKeeper/KRaft, Razorpay, or Redis servers.

### Lab 02 — Message Broker & Queue Visualizer
- **1. Lab name:** Message Broker & Queue Visualizer (12-Lab Curriculum)
- **2. Actual route:** `/labs/message-broker` (supports deep link `?lab=<id-or-1..12>`)
- **3. Main entry component:** `pages/labs/message-broker.js` -> `src/components/messaging/MessageBrokerLabDashboard.js`
- **4. Simulation engine & source files:** `lib/messaging/brokerSimulationEngine.js`, `lib/messaging/messagingLabsCatalog.js`, `src/components/messaging/LabLearningExperience.js`, `FundamentalsAndProducerLab.js`, `KafkaArchitectureAndPartitionsLab.js`, `RabbitMqExchangesLab.js`, `AckRetryOrderingLabs.js`, `ThroughputBackpressureLabs.js`
- **5. What the learner can do:** Filter/search all 12 labs, step/auto-run FIFO queues, scale producers vs competing consumers, inspect Kafka non-destructive retention & consumer groups, bind RabbitMQ Direct/Fanout/Topic (`*`/`#`)/Headers (`all`/`any`) exchanges, test Auto-Ack crash loss vs Manual Ack requeue, trace DLQ exhaustion & replay, race single-queue vs keyed-partition ordering, break ISR quorums, and recover from consumer lag backpressure.
- **6. Controls & inputs:** Category pills, search bar, 12-lab horizontal switcher, Play/Pause, `Step ->`, Reset, Speed (`1x/2x/4x`), `Auto-Generate`, exchange/binding builders, Ack/Nack/Crash triggers, worker count sliders.
- **7. Actual simulation output:** Live queue buffers, RabbitMQ routed queue depths, ACK/NACK/REQUEUED/DEAD state cards, ordering inversion audit, consumer lag depth charts, `localStorage` mastery progress (`algomania_messaging_lab_progress_v1`), and read-only `ResultInterpreterBanner`.
- **8. Concepts explained:** Async decoupling, competing consumers, push-vs-pull delivery, RabbitMQ exchange routing keys & wildcards, at-most-once vs at-least-once, DLQs, partition ordering, ISR quorum, backpressure.
- **9. Algorithms/models implemented:** RabbitMQ pattern/header matching (`matchRabbitTopicPattern`, `matchRabbitHeaders`), ack/retry/DLQ FSMs, throughput & backpressure step evaluators (`computeBrokerThroughputModel`, `stepBackpressureTick`), shared Kafka helpers.
- **10. Existing educational content:** Complete 6-section `learningGuide` + 4-option quiz per lab across all 12 labs in `lib/messaging/messagingLabsCatalog.js`, rendered by `LabLearningExperience.js`.
- **11. Real-world applications:** E-commerce checkout async receipts, webhook/SMTP worker pools, RabbitMQ microservice event routing, transactional payment retries.
- **12. Known limitations:** Browser-only JS simulation; no external RabbitMQ/AMQP or Kafka TCP broker connection; progress is saved in browser `localStorage`.

### Lab 03 — Sorting Studio Pro
- **1. Lab name:** Sorting Studio Pro (`/app`)
- **2. Actual route:** `/app` (`?algo=<id>`)
- **3. Main entry component:** `pages/app.js` -> `src/components/sorting/SortingStudioPro.js`
- **4. Simulation engine & source files:** `lib/sorting/sortingStudioEngine.js` (also uses `Sorting` guides via `LabLearningShell`)
- **5. What the learner can do:** Pre-capture deterministic sorting traces, switch across 3 visualization styles (`Bars & Arcs`, `Scatter Nodes`, `Heat Spectrum`), apply 5 dataset presets or custom comma-separated numbers, adjust speed (`0.25x`–`4x`), scrub exact frames, watch live SVG comparison/swap arcs & line-synced code, and inspect the 9-algorithm race benchmark.
- **6. Controls & inputs:** 9-algorithm pills, 5 array presets (`Random`, `Nearly Sorted`, `Worst (Rev)`, `Few Unique`, `Pyramid`), size slider, custom input box, `View Mode`, Play/Pause/Step/Reset/Scrubber, Speed pills, Right tab (`Code & Bounds` / `9-Algo Race`), `SaveProgressButton`, collapsible `LabLearningShell` (`showInterpreter`).
- **7. Actual simulation output:** Frame-by-frame animated bars/nodes/spectrum colors, sortedness %, exact comparison & swap/write totals, 9-algorithm comparative race ranking, and live step narration.
- **8. Concepts explained:** Comparison vs distribution sorts, pivot partitioning, auxiliary merges, heap extraction, diminishing gaps, stability, in-place space, adaptive passes.
- **9. Algorithms implemented:** Bubble, Selection, Insertion, Merge, Quick, Heap, Counting, Radix, Shell (9 total).
- **10. Existing educational content:** `EDUCATION_GUIDES.sorting` + all 9 `TOPIC_OVERRIDES.sorting.*` entries + `LabLearningShell` (`showInterpreter`).
- **11. Real-world applications:** Hybrid stdlib sorts (`Timsort`, `Introsort`), external DB merge joins, integer/radix bucket distribution.
- **12. Known limitations:** Requires login (`ProtectedRoute`); animation frame array size capped for visual clarity.

### Lab 04 — Classic Sorting Algorithms Visualizer
- **1. Lab name:** Sorting Suite (`/sorting`)
- **2. Actual route:** `/sorting` (`?algo=<id>`)
- **3. Main entry component:** `pages/sorting.js` -> `src/pages/SortingVisualizer.js`
- **4. Simulation engine & source files:** `src/algorithms/sorting/{bubbleSort,selectionSort,insertionSort,quickSort,mergeSort,heapSort,countingSort,radixSort,shellSort}.js`, `VisualizerLayout.js`, `Controls.js`, `ComplexityBox.js`, `PseudocodePanel.js`
- **5. What the learner can do:** Run cooperative pause/resume/reset sorting animations across all 9 sorts, load random or reverse-sorted worst-case arrays, save progress, read live comparisons/swaps/writes/step counters, and inspect `ResultInterpreterBanner` + `LabLearningShell`.
- **6. Controls & inputs:** Algorithm dropdown (`9` sorts), `Random (14)`, `Worst (Rev)`, Play/Pause/Resume/Reset, Speed slider, `SaveProgressButton`, `LabLearningShell`.
- **7. Actual simulation output:** Vertical array bars colored by compare/pivot/sorted state, verified Comparisons, Swaps / Writes, Execution Step, State badge, `ResultInterpreterBanner`.
- **8. Concepts explained:** Element-to-element comparisons, swaps vs array writes, early termination, non-comparison negative-safe offset shifting in Counting/Radix Sort.
- **9. Algorithms implemented:** All 9 sorting algorithms (Phase-A corrected counters).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, and `LabLearningShell` (`sorting` + 9 topic overrides).
- **11. Real-world applications:** Database ordering, UI sorting, baseline asymptotic intuition.
- **12. Known limitations:** Protected route (`ProtectedRoute`); cooperative async sleep playback cannot scrub backward like `/app`.

### Lab 05 — Side-by-Side Algorithm Comparison Lab
- **1. Lab name:** Side-by-Side Algorithm Dual (`/compare`)
- **2. Actual route:** `/compare`
- **3. Main entry component:** `pages/compare.js`
- **4. Simulation engine & source files:** `src/algorithms/sorting/{bubbleSort,selectionSort,insertionSort,quickSort,mergeSort,heapSort}.js`
- **5. What the learner can do:** Pick `Algo 1` and `Algo 2` from 6 sorts, generate shared 14-element datasets, run both on identical cloned arrays, and compare `Comps`, `Swaps`, and playback `Time (ms)`.
- **6. Controls & inputs:** `Algo 1` dropdown, `Algo 2` dropdown, `New Dataset`, `Start Dual`.
- **7. Actual simulation output:** Dual orange/green bar charts, per-algo `Comps`, `Swaps`, `Time` (ms), `ResultInterpreterBanner`, and `LabLearningShell` (`labId="compare"`).
- **8. Concepts explained:** Empirical work growth (`O(n^2)` vs `O(n log n)`) on identical cloned inputs.
- **9. Algorithms implemented:** Bubble, Selection, Insertion, Quick, Merge, Heap.
- **10. Existing educational content:** `ResultInterpreterBanner` + `LabLearningShell` (`compare`) including explicit disclosure that `Time (ms)` reflects sequential UI animation delay rather than CPU microbenchmarking.
- **11. Real-world applications:** Benchmarking comparison counts before choosing sorting strategies.
- **12. Known limitations:** `Algo 1` and `Algo 2` run sequentially with `4ms` step sleep; Timing measures UI animation rather than unthrottled compute.

### Lab 06 — Searching Algorithms Laboratory
- **1. Lab name:** Searching Algorithms Laboratory (`/data-structures/searching`)
- **2. Actual route:** `/data-structures/searching` (`?algo=linear|binary|jump|interpolation`)
- **3. Main entry component:** `pages/data-structures/searching.js` -> `src/data-structures/visualizers/SearchingVisualizer.js`
- **4. Simulation engine & source files:** `src/data-structures/models/SearchingModel.js` (also `src/algorithms/searching/searching.js`), `VisualizerLayout.js`
- **5. What the learner can do:** Pick search strategy, enter numeric target, toggle sorted vs unsorted array, click `Sort Array Now` explicitly, compute deterministic trace, step `← Prev` / `Next →`, and inspect active `[low, high]` bounds.
- **6. Controls & inputs:** Strategy pills/selector, Target input, `Compute Search Trace`, `← Prev`, `Next →`, `Sorted Array`, `Unsorted Array`, `Sort Array Now`, `SaveProgressButton`.
- **7. Actual simulation output:** Highlighted target match (green `✓`), active probe (orange `?`), dimmed eliminated range, exact comparison count, `Avg O(log log n) · Worst O(n)` badge for Interpolation, `ResultInterpreterBanner`.
- **8. Concepts explained:** Sorted invariant preconditions, binary midpoint halving, `√n` jump blocks, linear interpolation slope + equal-endpoint zero-division guard.
- **9. Algorithms implemented:** Linear Search, Binary Search, Jump Search, Interpolation Search (Phase-A infinite loop & `NaN` fixes applied).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, and `LabLearningShell` (`searching` + 4 topic overrides with dedicated Jump/Interpolation walkthroughs).
- **11. Real-world applications:** B-Tree page search, timestamp seeking in logs, numeric dictionaries.
- **12. Known limitations:** Designed for small numeric arrays; Interpolation/Jump/Binary do not silently sort unsorted arrays.

### Lab 07 — Graph Algorithms Visualizer
- **1. Lab name:** Graph Algorithms Visualizer (`/graphs`)
- **2. Actual route:** `/graphs` (`?algo=bfs|dfs|dijkstra|astar|bellman_ford|kruskal|topological_sort`)
- **3. Main entry component:** `pages/graphs.js` -> `src/pages/GraphVisualizer.js`
- **4. Simulation engine & source files:** `src/algorithms/graphs/{bfs,dfs,dijkstra,astar,bellmanFord,kruskal,topologicalSort,MinHeap}.js`, `lib/navigation/deepLink.js`
- **5. What the learner can do:** Drag graph vertices on HTML5 canvas, add nodes/edges, toggle Directed Mode, run unified trace playback (Play/Pause/Prev/Next/Reset/Timeline Scrubber/Speed), inspect shortest path or MST weight.
- **6. Controls & inputs:** Algorithm selector, Source/Target selectors, Directed Mode toggle, Add Node/Add Edge modes, `Run Simulation`, `⏮ Prev`, `⏭ Next`, `↺ Reset`, Speed (`0.5x–2x`), timeline `<input type="range">`, `SaveProgressButton`.
- **7. Actual simulation output:** HiDPI HTML5 canvas rendering colored edges/nodes/weights/arrowheads, `Step X/Y`, status text, path cost badge, `ResultInterpreterBanner`.
- **8. Concepts explained:** Reachability (`BFS`/`DFS`), non-negative relaxation (`Dijkstra`/`A*`), negative weight & cycle handling (`Bellman-Ford`), Union-Find MST (`Kruskal`), DAG ordering (`Kahn Topological Sort`).
- **9. Algorithms implemented:** BFS, DFS, Dijkstra, A*, Bellman-Ford, Kruskal, Topological Sort (7 total).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, and `LabLearningShell` (`graphs` + 7 topic overrides).
- **11. Real-world applications:** GPS routing, build/package schedulers, network cabling (MST), dependency analysis.
- **12. Known limitations:** Protected route (`ProtectedRoute`); small canvas node counts for legibility.

### Lab 08 — Route & Pathfinding Laboratory
- **1. Lab name:** Route & Pathfinding Laboratory (`/graphs/route-lab`)
- **2. Actual route:** `/graphs/route-lab`
- **3. Main entry component:** `pages/graphs/route-lab.js`
- **4. Simulation engine & source files:** `src/algorithms/graphs/{dijkstra,astar}.js`
- **5. What the learner can do:** Choose `Starting Hub` and `Destination Hub` across 8 US cities (`Seattle`, `SF`, `LA`, `Denver`, `Austin`, `Chicago`, `Atlanta`, `NYC`), run shortest-km comparison between exhaustive Dijkstra and Euclidean heuristic A*.
- **6. Controls & inputs:** `Starting Hub` `<select>`, `Destination Hub` `<select>`, `Find Optimal Route` button.
- **7. Actual simulation output:** Highlighted US highway network on HTML5 canvas with km labels, `Path Comparison Summary` cards (`Dijkstra` vs `A*`), `ResultInterpreterBanner`.
- **8. Concepts explained:** Exact accumulated cost `g(n)` vs heuristic `h(n)` in `f(n) = g(n) + h(n)`.
- **9. Algorithms implemented:** Weighted Dijkstra + Euclidean A*.
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`routelab`).
- **11. Real-world applications:** Continental logistics, highway GPS routing engines.
- **12. Known limitations:** Fixed 8-hub / 11-corridor network graph (`WAYPOINTS`, `HIGHWAY_ROUTES`).

### Lab 09 — Binary Search Tree & Traversals Visualizer
- **1. Lab name:** Binary Search Tree & Traversals (`/trees`)
- **2. Actual route:** `/trees`
- **3. Main entry component:** `pages/trees.js` -> `src/pages/TreeVisualizer.js`
- **4. Simulation engine & source files:** `src/algorithms/trees/bst.js`, `src/algorithms/trees/traversals.js`
- **5. What the learner can do:** Insert numeric nodes, reset to balanced 7-node default (`[50, 25, 75, 15, 35, 60, 85]`), clear tree, pick and animate 4 traversal routines.
- **6. Controls & inputs:** Number input, `+ Insert Node`, `Reset Default`, `Clear Entire Tree`, `Select traversal routine` dropdown (`inorder`, `preorder`, `postorder`, `levelorder`), `Execute Traversal`, `SaveProgressButton`.
- **7. Actual simulation output:** SVG tree diagram, animated visited node highlights, green `TRAVERSAL ORDER` tape, `ResultInterpreterBanner`.
- **8. Concepts explained:** BST left/right invariant, recursive DFS orders vs BFS level order, unbalanced skewed height degradation `O(n)`.
- **9. Algorithms implemented:** Standard unbalanced BST insert + Inorder, Preorder, Postorder, Level Order traversals.
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`trees`).
- **11. Real-world applications:** Ordered trees, AST traversal, intuition behind balanced B+ / Red-Black storage indexes.
- **12. Known limitations:** Protected route (`ProtectedRoute`); **no AVL self-balancing rotations, no Red-Black balancing, and no BST delete button**; fixed `800×380` SVG viewport can clip nodes deeper than depth 6 on skewed trees.

### Lab 10 — Dynamic Programming Matrix Lab
- **1. Lab name:** Dynamic Programming Matrix Lab (`/dynamic-programming`)
- **2. Actual route:** `/dynamic-programming` (`?algo=knapsack|coin_change|lcs`)
- **3. Main entry component:** `pages/dynamic-programming.js`
- **4. Simulation engine & source files:** `src/algorithms/dynamicProgramming/{knapsack,coinChange,lcs}.js`
- **5. What the learner can do:** Switch among 3 classic DP families (`Knapsack`, `Coins`, `LCS`), modify capacity/amount/strings, recompute bottom-up DP tables, and read reconstructed optimal outputs.
- **6. Controls & inputs:** `Knapsack` / `Coins` / `LCS` buttons, problem-specific inputs & Compute buttons.
- **7. Actual simulation output:** Full 2D/1D tabulation HTML tables highlighting optimal terminal cells in green (`isFinal`), bottom summary strip, `ResultInterpreterBanner`.
- **8. Concepts explained:** Base cases, overlapping subproblems, optimal substructure, state transition recurrences.
- **9. Algorithms implemented:** 0/1 Knapsack (`solve01Knapsack`), Coin Change (`solveCoinChange`), Longest Common Subsequence (`solveLCS`).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`dp` + `knapsack`/`coin`/`lcs` overrides).
- **11. Real-world applications:** Git diff engines (`LCS`), resource/budget optimization (`Knapsack`), making change (`Coin Change`).
- **12. Known limitations:** Protected route (`ProtectedRoute`); full table updates at once rather than cell-by-cell animation playback.

### Lab 11 — String Matching Lab
- **1. Lab name:** String Matching Lab (`/strings`)
- **2. Actual route:** `/strings` (`?algo=kmp` handled cleanly; unknown/`?algo=rabin_karp` displays honest notice)
- **3. Main entry component:** `pages/strings.js`
- **4. Simulation engine & source files:** `src/algorithms/strings/kmp.js`
- **5. What the learner can do:** Customize Text (`T`) and Pattern (`P`), recompute `π` prefix-suffix array + KMP comparison trace, step `← Prev` / `Next →`.
- **6. Controls & inputs:** Text input, Pattern input, `Run KMP Search`, `← Prev`, `Next →`.
- **7. Actual simulation output:** Character tiles for `T` and `P` with active orange/green cursors, computed `π` array tiles, step message bar, matches list, `ResultInterpreterBanner`.
- **8. Concepts explained:** Prefix function `π` / LPS, avoiding text cursor backtracking (`O(n + m)`).
- **9. Algorithms implemented:** Knuth-Morris-Pratt (`kmpSearch`, `computePiTable`).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`strings`).
- **11. Real-world applications:** Editor find/replace, DNA substring search, IDS signature matching.
- **12. Known limitations:** Protected route (`ProtectedRoute`); **Rabin-Karp is NOT implemented**.

### Lab 12 — Backtracking & Recursion Laboratory
- **1. Lab name:** Backtracking & Recursion Laboratory (`/backtracking`)
- **2. Actual route:** `/backtracking` (`?algo=n_queens` handled cleanly; `?algo=sudoku` displays honest notice)
- **3. Main entry component:** `pages/backtracking.js`
- **4. Simulation engine & source files:** `src/algorithms/backtracking/nQueens.js`
- **5. What the learner can do:** Switch board size (`4×4`, `5×5`, `6×6`), step `← Undo` / `Step →` through recursive placements, conflict pruning (`✕`), and discovered boards.
- **6. Controls & inputs:** Board size buttons (`4×4..6×6`), `← Undo`, `Step →`.
- **7. Actual simulation output:** Chessboard grid with green queens `♛`, orange conflict `✕`, message bar, `Total Solutions Discovered`, `ResultInterpreterBanner`.
- **8. Concepts explained:** Constraint pruning, state restoration / backtracking, combinatorial search space reduction.
- **9. Algorithms implemented:** N-Queens Backtracking solver (`solveNQueens`).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`backtracking`).
- **11. Real-world applications:** Timetabling constraints, SAT/CSP pruning, compiler register allocation.
- **12. Known limitations:** Protected route (`ProtectedRoute`); **Sudoku Solver is NOT implemented**.

### Lab 13 — Stack Laboratory
- **1. Lab name:** Stack Laboratory (`/data-structures/stack`)
- **2. Actual route:** `/data-structures/stack`
- **3. Main entry component:** `pages/data-structures/stack.js` -> `src/data-structures/visualizers/StackVisualizer.js`
- **4. Simulation engine & source files:** `src/data-structures/models/StackModel.js` (capacity `8`, default `[18, 42, 65, 88]`)
- **5. What the learner can do:** Push numeric values, Pop top, Peek top, Clear stack, and trigger overflow/underflow guards.
- **6. Controls & inputs:** Numeric input, `Push`, `Pop`, `Peek`, `Clear`, `SaveProgressButton`.
- **7. Actual simulation output:** Vertical cylinder with sliding `TOP` pointer (`[88] ->`), `Occupancy: X / 8`, Push/Pop metrics, `ResultInterpreterBanner`.
- **8. Concepts explained:** LIFO order, `TOP` pointer invariant, bounded stack overflow & empty underflow.
- **9. Algorithms/models:** `StackModel(8)` (`push`, `pop`, `peek`, `clear`).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`stack`).
- **11. Real-world applications:** Call stack frames, editor undo/redo, DFS stacks, bracket parsing.
- **12. Known limitations:** Public/accessible route (`pages/data-structures/stack.js` — let's note exact protection if any; no `ProtectedRoute` on individual DS pages unless wrapped); fixed bounded capacity 8.

### Lab 14 — Queue Laboratory
- **1. Lab name:** Queue Laboratory (`/data-structures/queue`)
- **2. Actual route:** `/data-structures/queue`
- **3. Main entry component:** `pages/data-structures/queue.js` -> `src/data-structures/visualizers/QueueVisualizer.js`
- **4. Simulation engine & source files:** `src/data-structures/models/QueueModel.js` (8-slot circular buffer, default `[14, 28, 42, 56, 70]`)
- **5. What the learner can do:** Enqueue numbers at `REAR`, Dequeue oldest at `FRONT`, Peek front, Clear queue, watch ring indices wrap around modulo 8 without array shifting.
- **6. Controls & inputs:** Numeric input, `Enqueue`, `Dequeue`, `Peek`, `Clear`.
- **7. Actual simulation output:** Dual view — Physical 8-slot Circular Buffer (`H`/`T`/`FRONT`/`REAR`/`FREE`) + Logical FIFO Transit Stream (`FRONT -> REAR`), `ResultInterpreterBanner`.
- **8. Concepts explained:** FIFO ordering, circular ring modulo wrap-around avoiding `O(n)` `Array.shift()`.
- **9. Algorithms/models:** `QueueModel(8)`.
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`queue`).
- **11. Real-world applications:** BFS queues, OS task schedulers, I/O ring buffers.
- **12. Known limitations:** Fixed capacity 8 slots.

### Lab 15 — Linked List Laboratory
- **1. Lab name:** Linked List Laboratory (`/data-structures/linked-list`)
- **2. Actual route:** `/data-structures/linked-list`
- **3. Main entry component:** `pages/data-structures/linked-list.js` -> `src/data-structures/visualizers/LinkedListVisualizer.js`
- **4. Simulation engine & source files:** `src/data-structures/models/LinkedListModel.js` (`singly` | `doubly` | `circular`, default `[12, 24, 36, 48]`)
- **5. What the learner can do:** Switch Singly / Doubly / Circular pointer topologies, Insert Head/Tail, Delete Head/Tail, Animate Traverse, Clear List.
- **6. Controls & inputs:** `singly`/`doubly`/`circular` buttons, Node Value input, `+ Insert Head`, `+ Insert Tail`, `- Delete Head`, `- Delete Tail`, `▶ Traverse`, `Clear List`.
- **7. Actual simulation output:** Node card strip showing `HEAD`/`TAIL` badges, `→` / `←` / `⟲ loops to HEAD` / `NULL` connectors, `ResultInterpreterBanner`.
- **8. Concepts explained:** Non-contiguous node pointers vs array indexing (`O(1)` ends vs `O(n)` index lookup).
- **9. Algorithms/models:** `LinkedListModel`.
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`linked-list` + 3 topology overrides).
- **11. Real-world applications:** LRU Cache doubly-linked chains, free-block allocators.
- **12. Known limitations:** Model methods `insertAtIndex` and `search` exist in code cleanly but have no rendered sidebar buttons yet.

### Lab 16 — Binary Heap & Priority Queue Laboratory
- **1. Lab name:** Binary Heap & Priority Queue (`/data-structures/heap`)
- **2. Actual route:** `/data-structures/heap`
- **3. Main entry component:** `pages/data-structures/heap.js` -> `src/data-structures/visualizers/HeapVisualizer.js`
- **4. Simulation engine & source files:** `src/data-structures/models/HeapModel.js` (default Max-Heap `[90, 75, 80, 50, 65, 45, 70]`)
- **5. What the learner can do:** Switch `Max-Heap` <-> `Min-Heap`, Insert values (`Sift-Up`), `Extract Root` (`Sift-Down`), `Build Sample`, `Clear`.
- **6. Controls & inputs:** Heap type toggle, numeric input, `Insert (Sift-Up)`, `Extract Root`, `Build Sample`, `Clear`.
- **7. Actual simulation output:** Dual view (SVG complete binary tree + contiguous array indices `2i+1` / `2i+2`), `Invariant Check ✓ Valid`, `ResultInterpreterBanner`.
- **8. Concepts explained:** Heap property, level-order array math, logarithmic `O(log n)` percolation.
- **9. Algorithms/models:** `HeapModel` (`siftUp`, `siftDown`, Floyd `buildHeap`).
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`heap`).
- **11. Real-world applications:** Dijkstra priority queue, OS task scheduling, Top-K streams.
- **12. Known limitations:** Focused on single-heap insert/extract/heapify rather than heapsort array mutation.

### Lab 17 — Hash Table Laboratory
- **1. Lab name:** Hash Table Laboratory (`/data-structures/hash-table`)
- **2. Actual route:** `/data-structures/hash-table`
- **3. Main entry component:** `pages/data-structures/hash-table.js` -> `src/data-structures/visualizers/HashTableVisualizer.js`
- **4. Simulation engine & source files:** `src/data-structures/models/HashTableModel.js` (default `alpha:10`, `beta:25`, `gamma:42`, `delta:88`)
- **5. What the learner can do:** Switch collision strategy (`Chaining` vs `Linear Probe`), store key-value pairs, lookup or delete keys (seeing `TOMBSTONE` markers), resize capacity (`10 <-> 16`), inspect hash trace.
- **6. Controls & inputs:** `Chaining` / `Linear Probe` buttons, `Key`/`Value` inputs, `Store Pair (Hash & Insert)`, `Lookup Key`, `Delete Key`, `Resize (→ 16 / → 10)`, `Clear Table`.
- **7. Actual simulation output:** Bucket grid showing chain lists or linear slots + `⚰️ TOMBSTONE`, Load Factor `α`, Collisions, Probes, `EXECUTION TRACE`, `ResultInterpreterBanner`.
- **8. Concepts explained:** Polynomial hashing `h(key) = (∑ c × 31^i) % capacity`, Separate Chaining vs Linear Probing clustering, Tombstones, Load Factor rehashing.
- **9. Algorithms/models:** `HashTableModel`.
- **10. Existing educational content:** `ComplexityBox`, `PseudocodePanel`, `ResultInterpreterBanner`, `LabLearningShell` (`hash-table`).
- **11. Real-world applications:** Language maps/dicts, DB hash joins, caches.
- **12. Known limitations:** Fixed integer capacities `10` and `16` toggle for visual clarity.

### Additional Discovered Learning Surfaces & Non-Implemented Items
- **Hubs & Arenas:** `/algorithms` (`pages/algorithms.js` + `GLOBAL_SEARCH_ITEMS` — 39 searchable entries), `/data-structures` (`pages/data-structures.js`), `/competitions` (`pages/competitions/index.js` — 200+ coding problems across 16 categories linked to Bronze/Silver/Gold certificates), `/` (`src/components/home/ConceptDiscoveryGrid.js` — 15 interactive landing mini-cards), and `/system-design-notes` (`pages/system-design-notes.js` — 10-chapter ₹15 PDF playbook incl. Ch. 03 Redis & Kafka).
- **Verified NOT Implemented as Interactive Labs (Must NEVER be Claimed as Live Simulators):**
  - **Redis Lab (`/labs/redis`):** Does **not** exist in the repository. Only conceptual material exists inside Kafka Lab 04 (`LabBrokersSection.js` + `LabLearningShell labId="redis"`), System Design Notes Ch. 03, and Homepage showcase cards.
  - **AVL Self-Balancing Tree Rotations:** Not implemented (`/trees` runs unbalanced BST + 4 traversals only).
  - **Rabin-Karp Rolling Hash UI:** Not implemented (`/strings` runs KMP only).
  - **Sudoku Backtracking Solver UI:** Not implemented (`/backtracking` runs N-Queens only).

---

## 23. Lab Source File Mapping

| Lab ID / Route | Entry Page (`pages/`) | Primary UI Component | Engine / Model File | Educational Catalog / Shell |
|---|---|---|---|---|
| `/labs/kafka` | `pages/labs/kafka.js` | `KafkaLabDashboard.js` + `labs/Lab*Section.js` | `lib/kafka/kafkaSimulationEngine.js` | `lib/kafka/kafkaCatalog.js`, `LearningPanel.js`, `LabLearningShell` (`redis` in Lab 04) |
| `/labs/message-broker` | `pages/labs/message-broker.js` | `MessageBrokerLabDashboard.js` + `labs/*.js` | `lib/messaging/brokerSimulationEngine.js` | `lib/messaging/messagingLabsCatalog.js`, `LabLearningExperience.js` |
| `/app` | `pages/app.js` | `SortingStudioPro.js` | `lib/sorting/sortingStudioEngine.js` | `EDUCATION_GUIDES.sorting` + 9 `TOPIC_OVERRIDES` |
| `/sorting` | `pages/sorting.js` | `SortingVisualizer.js` | `src/algorithms/sorting/*.js` | `EDUCATION_GUIDES.sorting` + 9 `TOPIC_OVERRIDES` |
| `/compare` | `pages/compare.js` | `CompareAlgorithmsPage` | `src/algorithms/sorting/*.js` | `EDUCATION_GUIDES.compare` |
| `/data-structures/searching` | `pages/data-structures/searching.js` | `SearchingVisualizer.js` | `src/data-structures/models/SearchingModel.js` | `EDUCATION_GUIDES.searching` + 4 `TOPIC_OVERRIDES` |
| `/graphs` | `pages/graphs.js` | `GraphVisualizer.js` | `src/algorithms/graphs/*.js` | `EDUCATION_GUIDES.graphs` + 7 `TOPIC_OVERRIDES` |
| `/graphs/route-lab` | `pages/graphs/route-lab.js` | `RouteLabPage` | `src/algorithms/graphs/{dijkstra,astar}.js` | `EDUCATION_GUIDES.routelab` |
| `/trees` | `pages/trees.js` | `TreeVisualizer.js` | `src/algorithms/trees/{bst,traversals}.js` | `EDUCATION_GUIDES.trees` |
| `/dynamic-programming` | `pages/dynamic-programming.js` | `DynamicProgrammingPage` | `src/algorithms/dynamicProgramming/*.js` | `EDUCATION_GUIDES.dp` + 3 `TOPIC_OVERRIDES` |
| `/strings` | `pages/strings.js` | `StringsPage` | `src/algorithms/strings/kmp.js` | `EDUCATION_GUIDES.strings` |
| `/backtracking` | `pages/backtracking.js` | `BacktrackingPage` | `src/algorithms/backtracking/nQueens.js` | `EDUCATION_GUIDES.backtracking` |
| `/data-structures/stack` | `pages/data-structures/stack.js` | `StackVisualizer.js` | `src/data-structures/models/StackModel.js` | `EDUCATION_GUIDES.stack` |
| `/data-structures/queue` | `pages/data-structures/queue.js` | `QueueVisualizer.js` | `src/data-structures/models/QueueModel.js` | `EDUCATION_GUIDES.queue` |
| `/data-structures/linked-list` | `pages/data-structures/linked-list.js` | `LinkedListVisualizer.js` | `src/data-structures/models/LinkedListModel.js` | `EDUCATION_GUIDES['linked-list']` + 3 overrides |
| `/data-structures/heap` | `pages/data-structures/heap.js` | `HeapVisualizer.js` | `src/data-structures/models/HeapModel.js` | `EDUCATION_GUIDES.heap` |
| `/data-structures/hash-table` | `pages/data-structures/hash-table.js` | `HashTableVisualizer.js` | `src/data-structures/models/HashTableModel.js` | `EDUCATION_GUIDES['hash-table']` |

---

## 24. Existing Educational Knowledge Sources & Reuse Architecture

Inspecting `lib/education/` alongside existing domain catalogs confirms **100% of required metadata already exists in structured JS exports**:

| Source Module | Data Available | Coverage | Can Reuse Directly? |
|---|---|---|---|
| `lib/education/guidesCatalog.js` (`EDUCATION_GUIDES`, `TOPIC_OVERRIDES`, `getEducationGuide`) | `summary`, `introduction` (`whatItIs`, `whyItMatters`, `problemSolved`), `theory` (`intuition`, `mechanics`, `architecture`, `keyTerms`), `walkthrough` (`exampleTitle`, `exampleSteps`, `expectedOutput`, `watchFor`), `controlGuides`, `limitations` (`whenToUse`, `whenNotToUse`, `realWorldUse`), `simulationNote`, `quiz` | **15 guides + 26 topic overrides** (DSA + Conceptual Redis) | **Yes** — canonical source for DSA & Redis facts |
| `lib/education/curriculumSchema.js` | `normalizeLearningGuide`, `validatePhaseDGuide`, `interpretSimulationEvent` | Schema + runtime normalization | **Yes** |
| `lib/kafka/kafkaCatalog.js` | `LAB_SECTIONS` (11), `LAB_LEARNING_GUIDES` (11), `REAL_WORLD_SCENARIOS` (7), `CONFIG_DEFINITIONS` (8) | Kafka Studio + Labs 01–10 | **Yes** — exact UI control instructions & internals |
| `lib/messaging/messagingLabsCatalog.js` | `MESSAGING_LABS` (12) with `learningGuide` (`overview`, `conceptArchitecture`, `stepByStep`, `internals`, `realWorldUseCase`, `commonMistakes`, `keyTakeaways`) | Message Broker Labs 1–12 | **Yes** — RabbitMQ, ACKs, DLQ, Ordering, Backpressure |
| `src/engine/AlgorithmRegistry.js` + `lib/search/catalogSearch.js` | `ALGORITHMS` (32 entries with Big-O complexity objects & exact `?algo=` routes) + `GLOBAL_SEARCH_ITEMS` (39 entries) | All active routes & asymptotic specs | **Yes** — authoritative route + Big-O lookup |

### Recommended Reuse-Without-Duplication Retrieval Architecture
Instead of duplicating lab documentation manually inside prompts:
1. Create a lightweight synchronous helper **`lib/assistant/labContextRetriever.js`** called inside `pages/api/assistant/chat.js`.
2. Given `{ message, currentPath }`, it scores keywords/aliases + matches `currentPath` against `EDUCATION_GUIDES`, `LAB_LEARNING_GUIDES`, `MESSAGING_LABS`, and `ALGORITHMS`.
3. It extracts the **top 1–2 matching lab entries** into a concise `< 350`-token plain-text **Verified AlgoMania Lab Context** snippet (Route, Complexity Hint, Key Capabilities, Limitations/Non-Implemented Scope e.g. `"AVL not implemented on /trees"`, `"No /labs/redis server"`).
4. **Zero duplication:** Future edits to `guidesCatalog.js` or `kafkaCatalog.js` automatically propagate into Groq AI answers without drift.

---

## 25. Lab-Aware Question Examples (16 Verified Cases)

| # | User Question | Relevant Lab | Verified Source Files | Safe Information Assistant Can Explain | Must NOT Invent |
|---|---|---|---|---|---|
| 1 | *"How are messages assigned to partitions in Kafka?"* | Kafka Lab 02 (`/labs/kafka?lab=lab-02`) | `lib/kafka/kafkaSimulationEngine.js` (`routePartition`, `deterministicHash`), `lib/kafka/kafkaCatalog.js` (`lab-02`) | Keyed messages hash deterministically (`hash(key) % N`; FNV-1a in AlgoMania lab vs Murmur2 in real Kafka); keyless distributes round-robin; changing N shifts modulo affinity for future messages | That AlgoMania runs a live JVM Kafka broker or automatically migrates historical records across partitions |
| 2 | *"What happens when I commit an offset?"* | Kafka Lab 07 & Messaging Lab 4 | `src/components/kafka/labs/LabOffsetsSection.js`, `lib/kafka/kafkaCatalog.js` (`lab-07`) | Explains Read Position vs Committed Offset (`__consumer_offsets`), `at-most-once` vs `at-least-once` crash redelivery, and how to test Manual Commit + Consumer Crash in Lab 07 | Live broker cluster logs or claiming true distributed two-phase transactions execute on external DBs |
| 3 | *"How do RabbitMQ Fanout and Topic exchanges differ?"* | Message Broker Lab 6 (`/labs/message-broker?lab=rabbitmq-exchanges`) | `lib/messaging/brokerSimulationEngine.js` (`matchRabbitTopicPattern`), `lib/messaging/messagingLabsCatalog.js` (`lab 6`) | Direct exact key, Fanout broadcast ignoring routing keys, Topic `*` (1 word) vs `#` (0+ words), and interactive Lab 6 exchange/binding UI | Real AMQP TCP port connections or external RabbitMQ server persistence |
| 4 | *"Why did my message go to the Dead Letter Queue?"* | Kafka Lab 08 & Messaging Lab 8 | `src/components/kafka/labs/LabRetryDlqSection.js`, `lib/messaging/brokerSimulationEngine.js` (`stepRetryDlqPipeline`) | Bounded retries + backoff prevent poison messages from blocking healthy queue/partition consumers before parking failed events in DLQ for inspection/replay | Live production alert PagerDuty hooks or external email dispatches from the DLQ |
| 5 | *"Why did Quick Sort perform differently on Reverse vs Random arrays?"* | Sorting Suite / Studio Pro (`/sorting`, `/app`) | `lib/education/guidesCatalog.js` (`sorting`, `quick`), `lib/sorting/sortingStudioEngine.js` | Pivot selection degrades toward `O(n^2)` on sorted/reverse arrays under fixed pivot strategies vs Merge Sort’s guaranteed `O(n log n)`, verified live via `Worst (Rev)` preset | Fabricated millisecond benchmarks ignoring UI animation delays |
| 6 | *"Does AlgoMania Counting Sort work on negative numbers?"* | Sorting Visualizers (`/sorting`, `/app`) | `src/algorithms/sorting/{countingSort,radixSort}.js`, `lib/education/guidesCatalog.js` (`counting`, `radix`) | Yes — Counting Sort offsets indices using `minValue` shift and Radix Sort handles sign-separated buckets without dropping negatives | Supporting arbitrary floating-point strings in Counting/Radix Sort |
| 7 | *"Explain Binary Search vs Interpolation Search."* | Searching Lab (`/data-structures/searching`) | `src/data-structures/models/SearchingModel.js`, `lib/education/guidesCatalog.js` (`searching`, `interpolation`) | Both require sorted arrays; Binary halves at midpoint (`O(log n)`), Interpolation probes proportionally (`Avg O(log log n) · Worst O(n)`) with `arr[high] === arr[low]` guard against NaN | Claiming Interpolation Search is always `O(log log n)` on skewed inputs or auto-sorts unsorted arrays |
| 8 | *"Explain BFS vs DFS."* | Graph Visualizer (`/graphs`) | `src/algorithms/graphs/{bfs,dfs}.js`, `lib/education/guidesCatalog.js` (`bfs`, `dfs`) | BFS uses FIFO queue for shortest unweighted hop paths; DFS explores depth branches via stack/recursion; both `O(V + E)` and interactive in `/graphs` | Weighted optimality for unweighted BFS |
| 9 | *"When should I choose Bellman-Ford instead of Dijkstra?"* | Graph Visualizer (`/graphs`) | `src/algorithms/graphs/{dijkstra,bellmanFord}.js`, `lib/education/guidesCatalog.js` (`dijkstra`, `bellman`) | Dijkstra requires non-negative edge weights (`O((V+E) log V)`); Bellman-Ford relaxes `V-1` passes (`O(VE)`) to handle negative edges & detect negative cycles (`?algo=bellman_ford`) | Claiming Dijkstra supports negative edge weights |
| 10 | *"How does Route Lab use A* vs Dijkstra?"* | Route Lab (`/graphs/route-lab`) | `pages/graphs/route-lab.js`, `lib/education/guidesCatalog.js` (`routelab`) | Explains `f(n) = g(n) + h(n)` with exact km corridors (`g(n)`) and Euclidean coordinate estimate (`h(n)`) across the 8 US hubs | Real-time Google Maps traffic or turn-by-turn street data |
| 11 | *"What is an AVL tree rotation, and can I practice AVL here?"* | Trees Lab (`/trees`) *(honest scope)* | `src/pages/TreeVisualizer.js`, `pages/trees.js`, `lib/education/guidesCatalog.js` (`trees`) | Accurately explains LL/RR/LR/RL AVL rotations conceptually, AND clearly notes AlgoMania’s `/trees` page implements **unbalanced BST insertion + 4 traversals only** (no automatic AVL rotation yet) | Claiming `/trees` has an interactive AVL balancer or tree deletion button |
| 12 | *"What does the π table in KMP string matching mean?"* | Strings Lab (`/strings`) | `pages/strings.js`, `src/algorithms/strings/kmp.js`, `lib/education/guidesCatalog.js` (`strings`) | Explains longest proper prefix-suffix lengths preventing text backtracking (`O(n + m)`) cleanly; notes `/strings` implements KMP (not Rabin-Karp) | Claiming interactive Rabin-Karp exists on `/strings` |
| 13 | *"How does conflict pruning work in N-Queens backtracking?"* | Backtracking Lab (`/backtracking`) | `pages/backtracking.js`, `src/algorithms/backtracking/nQueens.js`, `lib/education/guidesCatalog.js` (`backtracking`) | Column/diagonal conflict checks cut invalid partial subtrees before exploring full rows (`4×4` to `6×6` UI); notes Sudoku is not implemented | Claiming interactive Sudoku solver exists |
| 14 | *"How does the Queue Lab achieve O(1) Dequeue without array shifting?"* | Queue Lab (`/data-structures/queue`) | `src/data-structures/models/QueueModel.js`, `lib/education/guidesCatalog.js` (`queue`) | Explains 8-slot circular ring buffer advancing `head = (head + 1) % 8` in View 1 alongside logical FIFO View 2 | Dynamic unbounded capacity or multi-threaded locks |
| 15 | *"How does Linear Probing handle deletion in the Hash Table Lab?"* | Hash Table Lab (`/data-structures/hash-table`) | `src/data-structures/models/HashTableModel.js`, `lib/education/guidesCatalog.js` (`hash-table`) | Explains polynomial hash, tombstones (`TOMBSTONE`) preserving ongoing probe lookup chains, load factor `α`, and resizing `10 <-> 16` | Persistent disk storage or cryptographic hashing |
| 16 | *"Does AlgoMania have an interactive Redis lab?"* | Kafka Lab 04 & Notes Ch. 03 *(honest scope)* | `lib/education/guidesCatalog.js` (`redis`), `src/components/kafka/labs/LabBrokersSection.js`, `pages/system-design-notes.js` | Explains Redis RAM model, TTL, LRU/LFU, Strings/Sorted Sets, and explicitly discloses there is **no `/labs/redis` interactive server simulator**, while linking to Lab 04 comparison & Ch. 03 notes | Claiming a live Redis CLI sandbox or `/labs/redis` route exists |

---

## 26. Empirical FAQ Routing Evaluation Results

Executed live read-only against `lib/chatbot/intentMatcher.js` (`matchIntent(q, ctx)`) across **31 queries** spanning all 6 categories:

| Category | Test Query (Context) | Actual `intentId` | Actual `isFallback` | Actual `confidence` | Correct Target & Finding |
|---|---|---|---|---|---|
| Popular | `"What is AlgoMania?"` | `what_is_algomania` | `false` | `1.00` | System A Local — Pass |
| Popular | `"How do internships work?"` | `internships_overview` | `false` | `1.00` | System A Local — Pass |
| Popular | `"What is the internship price?"` | `internship_price` | `false` | `1.00` | System A Local — Pass |
| Popular | `"How can I verify my certificate?"` | `certificate_verify` | `false` | `1.00` | System A Local — Pass |
| Popular | `"What are System Design Notes?"` | `system_design_notes` | `false` | `1.00` | System A Local — Pass |
| Typo | `"intership fees pls"` | `internship_price` | `false` | `0.63` | System A Local — Pass |
| Typo | `"how to verfy certficate"` | `certificate_verify` | `false` | `0.98` | System A Local — Pass |
| Typo | `"systm desgn playbook pdf"` | `system_design_notes` | `false` | `1.00` | System A Local — Pass |
| Typo | `"algoritm visualiser"` | `dsa_visualizer` | `false` | `0.98` | System A Local — Pass |
| Technical | **`"What is Apache Kafka?"`** | **`kafka_lab`** | `false` | **`0.35`** | **False Positive** (matched loose keyword `'kafka'` -> System B Groq needed) |
| Technical | **`"How does a database index work?"`** | **`dsa_visualizer`** | `false` | **`0.24`** | **False Positive** (`'work'` prefix-matched `'workspace'` -> System B Groq needed) |
| Technical | **`"Write BFS in Python"`** | **`internship_tracks`** | `false` | **`0.28`** | **False Positive** (matched `'python'` -> System B Groq needed) |
| Technical | **`"Explain the difference between BFS and DFS."`** | **`algorithms_catalog`** | `false` | **`0.40`** | **False Positive** (matched `'bfs'`+`'dfs'` -> System B Groq needed) |
| Technical | `"What is Docker architecture?"` | `fallback` | `true` | `0.00` | System B Groq — Pass |
| Technical | `"What is Kubernetes?"` | `fallback` | `true` | `0.00` | System B Groq — Pass |
| Technical | `"What is the difference between TCP and UDP?"` | `fallback` | `true` | `0.00` | System B Groq — Pass |
| Technical | `"Explain binary search trees."` | `fallback` | `true` | `0.00` | System B Groq — Pass |
| Technical | `"Explain microservices architecture."` | `fallback` | `true` | `0.00` | System B Groq — Pass |
| Technical | **`"What happens when I commit an offset?"`** (no ctx) | **`kafka_lab`** | `false` | **`0.43`** | **False Positive** (wants technical explanation + Lab 07 context, not overview blurb -> System B Groq needed) |
| Technical | **`"What is AVL tree rotation?"`** | **`internship_price`** | `false` | **`0.28`** | **Critical Bug** (`'tree'` has `editDistance === 1` to `'free'` in `internship_price`! -> System B Groq needed) |
| AlgoMania Lab | **`"What is the Kafka lab in AlgoMania?"`** | `kafka_lab` | `false` | **`0.80`** | System A Local — Pass |
| AlgoMania Lab | `"How do Kafka partitions and consumer groups work?"` | `kafka_lab` | `false` | `1.00` | System A Local — Pass |
| AlgoMania Lab | `"Which algorithms are supported?"` | `algorithms_catalog` | `false` | `1.00` | System A Local — Pass |
| AlgoMania Lab | `"What data structures and topics can I practice?"` | `algorithms_catalog` | `false` | `1.00` | System A Local — Pass |
| Ambiguous | `"How much does it cost?"` | `internship_price` | `false` | `0.55` | Ambiguous between ₹99 internship & ₹15 notes |
| Ambiguous | `"Can you help me?"` | `contact_support` | `false` | `0.28` | Weak generic support match (`0.28`) |
| Ambiguous | `"Show me partitions"` | `kafka_lab` | `false` | `0.28` | Weak keyword match without site/explanation cues |
| Context | `"How much does it cost?"` (`lastIntentId: 'system_design_notes'`, `/system-design-notes`) | **`internship_price`** | `false` | **`0.55`** | **Context Override Gap:** Internship keywords outweighed notes context! Needs stronger `currentPath`/`lastIntentId` weighting or Groq disambiguation |
| Context | `"How much does it cost?"` (`lastIntentId: 'internship_tracks'`, `/internships`) | `internship_price` | `false` | `0.68` | System A Local — Pass |
| Context | **`"What happens when I commit an offset?"`** (`lastIntentId: 'kafka_lab'`, `/labs/kafka`) | **`kafka_lab`** | `false` | **`0.56`** | **Proof Confidence Threshold Fails Alone:** Context boost pushed confidence from `0.43` to `0.56 >= 0.45`, yet user is asking a deep Kafka concept question that SHOULD use Groq + Lab 07 context! |
| Context | `"Explain its partitions"` (`lastIntentId: 'fallback'`, `/`) | `kafka_lab` | `false` | `0.28` | Follow-up after a previous AI topic — `shouldUseGroq` must continue via Groq (`history` context) rather than forcing `kafka_lab`! |

---

## 27. Updated Hybrid Routing Recommendation

The empirical table proves **`confidence >= 0.45` is NOT sufficient by itself** (because `"What happens when I commit an offset?"` on `/labs/kafka` hits `0.56` on `kafka_lab`, and `"How much does it cost?"` on `/system-design-notes` hits `0.55` on `internship_price`). Instead, Phase 2 should combine **lexical hardening** with a **multi-signal routing gate (`shouldUseGroq`)**:

1. **Harden `lib/chatbot/intentMatcher.js` (`isTokenFuzzyMatch`):**
   - Raise minimum length for fuzzy edit-distance and prefix matching from `4` to `5` (`queryToken.length >= 5 && targetToken.length >= 5`), eliminating both `"tree"` <-> `"free"` (`internship_price` collision on `"What is AVL tree rotation?"`) and `"work"` -> `"workspace"` (`dsa_visualizer` collision on `"How does a database index work?"`) while preserving all real typo cases (`intership`, `verfy` [5], `certficate`, `systm` [5], `desgn` [5], `algoritm`, `visualiser`).
   - Increase `contextBoostCategories` / `contextBoostPaths` for ambiguous pricing/follow-ups when exact path matches (`/system-design-notes` for `system_design_notes`).
2. **Multi-Signal Classifier `shouldUseGroq(rawQuery, localReply, { lastIntentId, lastSource, currentPath })`:**
   - **Step A (Never send to Groq):** Empty/blank input, standalone greetings (`greeting`) & thanks (`thanks`), exact sample matches (`confidence >= 0.9`), or strong non-technical AlgoMania operational intents (`what_is_algomania`, `internship_price`, `internships_overview`, `internship_tracking`, `certificate_*`, `system_design_notes`, `account_login_register`, `site_navigation`, `payment_support`, `contact_support`) when `confidence >= 0.45` AND no coding/conceptual override triggers.
   - **Step B (Follow-Up Continuation After AI Turn):** If the user asks a short pronoun/anaphoric follow-up (`"Explain its partitions"`, `"Why?"`, `"Give an example"`, containing `\b(it|its|that|this|they|example|more)\b`) right after an AI message (`lastSource === 'groq'`), route to **Groq** with conversation history even if a keyword like `'partitions'` hits a local keyword weakly!
   - **Step C (Conceptual / Coding Question Gate Over Technical Local Intents):** When `localReply.intentId` is one of the technical catalog intents (`kafka_lab`, `dsa_visualizer`, `algorithms_catalog`, `internship_tracks`), check:
     - If the query uses explanation/comparison/coding syntax (`/\b(explain|difference between|compare|how does .* work|what happens when|write|implement|example in|code)\b/i` or `"what is <non-algomania>"`) AND does NOT ask about AlgoMania/labs/applying/price/supported list (`/\b(algomania|this website|in algomania|which .* supported|available|apply|internship|fee|price|lab)\b/i`) -> **Route to Groq** (enriched with `labContextRetriever` facts)!
   - **Step D (Any `isFallback === true` or Low Confidence `< 0.45` Without Explicit Site Keyword):** Route cleanly to **Groq AI**, falling back to `FALLBACK_RESPONSE` only if the API/network/key is unavailable.

---

## 28. Updated Groq (`openai/gpt-oss-120b`) & Vercel Configuration Recommendations

### Repository Vercel Inspection Result
- `vercel.json` contains strictly: `{"$schema": "https://openapi.vercel.sh/vercel.json", "framework": "nextjs"}`.
- `next.config.js` configures `outputFileTracingIncludes` only for `/api/system-design-notes/download`.
- **Plan / Fluid Compute Status:** **NOT VERIFIABLE FROM REPO** — Vercel plan tier (Hobby vs Pro) and Fluid Compute toggle live in Vercel Dashboard, not in `vercel.json`. Therefore, server configuration MUST target Vercel’s conservative default serverless budget (`10s` max execution if Hobby / non-Fluid).

### Verified Groq `openai/gpt-oss-120b` API Parameters (`console.groq.com/docs`)
1. **Endpoint:** `POST https://api.groq.com/openai/v1/chat/completions` (`model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b'`).
2. **Token Budget Parameter (`max_completion_tokens` — NOT deprecated `max_tokens`):**
   - Official docs confirm `max_completion_tokens` governs total generated tokens (**internal reasoning tokens + final `message.content` tokens combined**).
   - **Recommendation:** `max_completion_tokens: 1400` alongside prompt guidance for concise 120–250 word explanations so internal thinking never starves the visible final answer (`choices[0]?.message?.content`).
3. **`reasoning_effort`:**
   - Official allowed values strictly: `'low' | 'medium' | 'high'` (default `'medium'`; invalid values like `'none'` or `'max'` return `400 Bad Request`).
   - **Recommendation:** `'low'` for interactive chat speed inside the serverless timeout window (optionally overridable via server env `GROQ_REASONING_EFFORT` validated strictly against `['low', 'medium', 'high']`).
4. **`reasoning_format`:**
   - Official allowed values: `'parsed' | 'raw' | 'hidden'` (mutually exclusive with deprecated `include_reasoning` — never pass both!).
   - **Recommendation:** **`'hidden'`** (omits `<think>` blocks cleanly while keeping `choices[0].message.content` concise and TTS-ready; also strip accidental `<think>...</think>` client/server-side as defense-in-depth).
5. **Streaming vs Non-Streaming & Timeout:**
   - Wait: Groq recommends streaming for massive long-reasoning generations; for concise chat with `reasoning_effort: 'low'` and `max_completion_tokens: 1400`, a single JSON response keeps `pages/api/assistant/chat.js`, `AlgoManiaAssistant.js`, `sessionStorage`, and Voice TTS dramatically simpler and safer while staying around 1–4s on Groq LPU. Enforce **`8500ms`** `AbortController` timeout cleanly below the `10s` baseline Vercel ceiling.
6. **Retry Policy & Safe Error Classification:**
   - **No automatic upstream retries** on `400` (`invalid_request_error`), `401`/`403`, `429` (`rate_limit_exceeded`), `498` (`flex tier capacity`), or `AbortError` timeout — immediately fail safe to `{ success: false, fallback: true }` so the serverless function returns well before Vercel kills the request.
   - Optionally **zero** retries (safest within 10s budget) or at most **1 retry after 250ms** on transient `502`/`503` ONLY when elapsed `< 2500ms`.
7. **Rate Limiting & Usage Control:**
   - Verify Groq Free Tier base limits reported in documentation (~`30 RPM`, `1,000 RPD`, `~8,000 TPM`, `200,000 TPD` organization-wide across keys) — tighten our endpoint per-IP limit in `lib/rateLimit.js` to **`12–15` requests per 60s per IP** (e.g. `maxRequests: 12, windowMs: 60_000`), cap history at **6 turns**, enforce **500-char** input max, and serve all System A FAQ queries locally at `0` TPM.

---

## 29. Remaining Implementation Risks

1. **Vercel Cold-Start Serverless Multi-Instance Rate Limits:** `lib/rateLimit.js` uses `global.__algomania_rate_limit_buckets` in memory; sufficient against single-container rapid bursts, though distributed traffic across multiple warm lambdas shares only Groq’s organization quota (returns `429` safely handled via fallback).
2. **`openai/gpt-oss-120b` Free-Tier TPM Exhaustion:** Because reasoning tokens count toward TPM (~8,000 TPM base free tier), frequent concurrent AI users could trigger `429` if `reasoning_effort` or `history` isn't tightly capped (`'low'` effort + 6 history turns + FAQ-first routing mitigates this strongly; upgrading Groq tier in console increases TPM if traffic grows).
3. **Existing Stale Claims in Untouched `faqData.js`:** `lib/chatbot/faqData.js:441` (`algorithms_catalog`) still mentions `(KMP, Rabin-Karp)` and `(N-Queens, Sudoku)`; keep `faqData.js` protected unless owner explicitly requests updating that FAQ string alongside Phase 2, and ensure `labContextRetriever.js` / `systemPrompt.js` keeps Groq honest (`KMP only`, `N-Queens only`, `unbalanced BST only`, `no live /labs/redis`).
4. **No Automated Live-Browser Runner in Repo:** Responsive desktop/mobile verification of async typing + Groq messages in Phase 2 will require Node DOM/render unit tests (`next/dist/build/swc` + `react-dom/server`) plus manual Chrome DevTools verification (or enabling `chrome://inspect/#remote-debugging`).
