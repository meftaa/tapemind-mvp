import {paused} from '../lib/storage.mjs';
import {getUser,trustedOrigin,accountStore} from '../lib/session.mjs';
import {accountHandler} from '../lib/account.mjs';

export const config={path:'/api/account/*',rateLimit:{windowLimit:120,windowSize:60,aggregateBy:['ip','domain']}};
const handle=accountHandler(getUser,trustedOrigin,accountStore);
export default async function account(req){return paused()??handle(req)}
