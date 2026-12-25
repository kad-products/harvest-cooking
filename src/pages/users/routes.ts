import { route } from 'rwsdk/router';
import { requirePermissions } from '@/interrupters';
import Pages__users__register from './register';

export default {
	app: [route('/register', [requirePermissions('users:register'), Pages__users__register])],
};
