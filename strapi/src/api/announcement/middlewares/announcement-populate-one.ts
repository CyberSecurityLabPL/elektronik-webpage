/**
 * `announcement-populate-one` middleware
 */


const populate = {
  populate: {
    image: true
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
