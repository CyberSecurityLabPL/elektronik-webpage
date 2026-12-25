const READ_ACTIONS = ["findOne", "findFirst", "findMany", "count"];

export default {
  register({ strapi }) {
    // Strapi oddaje szkice każdemu, kto doda do adresu `?status=draft`.
    // Przez API widzi je tylko klient z tokenem, reszta dostaje opublikowane.
    strapi.documents.use((context, next) => {
      const state = strapi.requestContext.get()?.state;

      if (
        state?.route?.info?.type === "content-api" &&
        state.auth?.strategy?.name !== "content-api-token" &&
        READ_ACTIONS.includes(context.action)
      ) {
        context.params = { ...context.params, status: "published" };
      }

      return next();
    });
  },
};
