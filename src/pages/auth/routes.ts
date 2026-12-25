import { route } from 'rwsdk/router';
import { requirePermissions } from '@/interrupters';
import Pages__auth__identify from './identify';
import Pages__auth__login from './login';
import Pages__auth__logout from './logout';

export default {
	app: [
		route('/identify', [requirePermissions('auth:login'), Pages__auth__identify]),
		route('/login', [requirePermissions('auth:login'), Pages__auth__login]),
		route('/logout', [Pages__auth__logout]),
	],
};
