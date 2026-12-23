'use server';
import { env } from 'cloudflare:workers';
import { loadSessionFromRequest, saveSession } from '@kad-products/shed/browser-sessions';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import {
	type AuthenticationResponseJSON,
	generateAuthenticationOptions,
	type VerifiedAuthenticationResponse,
	verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { requestInfo } from 'rwsdk/worker';
import { trackLoginAttempt } from '@/analytics';
import { getCredentialById, getUserById, updateCredentialCounter } from '@/repositories';
import type { CredentialDBRead, Session } from '@/types';
import { getWebAuthnConfig } from './webauthn';

// No serverAction() wrapper — these functions have no meaningful interruptors. See src/actions/readme.md.

export async function startPasskeyLogin(): Promise<ActionState<PublicKeyCredentialRequestOptionsJSON>> {
	try {
		const { rpID } = getWebAuthnConfig(requestInfo.request);
		const { ctx, request, response } = requestInfo;

		const options = await generateAuthenticationOptions({
			rpID,
			userVerification: 'preferred',
			allowCredentials: [],
		});

		await saveSession<Session>(env, request.url, ctx.session?.sessionId ?? null, response.headers, {
			challenge: options.challenge,
		});
		trackLoginAttempt({
			type: 'PASSKEY',
			stage: 'START',
			success: true,
		});
		return actionSuccess(options);
	} catch (err) {
		trackLoginAttempt({
			type: 'PASSKEY',
			stage: 'START',
			success: false,
		});

		return actionFailure(err, 'Failed to start passkey login', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}

export async function finishPasskeyLogin(login: AuthenticationResponseJSON): Promise<ActionState<boolean>> {
	try {
		const { ctx, request, response } = requestInfo;
		const { origin } = getWebAuthnConfig(requestInfo.request);

		const taskLogger = requestInfo.ctx.logger.child({ task: 'passkey-login' });
		taskLogger.debug('Passkey login attempt', { credentialId: login.id });

		const session = await loadSessionFromRequest<Session>(env, request, response.headers);
		const challenge = session?.challenge;

		if (!challenge) {
			trackLoginAttempt({
				type: 'PASSKEY',
				stage: 'FINISH',
				success: false,
			});

			return actionFailure([{ severity: 'error', message: 'No challenge found in session' }]);
		}

		let credential: CredentialDBRead;
		try {
			credential = await getCredentialById(login.id, taskLogger);

			taskLogger.debug('Credential found', { credentialId: credential.credentialId, userId: credential.userId });
		} catch (err) {
			trackLoginAttempt({
				type: 'PASSKEY',
				stage: 'FINISH',
				success: false,
			});
			return actionFailure(err, 'Credential not found', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
		}

		let verification: VerifiedAuthenticationResponse;
		try {
			verification = await verifyAuthenticationResponse({
				response: login,
				expectedChallenge: challenge,
				expectedOrigin: origin,
				expectedRPID: new URL(request.url).hostname,
				requireUserVerification: false,
				credential: {
					id: credential.credentialId,
					publicKey: credential.publicKey.slice(),
					counter: credential.counter,
				},
			});
			taskLogger.debug('Passkey verification result', { verified: verification.verified });
		} catch (err) {
			trackLoginAttempt({
				type: 'PASSKEY',
				stage: 'FINISH',
				success: false,
			});
			return actionFailure(err, 'Failed to verify authentication response', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
		}

		await updateCredentialCounter(
			login.id,
			verification.authenticationInfo.newCounter,
			credential.userId,
			requestInfo.ctx.logger,
		);

		const user = await getUserById(credential.userId, requestInfo.ctx.logger);

		taskLogger.debug('User resolved', { userId: user.id });

		await saveSession(env, request.url, ctx.session?.sessionId ?? null, response.headers, {
			userId: user.id,
			challenge: null,
		});

		trackLoginAttempt({
			type: 'PASSKEY',
			stage: 'FINISH',
			success: true,
			userId: user.id,
		});

		return actionSuccess(true);
	} catch (err) {
		trackLoginAttempt({
			type: 'PASSKEY',
			stage: 'FINISH',
			success: false,
		});
		return actionFailure(err, 'Failed to finish passkey login', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
