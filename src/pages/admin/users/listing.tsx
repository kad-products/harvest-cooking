import { Table, type TableColumn } from '@kad-products/sofrito';
import type { RequestInfo } from 'rwsdk/worker';
import AdminLayout from '@/layouts/admin';
import { getUsers } from '@/repositories';

const columns: TableColumn[] = [
	{ key: 'username', label: 'Username' },
	{ key: 'role', label: 'Role' },
	{ key: 'createdAt', label: 'Created' },
	{
		key: 'actions',
		label: '',
		actions: [{ actionKey: 'edit-link', type: 'link', hrefProp: 'editUrl', label: 'Edit', requiredPermission: 'users:update' }],
	},
];

export default async function Pages__admin__users__listing({ ctx }: RequestInfo): Promise<React.JSX.Element> {
	const users = await getUsers(ctx.logger);
	const rows = users.map(u => ({ ...u, editUrl: `/admin/users/${u.id}/edit` }));

	return (
		<AdminLayout ctx={ctx} currentBasePage="users" pageTitle="Users">
			<Table userPermissions={ctx.permissions} columns={columns} data={rows} />
		</AdminLayout>
	);
}
