/**
 * `jobs-page-populate` middleware
 */

const populate = {
  sort: "createdAt:DESC",
  populate: {
    image: true,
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
