import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const frontend = fs.readFileSync('public/assets/js/app/study-ai.v1.js', 'utf8');
const bridge = fs.readFileSync('public/assets/js/firebase-bridge.v1.js', 'utf8');
const api = fs.readFileSync('api/ai-study.mjs', 'utf8');
const server = fs.readFileSync('server/ai-study.mjs', 'utf8');
const sw = fs.readFileSync('public/sw.js', 'utf8');
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));

assert.ok(html.includes('/assets/js/app/study-ai.v1.js'), 'The AI study module must load in the app.');
assert.ok(frontend.includes('buildAiStudyContext()') && frontend.includes('recentMistakes'), 'The AI tutor must receive limited personal-study context.');
assert.ok(frontend.includes('sendAiStudySuggestion') && frontend.includes('sendAiStudyMessage'), 'Suggested prompts and free-form messages must be available.');
assert.ok(frontend.includes('Μην εισάγεις προσωπικά ή ευαίσθητα στοιχεία'), 'The UI must disclose the privacy caution.');
assert.ok(frontend.includes('https://www.jw.org/el/'), 'The AI tutor must link to the official jw.org website.');
assert.ok(bridge.includes("this.api('/api/ai-study', payload, 30000)"), 'The browser bridge must allow the AI request timeout.');
assert.ok(api.includes("../server/ai-study.mjs"), 'The Vercel API wrapper must route to the AI handler.');
assert.ok(server.includes('requireUser(event)'), 'The AI endpoint must require Firebase authentication.');
assert.ok(server.includes('process.env.NVIDIA_API_KEY'), 'The NVIDIA key must be read only on the server.');
assert.ok(server.includes("process.env.VERCEL_ENV === 'production' && process.env.NVIDIA_API_PRODUCTION_ACCESS !== 'true'"), 'The free trial endpoint must not be exposed as a public production service by default.');
assert.ok(server.includes('https://integrate.api.nvidia.com/v1/chat/completions'), 'The backend must use NVIDIA hosted chat completions.');
assert.ok(server.includes('MAX_REQUESTS_PER_HOUR = 18'), 'The endpoint must enforce a per-user rate limit.');
assert.ok(server.includes('MAX_MESSAGE_CHARS = 1000'), 'The endpoint must cap user input length.');
assert.ok(server.includes("const DEFAULT_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';"), "The default must use NVIDIA Nemotron.");
assert.ok(server.includes('function configuredModel()'), 'The model choice must have a safe default when its environment variable is blank.');
assert.ok(!frontend.includes('process.env.NVIDIA_API_KEY') && !bridge.includes('process.env.NVIDIA_API_KEY'), 'The NVIDIA secret must never be read from frontend code.');
assert.ok(server.includes('function healthResponse()') && server.includes('nvidiaApiKeyConfigured') && server.includes('firebaseAdminConfigured'), 'The health check must reveal configuration status only, never secret values.');

assert.ok(server.includes('function hasValidFirebaseAdminShape()') && server.includes('account.project_id && account.client_email && account.private_key'), 'The AI health check must verify the Firebase Admin secret JSON shape without exposing it.');
assert.ok(server.includes('The variable FIREBASE_SERVICE_ACCOUNT') || server.includes('FIREBASE_SERVICE_ACCOUNT λείπει ή δεν έχει έγκυρη μορφή JSON'), 'The AI route must give a clear configuration error when Firebase Admin credentials are absent or malformed.');
assert.ok(server.includes('clearTimeout(timeoutId);') && server.includes('await upstream.json()') && server.includes('await pollResponse.json()'), 'The NVIDIA timeout must remain active while both the initial and polled response bodies are read.');
assert.ok(html.includes('Για τα προσωπικά σχόλια AI αποστέλλονται στη NVIDIA'), 'The result screen must disclose the data used for per-player AI feedback.');

assert.ok(server.includes("body.action === 'game-feedback'") && server.includes('FEEDBACK_PROMPT'), 'The backend must generate personalized end-of-game feedback.');
assert.ok(server.includes("body.action === 'study-guidance'") && server.includes('GUIDANCE_PROMPT'), 'The backend must generate verse guidance based on verified references.');
assert.ok(fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8').includes('generateAiPlayerFeedback'), 'Every match results screen must request per-player AI feedback.');
assert.ok(html.includes('id="results-ai-feedback"'), 'The results UI must provide a per-player AI feedback area.');
assert.ok(sw.includes('/assets/js/app/study-ai.v1.js'), 'The service worker must precache the AI study module.');
assert.equal(vercel.functions?.['api/ai-study.mjs']?.maxDuration, 30, 'The AI route must have a 30-second execution cap.');

console.log('AI study checks passed: adaptive personal-study context, Greek UI, jw.org link, Firebase auth, server-only NVIDIA key, rate limit, cache and Vercel duration.');
