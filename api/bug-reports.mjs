import { handler } from '../server/bug-reports.mjs';
import { adaptNetlifyHandler } from './_adapter.mjs';

export default adaptNetlifyHandler(handler);
