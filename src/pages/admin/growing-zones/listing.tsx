import { Table, type TableColumn } from '@kad-products/sofrito';
import type { RequestInfo } from 'rwsdk/worker';
import { RzLink } from '@/components/design-system';
import AdminLayout from '@/layouts/admin';
import { getGrowingZones } from '@/repositories';

const columns: TableColumn[] = [
	{ key: 'code', label: 'Code' },
	{ key: 'name', label: 'Name' },
	{ key: 'createdAt', label: 'Created' },
	{
		key: 'actions',
		label: '',
		actions: [
			{ actionKey: 'edit-link', type: 'link', hrefProp: 'editUrl', label: 'Edit', requiredPermission: 'growing-zones:update' },
			{
				actionKey: 'drilldown-link',
				type: 'link',
				hrefProp: 'seasonsUrl',
				label: 'Ingredient Seasons',
				requiredPermission: 'seasons:read',
			},
		],
	},
];

export default async function Pages__admin__growing_zones__listing({ ctx }: RequestInfo): Promise<React.JSX.Element> {
	const growingZones = await getGrowingZones(ctx.logger);
	const rows = growingZones.map(gz => ({
		...gz,
		editUrl: `/admin/growing-zones/${gz.id}/edit`,
		seasonsUrl: `/admin/growing-zones/${gz.id}/seasons`,
	}));

	return (
		<AdminLayout ctx={ctx} currentBasePage="growing-zones" pageTitle="Growing Zones">
			<RzLink
				userPermissions={ctx.permissions}
				requiredPermission="growing-zones:create"
				label="New Growing Zone"
				href="/admin/growing-zones/new"
			/>
			<Table userPermissions={ctx.permissions} columns={columns} data={rows} />
		</AdminLayout>
	);
}
