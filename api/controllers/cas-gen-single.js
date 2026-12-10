const { validOctSize, MAX_BITS } = require('../libs/jwk.js');

module.exports = {
  friendlyName: 'CAS keys gen',

  description: '',

  inputs: {
    size: {
      type: 'number',
      example: 256,
      description: 'The size of the key, in bits.',
      required: true,
    },
  },

  exits: {},

  fn: async function (inputs) {
    // The size comes from the URL: refuse what is not a key size before
    // asking for that many random bytes.
    if (!validOctSize(inputs.size)) {
      return this.res.badRequest(`size must be a multiple of 8 between 8 and ${MAX_BITS} bits`);
    }
    let keys = {};
    // noinspection JSUnresolvedFunction
    keys.value = await sails.helpers.jwkGen.with({
      size: inputs.size,
    });
    this.res.json(keys);
  },
};
