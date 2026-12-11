const http = require('http');
const net = require('net');

// The terminals (ttyd) go through the backend's own port: /ttyd<port>/... is
// passed to the ttyd listening on 127.0.0.1:<port>. With this the toolkit
// needs a single published port, and whatever guards it (a tunnel, a proxy
// with a login) guards the terminals too. Only ports of the terminals' range
// are proxied, so the path cannot reach anything else on the machine.

const pattern = /^\/ttyd(\d{1,5})([/?][^]*)?$/;

// {port, path} for a terminal url, `null` for anything else. path keeps the
// query; a bare /ttyd<port> has `redirect`, as ttyd's page needs the slash to
// find its token and websocket.
const terminalTarget = (url, minPort, maxPort) => {
  const m = pattern.exec(url || '');
  if (!m) {
    return null;
  }
  const port = parseInt(m[1], 10);
  if (port < minPort || port > maxPort) {
    return null;
  }
  if (m[2] == null || m[2].startsWith('?')) {
    return {port, redirect: `/ttyd${port}/${m[2] || ''}`};
  }
  return {port, path: m[2]};
};

// The Host and Origin headers are passed as they came: ttyd runs with
// --check-origin, which compares the two, and the browser sent both for the
// toolkit's own address.
const proxyHttp = (req, res, target, host = '127.0.0.1') => {
  if (target.redirect) {
    res.writeHead(301, {Location: target.redirect});
    return res.end();
  }
  const upstream = http.request(
    {host, port: target.port, method: req.method, path: target.path, headers: req.headers},
    (up) => {
      res.writeHead(up.statusCode, up.headers);
      up.pipe(res);
    }
  );
  upstream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, {'Content-Type': 'text/plain'});
    }
    res.end('This terminal is not open any more.');
  });
  req.pipe(upstream);
};

// A websocket: the request line and headers go to ttyd as they came, then the
// two sockets are joined.
const proxyUpgrade = (req, socket, head, target, host = '127.0.0.1') => {
  const upstream = net.connect(target.port, host, () => {
    let raw = `${req.method} ${target.path} HTTP/${req.httpVersion}\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      raw += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    }
    upstream.write(`${raw}\r\n`);
    if (head && head.length > 0) {
      upstream.write(head);
    }
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  const close = () => {
    upstream.destroy();
    socket.destroy();
  };
  upstream.on('error', close);
  socket.on('error', close);
  upstream.on('close', () => socket.destroy());
  socket.on('close', () => upstream.destroy());
};

module.exports = {terminalTarget, proxyHttp, proxyUpgrade};
