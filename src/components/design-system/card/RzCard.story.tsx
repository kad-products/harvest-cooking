import RzCard from './RzCard';

export const WithTitleAndActions = (): React.ReactNode => (
	<RzCard
		userPermissions={['__controls:read']}
		title="Pasta Carbonara"
		actions={[
			{ href: '/recipes/1', label: 'View', requiredPermission: '__controls:read' },
			{ href: '/recipes/1/favorite', label: 'Favorite', requiredPermission: '__controls:read' },
		]}
	/>
);

export const WithTitleBodyAndActions = (): React.ReactNode => (
	<RzCard
		userPermissions={['__controls:read']}
		title="Pasta Carbonara"
		body="A classic Roman pasta dish with eggs, cheese, and guanciale."
		actions={[{ href: '/recipes/1', label: 'View', requiredPermission: '__controls:read' }]}
	/>
);

export const WithNoBody = (): React.ReactNode => <RzCard userPermissions={[]} title="Untitled Recipe" actions={[]} />;

export const WithMultipleActions = (): React.ReactNode => (
	<RzCard
		userPermissions={['__controls:read']}
		title="Pasta Carbonara"
		actions={[
			{ href: '/recipes/1', label: 'View', requiredPermission: '__controls:read' },
			{ href: '/recipes/1/edit', label: 'Edit', requiredPermission: '__controls:read' },
			{ href: '/recipes/1/favorite', label: 'Favorite', requiredPermission: '__controls:read' },
		]}
	/>
);
