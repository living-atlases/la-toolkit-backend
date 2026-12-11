const {terminalTarget, proxyHttp, proxyUpgrade} = require('../../libs/ttyd-proxy.js');

// The terminals through the backend's port (see api/libs/ttyd-proxy.js).
module.exports = function ttydProxy(sails) {
  const target = (url) =>
    terminalTarget(url, sails.config.ttydMinPort, sails.config.ttydMaxPort);
  return {
    routes: {
      before: {
        '/ttyd*': function (req, res, next) {
          const t = target(req.url);
          return t ? proxyHttp(req, res, t) : next();
        },
      },
    },
    initialize: function (done) {
      sails.on('lifted', () => {
        const server = sails.hooks.http && sails.hooks.http.server;
        if (!server) {
          return;
        }
        // Before socket.io's own listener, which only takes /socket.io.
        server.prependListener('upgrade', (req, socket, head) => {
          const t = target(req.url);
          if (t && !t.redirect) {
            proxyUpgrade(req, socket, head, t);
          }
        });
      });
      return done();
    },
  };
};
