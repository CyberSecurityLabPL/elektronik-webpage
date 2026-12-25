/**
 * `jobs-page-populate` middleware
 */

const populate = {
  populate: {
    parents: {
      populate: {
        image: true,
      },
    },
    seo: true,
  },
};

export default (config, { strapi }: { strapi: any }) => {
  return async (ctx, next) => {
    ctx.query = {
      ...populate,
      ...ctx.query,
    };

    await next();
  };
};
