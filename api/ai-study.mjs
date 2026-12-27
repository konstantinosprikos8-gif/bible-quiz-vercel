import { handler } from '../server/ai-study.mjs';
import { adaptNetlifyHandler } from './_adapter.mjs';

export default adaptNetlifyHandler(handler);
