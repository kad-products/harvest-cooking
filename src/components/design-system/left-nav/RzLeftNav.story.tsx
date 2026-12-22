import { navItems } from '@/data/navigation';
import RzLeftNav from './RzLeftNav';

export const WithSingleItem = (): React.ReactNode => (
	<RzLeftNav
		userPermissions={['__controls:read']}
		navItems={[{ href: '/foo/bar', label: 'My label', requiredPermission: '__controls:read' }]}
	/>
);

export const RecipesNavNoPermissions = (): React.ReactNode => <RzLeftNav userPermissions={[]} navItems={navItems.recipes} />;
