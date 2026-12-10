const test = require('ava');
const fs = require('fs');
const path = require('path');
const { octKey, validOctSize, MAX_BITS } = require('../api/libs/jwk.js');

// The sizes cas-gen asks for, with the length jwk-gen.jar gave for each:
// ceil(bits / 6) base64url characters, no padding.
for (const [bits, chars] of [[128, 22], [256, 43], [512, 86]]) {
  test(`a ${bits} bit key is ${chars} base64url characters`, (t) => {
    const k = octKey(bits);
    t.is(k.length, chars);
    t.regex(k, /^[A-Za-z0-9_-]+$/);
    t.is(Buffer.from(k, 'base64url').length, bits / 8);
  });
}

test('two keys differ', (t) => {
  t.not(octKey(256), octKey(256));
});

test('what is not a key size is refused', (t) => {
  for (const bad of [0, -8, 7, 100, 1.5, NaN, Infinity, MAX_BITS + 8, '256', null, undefined]) {
    t.false(validOctSize(bad), String(bad));
    t.throws(() => octKey(bad), { message: /key size/ }, String(bad));
  }
  t.true(validOctSize(8));
  t.true(validOctSize(MAX_BITS));
});

test('the helper and the controller need neither java nor a shell', (t) => {
  for (const f of ['api/helpers/jwk-gen.js', 'api/controllers/cas-gen-single.js', 'api/controllers/cas-gen.js', 'api/libs/jwk.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    t.notRegex(src, /child_process|java -jar/, f);
  }
});
