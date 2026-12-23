import { Link } from '@kad-products/sofrito';
import type { RequestInfo } from 'rwsdk/worker';
import RecipeScrapesTable from '@/components/tables/RecipeScrapesTable';
import AppLayout from '@/layouts/app';
import { getRecipeScrapesByUserId } from '@/repositories';

export default async function Pages__recipes__scrapes__listing({ ctx }: RequestInfo): Promise<React.JSX.Element> {
	const userId = ctx.user?.id;
	const recipeScrapes = userId ? await getRecipeScrapesByUserId(userId, ctx.logger) : [];
	return (
		<AppLayout currentBasePage="recipes" pageTitle="Recipes" ctx={ctx} leftNav="recipes">
			<Link
				userPermissions={ctx.permissions}
				requiredPermission="profile:read"
				label="Setup / View Bookmarklet"
				href="/profile/scrape-bookmarklet"
			/>
			<RecipeScrapesTable recipeScrapes={recipeScrapes} userPermissions={ctx.permissions} />
		</AppLayout>
	);
}
