/**
 * `navigation-populate` middleware
 */


const populate = {
  populate: {
    logo: {
      fields: ["url"]
    },
    timetable: true,
    gradebook: true,
    link_groups: {
      populate: {
        links: true
      }
    }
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
