import { defineRelations } from 'drizzle-orm';
import { apiKeys } from './api-keys';
import { credentials } from './credentials';
import { growingZones } from './growing-zones';
import { imageTypes } from './image-types';
import { images } from './images';
import { ingredientSeasons } from './ingredient-seasons';
import { ingredientUnits } from './ingredient-units';
import { ingredients } from './ingredients';
import { recipeCookingMethods } from './recipe-cooking-methods';
import { recipeIngredients } from './recipe-ingredients';
import { recipeInstructions } from './recipe-instructions';
import { recipeScrapeAttempts } from './recipe-scrape-attempts';
import { recipeScrapes } from './recipe-scrapes';
import { recipeSections } from './recipe-sections';
import { recipeUploads } from './recipe-uploads';
import { recipes } from './recipes';
import { seasonalIngredients } from './seasonal-ingredients';
import { seasons } from './seasons';
import { users } from './users';
import { verifications } from './verifications';

export default defineRelations(
	{
		apiKeys,
		credentials,
		growingZones,
		imageTypes,
		images,
		ingredientSeasons,
		ingredientUnits,
		ingredients,
		recipeCookingMethods,
		recipeIngredients,
		recipeInstructions,
		recipeScrapeAttempts,
		recipeScrapes,
		recipeSections,
		recipeUploads,
		recipes,
		seasonalIngredients,
		seasons,
		users,
		verifications,
	},
	r => ({
		apiKeys: {
			user: r.one.users({
				from: r.apiKeys.userId,
				to: r.users.id,
				optional: false,
			}),
		},
		credentials: {
			user: r.one.users({
				from: r.credentials.userId,
				to: r.users.id,
				optional: false,
			}),
		},
		growingZones: {
			creator: r.one.users({
				from: r.growingZones.createdBy,
				to: r.users.id,
				optional: false,
			}),
			seasons: r.many.ingredientSeasons({
				from: r.growingZones.id,
				to: r.ingredientSeasons.growingZoneId,
			}),
		},
		imageTypes: {
			creator: r.one.users({
				from: r.imageTypes.createdBy,
				to: r.users.id,
				optional: false,
			}),
			images: r.many.images({
				from: r.imageTypes.id,
				to: r.images.imageTypeId,
			}),
		},
		images: {
			creator: r.one.users({
				from: r.images.createdBy,
				to: r.users.id,
				optional: false,
			}),
			imageType: r.one.imageTypes({
				from: r.images.imageTypeId,
				to: r.imageTypes.id,
				optional: false,
			}),
		},
		ingredientSeasons: {
			creator: r.one.users({
				from: r.ingredientSeasons.createdBy,
				to: r.users.id,
				optional: false,
			}),
			growingZone: r.one.growingZones({
				from: r.ingredientSeasons.growingZoneId,
				to: r.growingZones.id,
				optional: false,
			}),
			ingredient: r.one.ingredients({
				from: r.ingredientSeasons.ingredientId,
				to: r.ingredients.id,
				optional: false,
			}),
			verifications: r.many.verifications({
				from: r.ingredientSeasons.id,
				to: r.verifications.ingredientSeasonId,
			}),
		},
		ingredientUnits: {
			creator: r.one.users({
				from: r.ingredientUnits.createdBy,
				to: r.users.id,
				optional: false,
			}),
			recipeIngredients: r.many.recipeIngredients({
				from: r.ingredientUnits.id,
				to: r.recipeIngredients.unitId,
			}),
		},
		ingredients: {
			creator: r.one.users({
				from: r.ingredients.createdBy,
				to: r.users.id,
				optional: false,
			}),
			recipeIngredients: r.many.recipeIngredients({
				from: r.ingredients.id,
				to: r.recipeIngredients.ingredientId,
			}),
			seasons: r.many.ingredientSeasons({
				from: r.ingredients.id,
				to: r.ingredientSeasons.ingredientId,
			}),
			verifications: r.many.verifications({
				from: r.ingredients.id,
				to: r.verifications.ingredientId,
			}),
		},
		recipeCookingMethods: {
			creator: r.one.users({
				from: r.recipeCookingMethods.createdBy,
				to: r.users.id,
				optional: false,
			}),
			instructions: r.many.recipeInstructions({
				from: r.recipeCookingMethods.id,
				to: r.recipeInstructions.recipeCookingMethodId,
			}),
			section: r.one.recipeSections({
				from: r.recipeCookingMethods.recipeSectionId,
				to: r.recipeSections.id,
				optional: false,
			}),
		},
		recipeIngredients: {
			creator: r.one.users({
				from: r.recipeIngredients.createdBy,
				to: r.users.id,
				optional: false,
			}),
			ingredient: r.one.ingredients({
				from: r.recipeIngredients.ingredientId,
				to: r.ingredients.id,
				optional: true,
			}),
			section: r.one.recipeSections({
				from: r.recipeIngredients.recipeSectionId,
				to: r.recipeSections.id,
				optional: false,
			}),
			unit: r.one.ingredientUnits({
				from: r.recipeIngredients.unitId,
				to: r.ingredientUnits.id,
				optional: true,
			}),
		},
		recipeInstructions: {
			cookingMethod: r.one.recipeCookingMethods({
				from: r.recipeInstructions.recipeCookingMethodId,
				to: r.recipeCookingMethods.id,
				optional: false,
			}),
			creator: r.one.users({
				from: r.recipeInstructions.createdBy,
				to: r.users.id,
				optional: false,
			}),
		},
		recipeScrapeAttempts: {
			creator: r.one.users({
				from: r.recipeScrapeAttempts.createdBy,
				to: r.users.id,
				optional: false,
			}),
			scrape: r.one.recipeScrapes({
				from: r.recipeScrapeAttempts.recipeScrapeId,
				to: r.recipeScrapes.id,
				optional: false,
			}),
		},
		recipeScrapes: {
			creator: r.one.users({
				from: r.recipeScrapes.createdBy,
				to: r.users.id,
				optional: false,
			}),
			recipe: r.one.recipes({
				from: r.recipeScrapes.recipeId,
				to: r.recipes.id,
				optional: true,
			}),
			user: r.one.users({
				from: r.recipeScrapes.userId,
				to: r.users.id,
				optional: false,
			}),
		},
		recipeSections: {
			cookingMethods: r.many.recipeCookingMethods({
				from: r.recipeSections.id,
				to: r.recipeCookingMethods.recipeSectionId,
			}),
			creator: r.one.users({
				from: r.recipeSections.createdBy,
				to: r.users.id,
				optional: false,
			}),
			ingredients: r.many.recipeIngredients({
				from: r.recipeSections.id,
				to: r.recipeIngredients.recipeSectionId,
			}),
			recipe: r.one.recipes({
				from: r.recipeSections.recipeId,
				to: r.recipes.id,
				optional: false,
			}),
		},
		recipeUploads: {
			creator: r.one.users({
				from: r.recipeUploads.createdBy,
				to: r.users.id,
				optional: false,
			}),
			user: r.one.users({
				from: r.recipeUploads.userId,
				to: r.users.id,
				optional: false,
			}),
		},
		recipes: {
			author: r.one.users({
				from: r.recipes.authorId,
				to: r.users.id,
				optional: false,
			}),
			coverImage: r.one.images({
				from: r.recipes.coverImageId,
				to: r.images.id,
				optional: true,
			}),
			creator: r.one.users({
				from: r.recipes.createdBy,
				to: r.users.id,
				optional: false,
			}),
			sections: r.many.recipeSections({
				from: r.recipes.id,
				to: r.recipeSections.recipeId,
			}),
		},
		seasonalIngredients: {
			creator: r.one.users({
				from: r.seasonalIngredients.createdBy,
				to: r.users.id,
				optional: false,
			}),
			ingredient: r.one.ingredients({
				from: r.seasonalIngredients.ingredientId,
				to: r.ingredients.id,
				optional: false,
			}),
			season: r.one.seasons({
				from: r.seasonalIngredients.seasonId,
				to: r.seasons.id,
				optional: false,
			}),
		},
		seasons: {
			creator: r.one.users({
				from: r.seasons.createdBy,
				to: r.users.id,
				optional: false,
			}),
			seasonalIngredients: r.many.seasonalIngredients({
				from: r.seasons.id,
				to: r.seasonalIngredients.seasonId,
			}),
		},
		users: {
			apiKeys: r.many.apiKeys({
				from: r.users.id,
				to: r.apiKeys.userId,
				where: {
					deletedAt: { isNull: true },
				},
			}),
			credentials: r.many.credentials({
				from: r.users.id,
				to: r.credentials.userId,
				where: {
					deletedAt: { isNull: true },
				},
			}),
		},
		verifications: {
			creator: r.one.users({
				from: r.verifications.createdBy,
				to: r.users.id,
				optional: false,
			}),
			ingredient: r.one.ingredients({
				from: r.verifications.ingredientId,
				to: r.ingredients.id,
				optional: true,
			}),
			ingredientSeason: r.one.ingredientSeasons({
				from: r.verifications.ingredientSeasonId,
				to: r.ingredientSeasons.id,
				optional: true,
			}),
		},
	}),
);
