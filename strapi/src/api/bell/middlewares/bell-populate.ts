/**
 * `bell-populate` middleware
 */


const populate = {
  populate: {
    lessons: true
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
