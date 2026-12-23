import { afterEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ WEBAUTHN_APP_NAME: 'My App' as string | undefined }));
vi.mock('cloudflare:workers', () => ({ env: mockEnv }));

import { getWebAuthnConfig } from '../webauthn';

describe('getWebAuthnConfig', () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		mockEnv.WEBAUTHN_APP_NAME = 'My App';
	});

	describe('rpName', () => {
		it('returns "Development App" when VITE_IS_DEV_SERVER is truthy', () => {
			vi.stubEnv('VITE_IS_DEV_SERVER', 'true');
			const { rpName } = getWebAuthnConfig(new Request('https://example.com/'));
			expect(rpName).toBe('Development App');
		});

		it('returns env.WEBAUTHN_APP_NAME when VITE_IS_DEV_SERVER is falsy', () => {
			vi.stubEnv('VITE_IS_DEV_SERVER', '');
			mockEnv.WEBAUTHN_APP_NAME = 'Harvest Cooking';
			const { rpName } = getWebAuthnConfig(new Request('https://example.com/'));
			expect(rpName).toBe('Harvest Cooking');
		});
	});

	describe('origin', () => {
		it('preserves http origin for localhost', () => {
			vi.stubEnv('VITE_IS_DEV_SERVER', 'true');
			const { origin } = getWebAuthnConfig(new Request('http://localhost:8788/'));
			expect(origin).toBe('http://localhost:8788');
		});

		it('preserves http origin for 127.0.0.1', () => {
			vi.stubEnv('VITE_IS_DEV_SERVER', 'true');
			const { origin } = getWebAuthnConfig(new Request('http://127.0.0.1:8788/'));
			expect(origin).toBe('http://127.0.0.1:8788');
		});

		it('forces https for non-localhost hosts', () => {
			vi.stubEnv('VITE_IS_DEV_SERVER', '');
			const { origin } = getWebAuthnConfig(new Request('http://app.example.com/'));
			expect(origin).toBe('https://app.example.com');
		});
	});

	describe('rpID', () => {
		it('returns the hostname from the request URL', () => {
			vi.stubEnv('VITE_IS_DEV_SERVER', '');
			const { rpID } = getWebAuthnConfig(new Request('https://app.example.com/'));
			expect(rpID).toBe('app.example.com');
		});
	});
});
