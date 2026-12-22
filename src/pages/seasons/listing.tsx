import { Card } from '@kad-products/sofrito';
import { Suspense } from 'react';
import type { RequestInfo } from 'rwsdk/worker';
import { RzLink } from '@/components/design-system';
import AppLayout from '@/layouts/app';
import { getSeasons } from '@/repositories';

export default async function Pages__seasons__listing({ ctx }: RequestInfo): Promise<React.JSX.Element> {
	const seasons = await getSeasons(ctx.logger);
	return (
		<AppLayout currentBasePage="seasons" pageTitle="Seasons" ctx={ctx}>
			<Suspense fallback={<div>Loading seasons...</div>}>
				<RzLink userPermissions={ctx.permissions} requiredPermission="seasons:create" label="New Season" href="/seasons/new" />
				<div className="seasons-listing">
					{seasons.map(s => {
						return (
							<Card
								key={s.id}
								title={s.name}
								userPermissions={ctx.permissions}
								actions={[
									{
										href: `/seasons/${s.id}`,
										label: `View`,
										requiredPermission: 'seasons:read',
									},
								]}
							>
								{null}
							</Card>
						);
					})}
				</div>
			</Suspense>
		</AppLayout>
	);
}
