/**
 * `jobs-page-populate` middleware
 */

const populate = {
  populate: {
    teacher_groups: {
      populate: {
        teachers: {
          populate: {
            image: true,
          },
        },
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
