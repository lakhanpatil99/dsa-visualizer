import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  clampSpeechRate,
  createSpeechSession,
  filterVoicesByLanguage,
  getLanguageOptions,
  getSpeechSynthesisApi,
  getSpeechUtteranceConstructor,
  MAX_SPEECH_CHUNK_LENGTH,
  normalizeTextForSpeech,
  pickPreferredVoice,
  SPEECH_RATE_OPTIONS,
  splitSpeechChunks,
} from '../src/components/chatbot/voiceOutputUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('getSpeechSynthesisApi and getSpeechUtteranceConstructor resolve Web Speech TTS safely across SSR and unsupported browsers', () => {
  assert.equal(getSpeechSynthesisApi(null), null);
  assert.equal(getSpeechUtteranceConstructor(null), null);
  assert.equal(getSpeechSynthesisApi({}), null);
  assert.equal(getSpeechUtteranceConstructor({}), null);

  const mockSynth = { speak() {}, cancel() {} };
  function MockUtterance(text) {
    this.text = text;
  }

  assert.equal(getSpeechSynthesisApi({ speechSynthesis: mockSynth }), mockSynth);
  assert.equal(
    getSpeechUtteranceConstructor({ SpeechSynthesisUtterance: MockUtterance }),
    MockUtterance
  );
});

test('normalizeTextForSpeech cleans Markdown, arrows, emojis, and currency while preserving sentence order', () => {
  const input =
    '**AlgoMania Internships** 👋\n- Costs ₹99 one-time.\n- Check [Certificates](/certificates) → fast verification `ID-123`!\n\nSee https? No: [Support](mailto:teamalgomania@gmail.com)';
  const normalized = normalizeTextForSpeech(input);

  assert.doesNotMatch(normalized, /\*\*|`|→|👋|₹/);
  assert.match(normalized, /AlgoMania Internships\./);
  assert.match(normalized, /Costs 99 rupees one-time\./);
  assert.match(normalized, /Check Certificates fast verification ID-123!/);
  assert.match(normalized, /Support/);
});

test('splitSpeechChunks handles long assistant answers cleanly without duplicating or dropping text', () => {
  const sentences = Array.from({ length: 12 }, (_, idx) => {
    return `Sentence number ${idx + 1} explains AlgoMania features clearly with verified workflow steps.`;
  }).join(' ');

  assert.ok(sentences.length > MAX_SPEECH_CHUNK_LENGTH * 3);
  const chunks = splitSpeechChunks(sentences);

  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= MAX_SPEECH_CHUNK_LENGTH);
  }
  assert.equal(chunks.join(' '), sentences);
});

test('voice, language, and speed selection helpers clamp safely and pick matching system voices', () => {
  assert.equal(clampSpeechRate('invalid'), 1);
  assert.equal(clampSpeechRate(0.1), 0.5);
  assert.equal(clampSpeechRate(4), 2);
  assert.equal(clampSpeechRate(1.25), 1.25);
  assert.deepEqual(SPEECH_RATE_OPTIONS, [0.85, 1, 1.25, 1.5]);

  const mockVoices = [
    { name: 'Rishi', lang: 'en-IN', voiceURI: 'rishi-in', default: false },
    { name: 'Samantha', lang: 'en-US', voiceURI: 'sam-us', default: true },
    { name: 'Lekha', lang: 'hi-IN', voiceURI: 'lekha-hi', default: false },
  ];

  const langs = getLanguageOptions(mockVoices);
  assert.equal(langs.length, 3);
  assert.ok(langs.some((l) => l.code === 'en-IN'));

  const indianVoices = filterVoicesByLanguage(mockVoices, 'en-IN');
  assert.equal(indianVoices.length, 1);
  assert.equal(indianVoices[0].voiceURI, 'rishi-in');

  assert.equal(
    pickPreferredVoice(mockVoices, { voiceURI: 'lekha-hi', lang: 'en-US' }).voiceURI,
    'lekha-hi'
  );
  assert.equal(
    pickPreferredVoice(mockVoices, { lang: 'en-US' }).voiceURI,
    'sam-us'
  );
});

test('createSpeechSession never auto-plays, speaks sequentially, stops on demand, and interrupts previous response', () => {
  const spokenQueue = [];
  let cancelCount = 0;

  class MockUtterance {
    constructor(text) {
      this.text = text;
      this.rate = 1;
      this.voice = null;
      this.lang = '';
      this.onend = null;
      this.onerror = null;
    }
  }

  const mockWin = {
    SpeechSynthesisUtterance: MockUtterance,
    speechSynthesis: {
      speak(utterance) {
        spokenQueue.push(utterance);
      },
      cancel() {
        cancelCount += 1;
      },
    },
  };

  const stateLog = [];
  let endedCount = 0;
  const session = createSpeechSession({
    win: mockWin,
    onStateChange: (active) => stateLog.push(active),
    onEnd: () => {
      endedCount += 1;
    },
  });

  // Never auto-plays on creation
  assert.equal(session.supported, true);
  assert.equal(spokenQueue.length, 0);

  // Clicking speaker starts first response
  const longText = `${'First part explains DSA Visualizer. '.repeat(6)}${'Second part covers internships.'}`;
  assert.equal(session.start({ text: longText, rate: 1.25, lang: 'en-IN' }), true);
  assert.equal(cancelCount, 1);
  assert.equal(spokenQueue.length, 1);
  assert.equal(spokenQueue[0].rate, 1.25);
  assert.equal(spokenQueue[0].lang, 'en-IN');
  assert.equal(stateLog.at(-1), true);

  // Sequential chunk advances on onend without duplicates
  const firstUtterance = spokenQueue[0];
  firstUtterance.onend();
  assert.equal(spokenQueue.length, 2);

  // Clicking a second response cancels previous before speaking new one
  assert.equal(session.start({ text: 'Second assistant response.', rate: 1 }), true);
  assert.equal(cancelCount, 2);
  assert.equal(spokenQueue.length, 3);
  assert.equal(spokenQueue[2].text, 'Second assistant response.');

  // Stale onend from older chunk must not advance or emit duplicate speech
  firstUtterance.onend();
  assert.equal(spokenQueue.length, 3);

  // Finishing final utterance restores idle icon cleanly
  spokenQueue[2].onend();
  assert.equal(stateLog.at(-1), false);
  assert.equal(endedCount, 1);

  // Explicit stop triggers synth.cancel() and idle state
  assert.equal(session.start({ text: 'Third response.' }), true);
  session.stop();
  assert.equal(stateLog.at(-1), false);
});

test('ChatWindow TTS UI, accessibility, lifecycle cancellation, and zero-paid-API invariants hold', () => {
  const chatbotDir = path.join(ROOT, 'src', 'components', 'chatbot');
  const chatWindowCode = fs.readFileSync(path.join(chatbotDir, 'ChatWindow.js'), 'utf8');
  const voiceOutputHookCode = fs.readFileSync(
    path.join(chatbotDir, 'useVoiceOutput.js'),
    'utf8'
  );
  const voiceOutputUtilsCode = fs.readFileSync(
    path.join(chatbotDir, 'voiceOutputUtils.js'),
    'utf8'
  );

  // Independent speaker buttons beside WELCOME_GREETING and assistant messages
  assert.match(chatWindowCode, /SpeakerControlButton/);
  assert.match(chatWindowCode, /handleSpeakToggle\('welcome-greeting', WELCOME_GREETING\)/);
  assert.match(chatWindowCode, /handleSpeakToggle\(msg\.id, msg\.text\)/);
  assert.match(chatWindowCode, /aria-label=\{isSpeaking \? 'Stop speaking' : 'Listen to response'\}/);

  // Voice settings drawer (language, system voice, speed) stays non-intrusive
  assert.match(chatWindowCode, /Voice options/);
  assert.match(chatWindowCode, /Speech language/);
  assert.match(chatWindowCode, /System voice/);
  assert.match(chatWindowCode, /SPEECH_RATE_OPTIONS/);

  // Cancels speech on minimize, close, route change, reset, pagehide, and unmount
  assert.match(chatWindowCode, /routeChangeStart/);
  assert.match(chatWindowCode, /handleSafeMinimize/);
  assert.match(chatWindowCode, /handleSafeClose/);
  assert.match(chatWindowCode, /handleSafeResetToWelcome/);
  assert.match(voiceOutputHookCode, /pagehide/);

  // Graceful fallback when SpeechSynthesis is unsupported
  assert.match(chatWindowCode, /if \(!isSupported\) return null/);

  // Zero paid TTS APIs or network calls
  for (const code of [chatWindowCode, voiceOutputHookCode, voiceOutputUtilsCode]) {
    assert.doesNotMatch(code, /openai|elevenlabs|playht|deepgram|cartesia|fetch\(/i);
  }
});
