/**
 * `substitutions-page-populate` middleware
 */


const populate = {
  populate: {
    seo: true
  }
}

export default (config, { strapi }: { strapi: any }) => {
  return async (ctx, next) => {
    ctx.query = {
    	...populate,
	...ctx.query
    }

    await next();
  };
};
