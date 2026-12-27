import fs from 'node:fs';
import assert from 'node:assert/strict';

const source = fs.readFileSync('server/ai-study.mjs', 'utf8');
assert.ok(source.includes('chat_template_kwargs: { enable_thinking: false }'), 'Nemotron reasoning must be disabled so the short response budget is used for the final answer.');
assert.ok(source.includes('Array.isArray(content)'), 'The response reader must accept the documented string or content-part formats.');
assert.ok(source.includes('choice?.finish_reason'), 'Empty responses must log the model finish reason for diagnosis.');
assert.ok(source.includes('NVIDIA_API_KEY'), 'The provider key must remain server-side.');
console.log('Nemotron output checks passed: final-answer mode, robust content extraction and safe empty-response diagnostics.');
