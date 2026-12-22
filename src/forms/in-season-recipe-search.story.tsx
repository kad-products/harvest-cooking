import InSeasonRecipeSearchForm from './in-season-recipe-search';

export const WithGrowingZones = (): React.ReactNode => (
	<InSeasonRecipeSearchForm
		growingZoneOptions={[{ value: '550e8400-e29b-41d4-a716-446655440000', label: 'Minneapolis' }]}
		monthOptions={[{ value: '7', label: 'July' }]}
		setResults={(): void => {}}
	/>
);
