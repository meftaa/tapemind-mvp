import {getStore} from '@netlify/blobs';
import {getUser,trustedOrigin} from '../lib/session.mjs';
import {accountHandler} from '../lib/account.mjs';

export const config={path:'/api/account/*',rateLimit:{windowLimit:120,windowSize:60,aggregateBy:['ip','domain']}};
export default accountHandler(getUser,trustedOrigin,()=>getStore({name:'tm-account-v1',consistency:'strong'}));
