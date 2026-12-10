import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createVoiceSession,
  extractSpeechTranscript,
  getSpeechRecognitionConstructor,
  mapSpeechErrorMessage,
  MAX_VOICE_INPUT_CHARS,
  mergeVoiceTranscript,
} from '../src/components/chatbot/voiceInputUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('getSpeechRecognitionConstructor resolves SpeechRecognition, webkitSpeechRecognition, and SSR/unsupported safely', () => {
  function MockStandard() {}
  function MockWebkit() {}

  assert.equal(getSpeechRecognitionConstructor(null), null);
  assert.equal(getSpeechRecognitionConstructor({}), null);
  assert.equal(
    getSpeechRecognitionConstructor({ SpeechRecognition: MockStandard }),
    MockStandard
  );
  assert.equal(
    getSpeechRecognitionConstructor({ webkitSpeechRecognition: MockWebkit }),
    MockWebkit
  );
});

test('mapSpeechErrorMessage returns calm user messages for permission and hardware errors', () => {
  assert.match(mapSpeechErrorMessage('not-allowed'), /Microphone access was blocked/i);
  assert.match(mapSpeechErrorMessage('service-not-allowed'), /Microphone access was blocked/i);
  assert.match(mapSpeechErrorMessage('audio-capture'), /No microphone was found/i);
  assert.match(mapSpeechErrorMessage('no-speech'), /No speech detected/i);
  assert.match(mapSpeechErrorMessage('network'), /network/i);
  assert.equal(mapSpeechErrorMessage('aborted'), '');
  assert.match(mapSpeechErrorMessage('unknown-code'), /Voice input/i);
});

test('extractSpeechTranscript and mergeVoiceTranscript compose editable input without duplicate words', () => {
  const mockResults = [
    Object.assign([{ transcript: 'How much' }], { isFinal: true, length: 1 }),
    Object.assign([{ transcript: 'is the internship' }], { isFinal: false, length: 1 }),
  ];

  const extracted = extractSpeechTranscript(mockResults);
  assert.equal(extracted.finalText, 'How much');
  assert.equal(extracted.interimText, 'is the internship');

  assert.equal(
    mergeVoiceTranscript('Hi:', extracted.finalText, extracted.interimText),
    'Hi: How much is the internship'
  );
  assert.equal(
    mergeVoiceTranscript('', '  certificates   ', 'verification '),
    'certificates verification'
  );

  const longSpeech = 'a'.repeat(MAX_VOICE_INPUT_CHARS + 40);
  assert.equal(
    mergeVoiceTranscript('Prefix', longSpeech, '').length,
    MAX_VOICE_INPUT_CHARS
  );
});

test('createVoiceSession streams real-time speech into callbacks, stops cleanly, and handles denied mic permission', () => {
  const instances = [];
  class FakeSpeechRecognition {
    constructor() {
      this.continuous = false;
      this.interimResults = false;
      this.lang = '';
      this.started = false;
      this.stopped = false;
      this.aborted = false;
      instances.push(this);
    }
    start() {
      this.started = true;
    }
    stop() {
      this.stopped = true;
    }
    abort() {
      this.aborted = true;
    }
  }

  const listeningStates = [];
  const transcripts = [];
  const errors = [];

  const session = createVoiceSession({
    win: { webkitSpeechRecognition: FakeSpeechRecognition },
    onListeningChange: (val) => listeningStates.push(val),
    onTranscript: (t) => transcripts.push(t),
    onError: (msg, code) => errors.push({ msg, code }),
  });

  assert.equal(session.supported, true);
  assert.equal(session.start(), true);
  assert.equal(instances.length, 1);
  assert.equal(instances[0].continuous, true);
  assert.equal(instances[0].interimResults, true);
  assert.equal(listeningStates.at(-1), true);

  // Real-time interim then finalized transcript
  instances[0].onresult({
    results: [Object.assign([{ transcript: 'show me' }], { isFinal: false, length: 1 })],
  });
  instances[0].onresult({
    results: [Object.assign([{ transcript: 'show me webinars' }], { isFinal: true, length: 1 })],
  });
  assert.deepEqual(transcripts, [
    { finalText: '', interimText: 'show me' },
    { finalText: 'show me webinars', interimText: '' },
  ]);

  // User manually stops recording (without auto-sending)
  session.stop();
  assert.equal(instances[0].stopped, true);
  assert.equal(listeningStates.at(-1), false);

  // Permission denied error clears listening and surfaces calm guidance
  assert.equal(session.start(), true);
  instances[1].onerror({ error: 'not-allowed' });
  assert.equal(listeningStates.at(-1), false);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].code, 'not-allowed');
  assert.match(errors[0].msg, /Microphone access was blocked/i);
});

test('VOICE INPUT preservation & zero paid/external audio APIs invariant', () => {
  const chatbotDir = path.join(ROOT, 'src', 'components', 'chatbot');
  const files = fs.readdirSync(chatbotDir).map((f) => ({
    name: f,
    code: fs.readFileSync(path.join(chatbotDir, f), 'utf8'),
  }));

  const chatWindowCode = files.find((f) => f.name === 'ChatWindow.js').code;
  assert.match(chatWindowCode, /Start voice input/);
  assert.match(chatWindowCode, /Stop voice recording/);
  assert.match(chatWindowCode, /Voice input unavailable in this browser/);
  assert.match(chatWindowCode, /motion-reduce:animate-none/);
  assert.match(chatWindowCode, /w-10 h-10 sm:w-9 sm:h-9/);

  // Voice-input-only modules must stay dedicated to STT without TTS logic
  for (const name of ['voiceInputUtils.js', 'useVoiceInput.js']) {
    const fileCode = files.find((f) => f.name === name).code;
    assert.doesNotMatch(
      fileCode,
      /speechSynthesis|SpeechSynthesisUtterance/i,
      `Voice input module ${name} should stay pure Speech-to-Text`
    );
  }

  for (const { name, code } of files) {
    assert.doesNotMatch(
      code,
      /openai|elevenlabs|new Audio\(|<audio\b/i,
      `Unexpected external audio or <audio> tag reference in ${name}`
    );
  }
});
