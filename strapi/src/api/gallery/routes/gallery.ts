/**
 * gallery router
 */

export default {
  routes: [
    {
      method: 'GET',
      path: '/gallery',
      handler: 'gallery.find',
      config: {
        auth: false,
      },
    },
  ],
};
