import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { toFormErrors } from '@kad-products/shed/response';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ KAD_PRODUCTS_ENVIRONMENT: 'development' as string }));

vi.mock('cloudflare:workers', () => ({ env: mockEnv, DurableObject: class {} }));

vi.mock('@kad-products/shed/browser-sessions', () => ({
	loadSessionFromRequest: vi.fn(),
	saveSession: vi.fn(),
}));

vi.mock('@/analytics', () => ({
	trackLoginAttempt: vi.fn(),
}));

vi.mock('@simplewebauthn/server', () => ({
	generateAuthenticationOptions: vi.fn(),
	verifyAuthenticationResponse: vi.fn(),
}));

vi.mock('@/repositories', () => ({
	getCredentialById: vi.fn(),
	getUserById: vi.fn(),
	updateCredentialCounter: vi.fn(),
}));

vi.mock('../webauthn', () => ({
	getWebAuthnConfig: vi.fn(() => ({
		rpName: 'Test App',
		rpID: 'example.com',
		origin: 'https://example.com',
	})),
}));

interface MockRequestInfo {
	request: Request;
	response: { headers: Headers };
	ctx: { logger: Logger };
}

const mockRequestInfo: MockRequestInfo = {
	request: new Request('https://example.com/'),
	response: { headers: new Headers() },
	ctx: { logger: createNoopLogger() },
};

vi.mock('rwsdk/worker', () => ({
	get requestInfo() {
		return mockRequestInfo;
	},
}));

import { loadSessionFromRequest, saveSession } from '@kad-products/shed/browser-sessions';
import { generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import { trackLoginAttempt } from '@/analytics';
import { getCredentialById, getUserById, updateCredentialCounter } from '@/repositories';
import { finishPasskeyLogin, startPasskeyLogin } from '../auth';

const mockOptions = {
	challenge: 'mock-auth-challenge',
	rpId: 'example.com',
	allowCredentials: [],
	userVerification: 'preferred',
	timeout: 60000,
};

// What a browser sends back after the user selects a passkey and their authenticator signs the challenge.
// The id here is the credential ID the authenticator chose from its stored keys.
const mockLogin = {
	id: 'credential-id',
	rawId: 'credential-id',
	response: {
		clientDataJSON: 'mock-client-data',
		authenticatorData: 'mock-authenticator-data',
		signature: 'mock-signature',
	},
	type: 'public-key' as const,
	clientExtensionResults: {},
};

// The credential record created during registration — the server's copy of the public key.
const mockCredential = {
	id: 'db-id',
	credentialId: 'credential-id',
	publicKey: new Uint8Array([1, 2, 3]),
	counter: 5,
	userId: 'user-id',
};

const mockUser = { id: 'user-id', username: 'testuser' };

const mockVerification = {
	verified: true,
	authenticationInfo: { newCounter: 6 },
};

describe('startPasskeyLogin', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
		vi.mocked(generateAuthenticationOptions).mockResolvedValue(mockOptions as any);
		vi.mocked(saveSession).mockResolvedValue(undefined as any);
	});

	it('returns authentication options on success', async () => {
		const result = await startPasskeyLogin();
		expect(result).toHaveProperty('data');
		if (!('data' in result)) return;
		expect(result.data).toEqual(mockOptions);
	});

	// The challenge is a random value the browser must pass to the authenticator, which signs it.
	// Saving it to the session is what lets finishPasskeyLogin verify that the signed response
	// came from this server's ceremony and not from a replay of a captured response.
	it('saves the challenge to the session', async () => {
		await startPasskeyLogin();
		expect(saveSession).toHaveBeenCalledWith(expect.anything(), expect.anything(), null, expect.anything(), {
			challenge: mockOptions.challenge,
		});
	});

	// allowCredentials: [] means "any resident key on this device is allowed."
	// This is what enables username-less login — the user doesn't identify themselves upfront;
	// the authenticator picks the right key based on the rpID.
	it('does not restrict which credentials can be used', async () => {
		await startPasskeyLogin();
		expect(generateAuthenticationOptions).toHaveBeenCalledWith(expect.objectContaining({ allowCredentials: [] }));
	});

	it('returns an error when generateAuthenticationOptions throws', async () => {
		vi.mocked(generateAuthenticationOptions).mockRejectedValue(new Error('WebAuthn config error'));
		const result = await startPasskeyLogin();
		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Failed to start passkey login');
	});

	it('hides error details in production', async () => {
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
		vi.mocked(generateAuthenticationOptions).mockRejectedValue(new Error('Internal details'));
		const result = await startPasskeyLogin();
		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Failed to start passkey login');
		expect(toFormErrors(result)?.form).not.toContain('Internal details');
	});
});

describe('finishPasskeyLogin', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
		vi.mocked(loadSessionFromRequest).mockResolvedValue({ challenge: 'stored-challenge' } as any);
		vi.mocked(saveSession).mockResolvedValue(undefined as any);
		vi.mocked(getCredentialById).mockResolvedValue(mockCredential as any);
		vi.mocked(verifyAuthenticationResponse).mockResolvedValue(mockVerification as any);
		vi.mocked(updateCredentialCounter).mockResolvedValue(undefined as any);
		vi.mocked(getUserById).mockResolvedValue(mockUser as any);
	});

	// The challenge links Phase 1 (start) to Phase 2 (finish). Without it the server has no
	// way to confirm that the signed response belongs to this ceremony rather than being replayed.
	it('returns an error when no challenge is in the session', async () => {
		vi.mocked(loadSessionFromRequest).mockResolvedValue(null as any);
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toContain('challenge');
	});

	it('returns an error when the session challenge has been cleared', async () => {
		vi.mocked(loadSessionFromRequest).mockResolvedValue({ challenge: null } as any);
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).not.toHaveProperty('data');
	});

	// login.id is the credential ID chosen by the authenticator. The server looks up its
	// stored public key to verify the signature — if there's no matching record this device
	// was never registered on this server.
	// getCredentialById throws (never returns null) so this is handled by an inner try/catch
	// that returns a 400, distinguishing it from unexpected 500 errors from the outer catch.
	it('returns an error when getCredentialById throws', async () => {
		vi.mocked(getCredentialById).mockRejectedValue(new Error('getCredentialById: matchedCredentials length is 0'));
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Credential not found');
	});

	it('hides credential lookup error details in production', async () => {
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
		vi.mocked(getCredentialById).mockRejectedValue(new Error('getCredentialById: matchedCredentials length is 0'));
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Credential not found');
	});

	// verifyAuthenticationResponse cryptographically verifies the authenticator's signature
	// against the stored public key. It also checks the challenge, origin, and rpID match
	// what the server expects. The library throws on failure rather than returning verified: false.
	it('returns an error when verification fails', async () => {
		vi.mocked(verifyAuthenticationResponse).mockRejectedValue(new Error('Signature check failed'));
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Failed to verify authentication response');
	});

	it('hides verification error details in production', async () => {
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
		vi.mocked(verifyAuthenticationResponse).mockRejectedValue(new Error('Signature check failed'));
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Failed to verify authentication response');
		expect(toFormErrors(result)?.form).not.toContain('Signature check failed');
	});

	it('passes the stored public key and counter to verifyAuthenticationResponse', async () => {
		await finishPasskeyLogin(mockLogin as any);
		expect(verifyAuthenticationResponse).toHaveBeenCalledWith(
			expect.objectContaining({
				credential: expect.objectContaining({
					id: mockCredential.credentialId,
					counter: mockCredential.counter,
				}),
			}),
		);
	});

	// The counter increments with each use. The server updates it after a successful login
	// so it can detect if the counter ever goes backwards — a sign the authenticator was cloned.
	it('updates the credential counter after successful verification', async () => {
		await finishPasskeyLogin(mockLogin as any);
		expect(updateCredentialCounter).toHaveBeenCalledWith(
			mockLogin.id,
			mockVerification.authenticationInfo.newCounter,
			expect.any(String),
			expect.anything(),
		);
	});

	// getUserById throws (never returns null), caught by the outer try/catch.
	// Unlike getCredentialById it does not have its own inner catch, so it returns a generic error.
	it('returns an error when getUserById throws', async () => {
		vi.mocked(getUserById).mockRejectedValue(new Error('getUserById: matchedUsers length is 0'));
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).not.toHaveProperty('data');
	});

	// Saving userId establishes the session — subsequent requests will see ctx.user set.
	// Clearing challenge simultaneously makes it single-use.
	it('saves the userId to the session and clears the challenge on success', async () => {
		await finishPasskeyLogin(mockLogin as any);
		expect(saveSession).toHaveBeenCalledWith(expect.anything(), expect.anything(), null, expect.anything(), {
			userId: 'user-id',
			challenge: null,
		});
	});

	it('returns success when all steps complete', async () => {
		const result = await finishPasskeyLogin(mockLogin as any);
		expect(result).toHaveProperty('data');
		if (!('data' in result)) return;
		expect(result.data).toBe(true);
	});
});

describe('analytics tracking', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
	});

	describe('startPasskeyLogin', () => {
		beforeEach(() => {
			vi.mocked(generateAuthenticationOptions).mockResolvedValue(mockOptions as any);
			vi.mocked(saveSession).mockResolvedValue(undefined as any);
		});

		it('tracks a successful start attempt', async () => {
			await startPasskeyLogin();

			expect(trackLoginAttempt).toHaveBeenCalledWith({ type: 'PASSKEY', stage: 'START', success: true });
		});

		it('tracks a failed start attempt', async () => {
			vi.mocked(generateAuthenticationOptions).mockRejectedValue(new Error('WebAuthn error'));

			await startPasskeyLogin();

			expect(trackLoginAttempt).toHaveBeenCalledWith({ type: 'PASSKEY', stage: 'START', success: false });
		});
	});

	describe('finishPasskeyLogin', () => {
		beforeEach(() => {
			vi.mocked(loadSessionFromRequest).mockResolvedValue({ challenge: 'stored-challenge' } as any);
			vi.mocked(saveSession).mockResolvedValue(undefined as any);
			vi.mocked(getCredentialById).mockResolvedValue(mockCredential as any);
			vi.mocked(verifyAuthenticationResponse).mockResolvedValue(mockVerification as any);
			vi.mocked(updateCredentialCounter).mockResolvedValue(undefined as any);
			vi.mocked(getUserById).mockResolvedValue(mockUser as any);
		});

		it('tracks a failed attempt when no challenge is in the session', async () => {
			vi.mocked(loadSessionFromRequest).mockResolvedValue(null as any);

			await finishPasskeyLogin(mockLogin as any);

			expect(trackLoginAttempt).toHaveBeenCalledWith({ type: 'PASSKEY', stage: 'FINISH', success: false });
		});

		it('tracks a failed attempt when credential is not found', async () => {
			vi.mocked(getCredentialById).mockRejectedValue(new Error('not found'));

			await finishPasskeyLogin(mockLogin as any);

			expect(trackLoginAttempt).toHaveBeenCalledWith({ type: 'PASSKEY', stage: 'FINISH', success: false });
		});

		it('tracks a failed attempt when verification fails', async () => {
			vi.mocked(verifyAuthenticationResponse).mockResolvedValue({ verified: false } as any);

			await finishPasskeyLogin(mockLogin as any);

			expect(trackLoginAttempt).toHaveBeenCalledWith({ type: 'PASSKEY', stage: 'FINISH', success: false });
		});

		it('tracks a successful login with the userId', async () => {
			await finishPasskeyLogin(mockLogin as any);

			expect(trackLoginAttempt).toHaveBeenCalledWith({
				type: 'PASSKEY',
				stage: 'FINISH',
				success: true,
				userId: 'user-id',
			});
		});

		it('tracks a failed attempt when an unexpected error occurs', async () => {
			vi.mocked(getUserById).mockRejectedValue(new Error('unexpected'));

			await finishPasskeyLogin(mockLogin as any);

			expect(trackLoginAttempt).toHaveBeenCalledWith({ type: 'PASSKEY', stage: 'FINISH', success: false });
		});
	});
});
