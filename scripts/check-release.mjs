import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const roots = ['api', 'server', 'public/assets/js', 'public/sw.js', 'scripts'];
const sourceFiles = [];
function walk(target) {
  if (!fs.existsSync(target)) return;
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    if (/\.(?:mjs|js)$/.test(target) && !target.endsWith('check-release.mjs')) sourceFiles.push(target);
    return;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.vercel') continue;
    walk(path.join(target, entry.name));
  }
}
for (const root of roots) walk(root);
const uniqueFiles = [...new Set(sourceFiles)];
for (const file of uniqueFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    process.stderr.write(`Syntax check failed: ${file}\n${result.stdout || ''}${result.stderr || ''}`);
    process.exit(result.status || 1);
  }
}

const tests = [
  'scripts/check-ai-study.mjs',
  'scripts/check-audio-break.mjs',
  'scripts/check-audio-break-scoring.mjs',
  'scripts/check-online-performance.mjs',
  'scripts/check-survival-mode.mjs',
  'scripts/check-special-modes.mjs',
  'scripts/check-palermo-role-rules.mjs',
  'scripts/check-palermo-balance.mjs',
  'scripts/check-palermo-random-roles.mjs',
  'scripts/check-navigation.mjs',
  'scripts/check-telemetry.mjs',
  'scripts/check-html-assets.mjs'
].filter(file => fs.existsSync(file));
for (const file of tests) {
  const result = spawnSync(process.execPath, [file], { encoding: 'utf8' });
  if (result.status !== 0) {
    process.stderr.write(`Validation failed: ${file}\n${result.stdout || ''}${result.stderr || ''}`);
    process.exit(result.status || 1);
  }
  if (result.stdout) process.stdout.write(result.stdout);
}


console.log(`Bible Quiz 2.0.10 release checks passed (${uniqueFiles.length} JavaScript files checked, ${tests.length} validation suites).`);

