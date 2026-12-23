'use server';
import { env } from 'cloudflare:workers';
import { loadSessionFromRequest, saveSession } from '@kad-products/shed/browser-sessions';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { generateRegistrationOptions, type RegistrationResponseJSON, verifyRegistrationResponse } from '@simplewebauthn/server';
import { requestInfo } from 'rwsdk/worker';
import { UAParser as uap } from 'ua-parser-js';
import { createCredential, createUser } from '@/repositories';
import { usersSchemas } from '@/schemas';
import type { Session } from '@/types';
import { getWebAuthnConfig } from './webauthn';

// No serverAction() wrapper — these functions have no meaningful interruptors. See src/actions/readme.md.

export async function startPasskeyRegistration(username: string): Promise<ActionState<PublicKeyCredentialCreationOptionsJSON>> {
	requestInfo.ctx.logger.warn(`Starting passkey registration for username: ${username}`);

	const parsed = usersSchemas.form.safeParse({ username });
	if (!parsed.success) {
		return actionFailure(parsed.error, 'Validation failed', false);
	}

	try {
		const { rpName, rpID } = getWebAuthnConfig(requestInfo.request);
		const { ctx, response, request } = requestInfo;

		const options = await generateRegistrationOptions({
			rpName,
			rpID,
			userName: parsed.data.username,
			authenticatorSelection: {
				// Require the authenticator to store the credential, enabling a username-less login experience
				residentKey: 'required',
				// Prefer user verification (biometric, PIN, etc.), but allow authentication even if it's not available
				userVerification: 'preferred',
			},
		});

		await saveSession<Session>(env, request.url, ctx.session?.sessionId ?? null, response.headers, {
			challenge: options.challenge,
		});

		return actionSuccess(options);
	} catch (err) {
		return actionFailure(err, 'Failed to start passkey registration', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}

export async function finishPasskeyRegistration(
	username: string,
	registration: RegistrationResponseJSON,
): Promise<ActionState<boolean>> {
	const { ctx, request, response } = requestInfo;
	const { origin } = getWebAuthnConfig(requestInfo.request);

	const session = await loadSessionFromRequest<Session>(env, request, response.headers);
	const challenge = session?.challenge;

	if (!challenge) {
		return actionFailure([{ severity: 'error', message: 'No challenge found in session' }]);
	}

	const verification = await verifyRegistrationResponse({
		response: registration,
		expectedChallenge: challenge,
		expectedOrigin: origin,
		expectedRPID: new URL(request.url).hostname,
	});

	if (!verification.verified || !verification.registrationInfo) {
		return actionFailure([{ severity: 'error', message: 'Invalid passkey registration' }]);
	}

	await saveSession(env, request.url, ctx.session?.sessionId ?? null, response.headers, { challenge: null });

	const userParsed = usersSchemas.form.safeParse({ username });
	if (!userParsed.success) {
		return actionFailure(userParsed.error, 'Validation failed', false);
	}

	const user = await createUser(userParsed.data.username, null, requestInfo.ctx.logger);

	await createCredential(
		{
			userId: user.id,
			credentialId: verification.registrationInfo.credential.id,
			publicKey: verification.registrationInfo.credential.publicKey,
			counter: verification.registrationInfo.credential.counter,
			name: deviceNameFromUA(request.headers.get('User-Agent') || ''),
		},
		user.id,
		requestInfo.ctx.logger,
	);

	return actionSuccess(true);
}

function deviceNameFromUA(uaString: string): string {
	const ua = new uap(uaString);
	const device = ua.getDevice();
	const os = ua.getOS();
	const browser = ua.getBrowser();

	const nameParts = [];

	if (device.vendor && device.model) {
		nameParts.push(`${device.vendor} ${device.model}`);
	} else if (device.model) {
		nameParts.push(device.model);
	}

	if (os.name && os.version) {
		nameParts.push(`${os.name} ${os.version}`);
	} else if (os.name) {
		nameParts.push(os.name);
	}

	if (browser.name && browser.version) {
		nameParts.push(`${browser.name} ${browser.version}`);
	} else if (browser.name) {
		nameParts.push(browser.name);
	}

	return nameParts.join(' | ') || 'Unknown Device';
}
