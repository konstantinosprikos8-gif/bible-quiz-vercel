import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const questionBankSource = fs.readFileSync('public/assets/js/question-bank.v2.js', 'utf8')
  + '\n;globalThis.__questionsForI18nCheck = BUILTIN_QUESTIONS;';
const questionContext = { console };
vm.createContext(questionContext);
vm.runInContext(questionBankSource, questionContext, { timeout: 30_000 });

const questions = questionContext.__questionsForI18nCheck;
assert.equal(questions.length, 2091, 'Unexpected built-in question-bank size.');

class MockBibleQuizApp {}
MockBibleQuizApp.prototype.init = async function init() {};
const i18nContext = {
  console,
  window: { BibleQuizApp: MockBibleQuizApp },
  document: {},
  localStorage: { getItem: () => 'el', setItem: () => {} },
  MutationObserver: class MutationObserver {},
  NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 }
};
vm.createContext(i18nContext);
vm.runInContext(fs.readFileSync('public/assets/js/app/i18n.v1.js', 'utf8'), i18nContext, { timeout: 30_000 });

const i18n = i18nContext.window.BibleQuizI18N;
assert.equal(i18n.questionTranslationCount, 100, 'Expected 100 manually translated question records.');

for (const question of questions.slice(0, 100)) {
  const greek = i18n.getLocalizedQuestion(question, 'el');
  const english = i18n.getLocalizedQuestion(question, 'en');
  assert.equal(greek.id, question.id, `Greek question ID changed for ${question.id}.`);
  assert.equal(english.id, question.id, `English question ID changed for ${question.id}.`);
  assert.equal(greek.correct, english.correct, `Mixed-language players would score differently on question ${question.id}.`);
  assert.equal(question.correct, english.correct, `Correct-answer index changed for ${question.id}.`);
  assert.equal(english.translationAvailable, true, `Question ${question.id} is missing English text.`);
  assert.equal(english.options.length, question.options.length, `Option count changed for ${question.id}.`);
  assert.ok(english.question && english.explanation, `Question ${question.id} has an empty translation.`);
  assert.notEqual(english.question, question.question, `Question ${question.id} still has Greek question text.`);
  assert.equal(greek.question, question.question, `Greek source text changed for ${question.id}.`);
}

// The online protocol must synchronize IDs rather than pre-localized question text.
const multiplayerSource = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');
assert.match(multiplayerSource, /questionIds:\s*this\.activeQuestions\.map\(q\s*=>\s*q\.id\)/,
  'Online room state must publish stable question IDs, not localized question text.');
assert.match(multiplayerSource, /startOnlineGameFromIds\(questionIds/,
  'Every device must resolve shared IDs against its own local question bank.');
assert.match(multiplayerSource, /language:\s*this\.language\s*===\s*'en'\s*\?\s*'en'\s*:\s*'el'/,
  'Online presence should include each player’s own locale.');

const roomServerSource = fs.readFileSync('server/room.mjs', 'utf8');
assert.match(roomServerSource, /language:\s*body\.player\?\.language\s*===\s*'en'\s*\?\s*'en'\s*:\s*'el'/,
  'Room server must normalize player locale when joining.');

for (const question of questions.slice(100, 120)) {
  const localized = i18n.getLocalizedQuestion(question, 'en');
  assert.equal(localized.id, question.id, 'Fallback must preserve the shared online question ID.');
  assert.equal(localized.correct, question.correct, 'Fallback must preserve the correct-answer index.');
  assert.equal(localized.translationAvailable, false, 'Untranslated questions must be marked clearly.');
}

const referenceCheck = i18n.getLocalizedQuestion(questions[0], 'en');
assert.equal(referenceCheck.reference, 'Genesis 5:27');
console.log('i18n checks passed: mixed Greek/English clients preserve the same 100 translated question IDs and answer indexes; online rooms exchange IDs and sanitized player locales.');
