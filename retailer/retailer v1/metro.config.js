const { getDefaultConfig } = require('expo/metro-config');
const http = require('node:http');
const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => {
    if (!/^\/api\/gurgaon\/(catalog|orders)(?:\?|$)/.test(req.url)) return next(req,res,done);
    const upstream = http.request({hostname:'127.0.0.1', port:8081, path:req.url, method:req.method, headers:req.headers}, reply => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    });
    upstream.on('error', () => {
      if (res.headersSent) return res.destroy();
      res.writeHead(502, {'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify({error:'Start the Mandi server on port 8081 to load the shop.'}));
    });
    req.pipe(upstream);
  };
};
module.exports = config;
