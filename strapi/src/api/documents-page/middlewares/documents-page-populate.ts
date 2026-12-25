/**
 * `jobs-page-populate` middleware
 */


const populate = {
  populate: {
    document_groups: {
      populate: {
        documents: {
            populate: {
                file: {
                    fields: ['url','ext']
                }
            }
        }
      }
    },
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
