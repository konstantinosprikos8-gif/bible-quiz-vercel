import { handler } from '../server/suggestions.mjs';
import { adaptNetlifyHandler } from './_adapter.mjs';

export default adaptNetlifyHandler(handler);
