export default (config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: {
      ...config.resolve?.alias,
      "@": "/src",
    },
  },
  server: {
    ...config.server,
    allowedHosts: ["api.elektronik.zgora.pl"],
  },
});
