import { Link, type LinkItem } from '@kad-products/sofrito';
import type { Permission } from '@/types';
import styleClasses from './rz-left-nav.module.css';

export default function RzLeftNav({
	navItems,
	userPermissions,
}: {
	navItems: LinkItem[];
	userPermissions: Permission[];
}): React.ReactNode {
	return (
		<nav className={styleClasses.hvstLeftNav}>
			<ul>
				{navItems.map(item => {
					const { key, ...other } = item;
					return (
						<li key={item.href}>
							<Link userPermissions={userPermissions} {...other} />
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
