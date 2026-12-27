import fs from 'node:fs';
import assert from 'node:assert/strict';
import { normalizeAiDisplayText, hasUntranslatedLatinWords } from '../server/ai-output.mjs';

const source = fs.readFileSync('server/ai-study.mjs', 'utf8');
assert.ok(source.includes('Μη μαντεύεις τι σκεφτόταν ο παίκτης'), 'The tutor must not infer why the player answered incorrectly.');
assert.ok(source.includes('Γράφε αποκλειστικά σε φυσικά Ελληνικά'), 'The tutor must be instructed to answer only in Greek.');
assert.ok(source.includes('verifiedReferences'), 'The tutor must receive the allow-listed Bible references from the game context.');
assert.ok(source.includes('function generateTutorReply'), 'Tutor replies must pass through the quality gate.');

const malformed = 'Για να καταλάβεις το λάθος σου: \\*\\*Σωστή παραπομπή:\\*\\* Ιερεμίας 38:7-13. Conseiller advised the king.';
const normalized = normalizeAiDisplayText(malformed);
assert.ok(!normalized.includes('\\*'), 'Escaped Markdown delimiters must not be shown literally.');
assert.ok(!normalized.includes('**'), 'Markdown emphasis markers must be removed for the plain-text UI.');
assert.ok(normalized.includes('Σωστή παραπομπή'), 'Greek content must be preserved.');
assert.equal(hasUntranslatedLatinWords(normalized), true, 'Untranslated English words must be detected.');
assert.equal(hasUntranslatedLatinWords('Η παραπομπή είναι Ιερεμίας 38:7-13. Η AI λειτουργία χρησιμοποιεί NVIDIA και jw.org.'), false, 'Greek text and allowed technical names must pass.');

console.log('AI Greek-quality checks passed: Greek-only instructions, escaped-Markdown cleanup, foreign-language detection and speculative-diagnosis guard.');
