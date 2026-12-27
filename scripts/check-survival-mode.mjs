import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const core = fs.readFileSync('public/assets/js/app/core.v2.js', 'utf8');
const home = fs.readFileSync('public/assets/js/app/home.v2.js', 'utf8');
const leaderboard = fs.readFileSync('public/assets/js/app/leaderboard.v2.js', 'utf8');
const leaderboardApi = fs.readFileSync('server/leaderboard.mjs', 'utf8');
const i18n = fs.readFileSync('public/assets/js/app/i18n.v1.js', 'utf8');
const css = fs.readFileSync('public/assets/css/app.v5.css', 'utf8');

assert.ok(html.includes('onclick="app.startSurvivalMode()"') && html.includes('Μάχη Επιβίωσης') && html.includes('Παίξε τη Μάχη Επιβίωσης'), 'The home screen must explain and label the Survival Battle start button.');
assert.ok(html.includes('id="game-survival-hud"') && html.includes('id="game-survival-lives"'), 'The survival HUD and lives indicator must exist.');
assert.ok(gameplay.includes('startSurvivalMode()') && gameplay.includes("this.gameMode = 'survival'"), 'Survival mode must initialize as a distinct game mode.');
assert.ok(gameplay.includes('this.timeLimit = 12') && gameplay.includes('this.survivalLives = 3'), 'Survival must start with 3 lives and a 12-second timer.');
assert.ok(gameplay.includes("['easy', 'medium', 'hard']") && gameplay.includes("Math.min(30, all.length)"), 'Survival must progress through easy, medium, and hard question pools.');
assert.ok(gameplay.includes('this.survivalLives = Math.max(0, this.survivalLives - 1)'), 'Incorrect answers must consume a life.');
assert.ok(gameplay.includes('Math.min(2.5, 1 + Math.floor(newStreak / 3) * 0.25)'), 'Correct streaks must earn an increasing score multiplier.');
assert.ok(gameplay.includes('this.renderSurvivalHud();'), 'The survival HUD must refresh during gameplay.');
assert.ok(core.includes("this.gameMode = 'classic';") && core.includes('survivalLives: this.survivalLives'), 'The game mode and lives must persist in local state.');
assert.ok(home.includes("this.survivalWrongAnswers") && home.includes("this.gameMode === 'survival'"), "Gamification totals must count attempted questions in Survival mode.");
assert.ok(gameplay.includes('Number(this.survivalWrongAnswers)') && gameplay.includes('totalQuestions: totalQ'), 'Results and leaderboard accuracy must use the number of attempted Survival questions.');
assert.ok(gameplay.includes("this.gameMode === 'survival' ? 'survival' : 'solo'"), 'Survival submissions must be tagged separately.');
assert.ok(leaderboard.includes("key: 'survival'") && leaderboard.includes("e.mode === 'survival'"), 'The leaderboard must provide a separate Survival filter.');
assert.ok(leaderboardApi.includes("['solo', 'online', 'survival']"), 'The server must accept Survival leaderboard results.');
assert.ok(i18n.includes("'Μάχη Επιβίωσης': 'Survival Battle'") && i18n.includes("'ΖΩΕΣ': 'LIVES'"), 'Survival UI must be translated into English.');
assert.ok(css.includes('.survival-mode-card') && css.includes('.survival-mode-cta') && css.includes('prefers-reduced-motion'), 'The mode must have visible CTA styling and respect reduced-motion preferences.');

console.log('Survival mode checks passed: 3 lives, timed questions, staged difficulty, combo scoring, HUD, persistence, and localization.');
