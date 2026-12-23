import type { ActionState } from '@kad-products/shed/response';
import type { InSeasonRecipeSearchFormInput, RecipeDBRead } from '@/types';

export const submitRecipeSearch = async (_formData: InSeasonRecipeSearchFormInput): Promise<ActionState<RecipeDBRead[]>> => {
	return { data: [] };
};
