/**
 * `jobs-page-populate` middleware
 */

const populate = {
  populate: {
    image: true,
    createdBy: true,
    updatedBy: true,
    seo: {
      populate: {
        metaImage: true,
      },
    },
    redirect: true,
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
