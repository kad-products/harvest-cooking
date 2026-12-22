'use client';
import { Table, type TableColumn } from '@kad-products/sofrito';
import type { Permission, RecipeScrapeDBRead } from '@/types';

export default function RecipeScrapesTable({
	recipeScrapes,
	userPermissions,
}: {
	recipeScrapes: RecipeScrapeDBRead[];
	userPermissions: Permission[];
}): React.ReactNode {
	const rows = recipeScrapes.map(u => ({ ...u, editUrl: `/recipes/scrapes/${u.id}` }));
	const recipeUploadColumns: TableColumn[] = [
		{ label: 'ID', key: 'id' },
		{ label: 'Filename', key: 'originalFilename' },
		{ label: 'MIME Type', key: 'mimeType' },
		{ label: 'File Size', key: 'fileSize' },
		{ label: 'Status', key: 'status' },
		{ label: 'Created At', key: 'createdAt' },
		{
			key: 'actions',
			label: 'Actions',
			actions: [
				{ actionKey: 'edit-link', type: 'link', hrefProp: 'editUrl', label: 'Edit', requiredPermission: 'recipes:scrape' },
			],
		},
	];

	return <Table columns={recipeUploadColumns} data={rows} userPermissions={userPermissions} rowIndex="id" />;
}
