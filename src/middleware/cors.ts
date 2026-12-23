import { createCorsMiddleware } from '@kad-products/shed/middleware';

export default createCorsMiddleware({
	'/api/recipes/imports/scrapes': ['POST'],
});
