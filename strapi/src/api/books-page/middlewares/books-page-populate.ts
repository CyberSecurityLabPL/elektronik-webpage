/**
 * `books-page-population` middleware
 */

const populate = {
  populate: {
    book_groups: {
      populate: {
        books: {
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
