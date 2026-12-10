const test = require('ava');
const fs = require('fs');
const path = require('path');

// ava runs the test files in parallel, each lifting its own sails: two files
// on the same port fail with EADDRINUSE, but only when their lifts overlap.

test('every test file lifts sails on a port of its own', (t) => {
  const byPort = {};
  for (const file of fs.readdirSync(__dirname).filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
    const ports = new Set([...src.matchAll(/\bport\s*[:=]\s*(\d{4,5})\b/gi)].map((m) => m[1]));
    for (const port of ports) {
      (byPort[port] = byPort[port] || []).push(file);
    }
  }
  const shared = Object.entries(byPort).filter(([, files]) => files.length > 1);
  t.deepEqual(shared, []);
  t.true(Object.keys(byPort).length > 1);
});
