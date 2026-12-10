const crypto = require('crypto');

// The `k` of an octet JWK (RFC 7518, 6.4.1): the key's bytes in base64url
// without padding. It is what `jwk-gen.jar -t oct -s <bits>` printed, which is
// how CAS documents generating its signing and encryption keys; random bytes
// from node need no JVM and no jar in the image.
const MAX_BITS = 4096;

const validOctSize = (bits) =>
  Number.isInteger(bits) && bits >= 8 && bits <= MAX_BITS && bits % 8 === 0;

const octKey = (bits) => {
  if (!validOctSize(bits)) {
    throw new Error(`key size must be a multiple of 8 between 8 and ${MAX_BITS} bits, not ${bits}`);
  }
  return crypto.randomBytes(bits / 8).toString('base64url');
};

module.exports = { octKey, validOctSize, MAX_BITS };
