import { handler } from '../server/leaderboard.mjs';
import { adaptNetlifyHandler } from './_adapter.mjs';

export default adaptNetlifyHandler(handler);
