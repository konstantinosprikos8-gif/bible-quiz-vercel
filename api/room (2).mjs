import { handler } from '../server/room.mjs';
import { adaptNetlifyHandler } from './_adapter.mjs';

export default adaptNetlifyHandler(handler);
