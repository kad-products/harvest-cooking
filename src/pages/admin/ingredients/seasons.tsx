import { Table, type TableColumn } from '@kad-products/sofrito';
import type { RequestInfo } from 'rwsdk/worker';
import { RzPopMenu } from '@/components/design-system';
import { monthOptions } from '@/data/months';
import IngredientSeasonForm from '@/forms/ingredient-season';
import AdminLayout from '@/layouts/admin';
import { getGrowingZones, getIngredientById } from '@/repositories';

const columns: TableColumn[] = [
	{ key: 'growingZoneId', label: 'Growing Zone Id' },
	{ key: 'startMonth', label: 'Start Month' },
	{ key: 'endMonth', label: 'End Month' },
	{ key: 'lastVerifiedAt', label: 'Last Verified' },
	{
		key: 'actions',
		label: '',
		actions: [
			{
				actionKey: 'verify-link',
				type: 'link',
				hrefProp: 'verifyUrl',
				label: 'Verify',
				requiredPermission: 'verifications:read',
			},
		],
	},
];

export default async function Pages__admin__ingredients__seasons({ ctx, params }: RequestInfo): Promise<React.JSX.Element> {
	const ingredient = await getIngredientById(params.ingredientId, ctx.logger);
	const rows = ingredient.seasons.map(s => ({
		...s,
		verifyUrl: `/admin/ingredients/${s.ingredientId}/seasons/${s.id}/verify`,
	}));
	const growingZones = await getGrowingZones(ctx.logger);
	const growingZoneOptions = growingZones.map(gz => ({ value: gz.id, label: gz.name }));
	return (
		<AdminLayout ctx={ctx} currentBasePage="ingredients" pageTitle={`Seasons for ${ingredient.name}`}>
			<RzPopMenu
				userPermissions={ctx.permissions}
				items={[
					{
						requiredPermission: 'ingredients:read',
						label: 'Listing',
						href: `/admin/ingredients`,
					},
					{
						requiredPermission: 'ingredients:update',
						label: 'Edit',
						href: `/admin/ingredients/${ingredient.id}/edit`,
					},
					{
						requiredPermission: 'verifications:read',
						label: 'Verify',
						href: `/admin/ingredients/${ingredient.id}/verify`,
					},
				]}
			/>
			<Table userPermissions={ctx.permissions} columns={columns} data={rows} />
			<IngredientSeasonForm ingredientId={ingredient.id} growingZoneOptions={growingZoneOptions} monthOptions={monthOptions} />
		</AdminLayout>
	);
}
