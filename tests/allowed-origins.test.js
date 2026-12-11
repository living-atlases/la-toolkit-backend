const test = require('ava');
const {allowedOrigins} = require('../api/libs/allowed-origins.js');

test('a desktop or a tunnel: localhost:2010 only, never any origin', (t) => {
  t.deepEqual(allowedOrigins({}), ['http://localhost:2010', 'http://127.0.0.1:2010']);
  t.false(allowedOrigins({}).includes('*'));
});

test('behind a proxy: the public address first, with its scheme', (t) => {
  t.deepEqual(
    allowedOrigins({TOOLKIT_PUBLIC_URL: 'toolkit.example.org/', TOOLKIT_HTTPS: 'true'}),
    ['https://toolkit.example.org', 'http://localhost:2010', 'http://127.0.0.1:2010']
  );
  t.is(allowedOrigins({TOOLKIT_PUBLIC_URL: '10.1.2.3:2010'})[0], 'http://10.1.2.3:2010');
});

test('extra origins, comma separated', (t) => {
  t.deepEqual(
    allowedOrigins({TOOLKIT_EXTRA_ORIGINS: 'http://localhost:8080, https://x.org/,'}).slice(2),
    ['http://localhost:8080', 'https://x.org']
  );
});
