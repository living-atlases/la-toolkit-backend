const test = require('ava');
const http = require('http');
const WebSocket = require('ws');
const {terminalTarget, proxyHttp, proxyUpgrade} = require('../api/libs/ttyd-proxy.js');

test('terminalTarget takes only terminal paths of the terminals\' ports', (t) => {
  t.deepEqual(terminalTarget('/ttyd2011/', 2011, 2100), {port: 2011, path: '/'});
  t.deepEqual(terminalTarget('/ttyd2100/ws?x=1', 2011, 2100), {port: 2100, path: '/ws?x=1'});
  t.deepEqual(terminalTarget('/ttyd2011', 2011, 2100), {port: 2011, redirect: '/ttyd2011/'});
  t.deepEqual(terminalTarget('/ttyd2011?a=b', 2011, 2100), {port: 2011, redirect: '/ttyd2011/?a=b'});
  // Not another port of the machine (mongo, the backend itself...).
  t.is(terminalTarget('/ttyd27017/', 2011, 2100), null);
  t.is(terminalTarget('/ttyd2010/', 2011, 2100), null);
  t.is(terminalTarget('/ttydx/', 2011, 2100), null);
  t.is(terminalTarget('/api/v1/term', 2011, 2100), null);
  t.is(terminalTarget('/x/ttyd2011/', 2011, 2100), null);
});

// A stand-in for ttyd: a page, and a websocket that answers what it gets,
// with the Host and Origin it saw.
const fakeTtyd = () =>
  new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      res.writeHead(200, {'Content-Type': 'text/plain'});
      res.end(`page ${req.url} host=${req.headers.host}`);
    });
    const wss = new WebSocket.Server({server});
    wss.on('connection', (ws, req) => {
      ws.on('message', (m) => ws.send(`echo ${m} ${req.url} origin=${req.headers.origin}`));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });

// The backend in front of it: what the hook does with a request.
const front = (ttydPort) =>
  new Promise((resolve) => {
    const target = (url) => terminalTarget(url, ttydPort, ttydPort);
    const server = http.createServer((req, res) => {
      const t = target(req.url);
      if (t) {
        return proxyHttp(req, res, t);
      }
      res.writeHead(404);
      res.end();
    });
    server.on('upgrade', (req, socket, head) => {
      const t = target(req.url);
      if (t && !t.redirect) {
        proxyUpgrade(req, socket, head, t);
      } else {
        socket.destroy();
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });

const get = (port, path) =>
  new Promise((resolve, reject) => {
    http.get({host: '127.0.0.1', port, path, headers: {host: 'toolkit.test'}}, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body}));
    }).on('error', reject);
  });

test('a terminal page and its websocket go through the backend\'s port', async (t) => {
  const ttyd = await fakeTtyd();
  const ttydPort = ttyd.address().port;
  const backend = await front(ttydPort);
  const port = backend.address().port;
  try {
    const page = await get(port, `/ttyd${ttydPort}/token`);
    t.is(page.status, 200);
    // The path without the prefix; the Host as the browser sent it.
    t.is(page.body, 'page /token host=toolkit.test');

    const bare = await get(port, `/ttyd${ttydPort}`);
    t.is(bare.status, 301);
    t.is(bare.headers.location, `/ttyd${ttydPort}/`);

    const answer = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ttyd${ttydPort}/ws`, {
        origin: 'http://toolkit.test',
      });
      ws.on('open', () => ws.send('hi'));
      ws.on('message', (m) => {
        resolve(m.toString());
        ws.close();
      });
      ws.on('error', reject);
    });
    t.is(answer, 'echo hi /ws origin=http://toolkit.test');
  } finally {
    backend.close();
    ttyd.close();
  }
});

test('a terminal that is closed answers 502, not a hang', async (t) => {
  const ttyd = await fakeTtyd();
  const ttydPort = ttyd.address().port;
  await new Promise((r) => ttyd.close(r));
  const backend = await front(ttydPort);
  try {
    const res = await get(backend.address().port, `/ttyd${ttydPort}/`);
    t.is(res.status, 502);
  } finally {
    backend.close();
  }
});
