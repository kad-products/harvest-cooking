import { Avatar, PopMenu } from '@kad-products/sofrito';
import { getNavItems } from '@/data/navigation';
import type { Permission, UserDBRead } from '@/types';
import AddMenu from './add-menu';
import stylesUrl from './floating-nav.less?url';

export default function FloatingNav({ userPerms, user }: { userPerms: Permission[]; user?: UserDBRead }): React.ReactNode {
	const userNavItems = getNavItems('user', userPerms);
	return (
		<>
			<link rel="stylesheet" href={stylesUrl} precedence="component" />
			<nav className="floating-nav">
				<AddMenu />
				<PopMenu items={userNavItems} userPermissions={userPerms} icon={<Avatar user={user} />} />
			</nav>
		</>
	);
}
