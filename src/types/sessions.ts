import type { Session as BrowserSession } from '@kad-products/shed/browser-sessions';
import type { Permission } from './permissions';

export type Session = BrowserSession<{
	challenge?: string | null;
	permissionsOverride?: Permission[];
}>;
