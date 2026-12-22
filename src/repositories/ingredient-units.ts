import type { Logger } from '@kad-products/shed/logger';
import { isNull } from 'drizzle-orm';
import db from '@/db';
import { ingredientUnits } from '@/models';
import type { IngredientUnitDBRead } from '@/types';

export async function getUnits(logger: Logger): Promise<IngredientUnitDBRead[]> {
	logger.debug('Fetching all ingredient units');
	const units = await db.select().from(ingredientUnits).where(isNull(ingredientUnits.deletedAt));
	logger.debug(`Fetched ${units.length} ingredient units`);
	return units;
}
