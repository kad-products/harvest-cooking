'use client';
import { Table, type TableColumn } from '@kad-products/sofrito';
import type { Permission, RecipeUploadDBRead } from '@/types';

export default function RecipeUploadsTable({
	recipeUploads,
	userPermissions,
}: {
	recipeUploads: RecipeUploadDBRead[];
	userPermissions: Permission[];
}): React.ReactNode {
	const rows = recipeUploads.map(u => ({ ...u, editUrl: `/recipes/uploads/${u.id}` }));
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
				{ actionKey: 'edit-link', type: 'link', hrefProp: 'editUrl', label: 'Edit', requiredPermission: 'recipes:upload' },
			],
		},
	];

	return <Table columns={recipeUploadColumns} userPermissions={userPermissions} data={rows} rowIndex="id" />;
}
