import type { Permission, RzLink as RzLinkType } from '@/types';
import RzLink from '../link/RzLink';
import styleClasses from './rz-card.module.css';

export default function RzCard({
	title,
	body,
	actions,
	userPermissions,
}: {
	title: string;
	body?: string | React.ReactNode;
	actions: RzLinkType[];
	userPermissions: Permission[];
}): React.ReactNode {
	return (
		<div className={styleClasses.hvstCard}>
			<div className={styleClasses.hvstCardTitle}>{title}</div>
			{body && <div className={styleClasses.hvstCardBody}>{body}</div>}
			<div className={styleClasses.hvstCardActions}>
				{actions.map(a => {
					return <RzLink key={a.href} userPermissions={userPermissions} {...a} />;
				})}
			</div>
		</div>
	);
}
