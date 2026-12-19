import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { _relations } from '@/models';

export default drizzle(env.REZEPT_CORE, {
	relations: _relations,
});
