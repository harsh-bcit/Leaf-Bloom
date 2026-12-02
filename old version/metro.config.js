const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => {
    if (!/^\/api\/gurgaon(?:[/?]|$)/.test(req.url)) return next(req, res, done);
    import('./gurgaon-api.mjs').then(({ gurgaonApi }) => gurgaonApi(req, res)).catch(done);
  };
};
module.exports = config;
