const { octKey } = require('../libs/jwk.js');

module.exports = {
  friendlyName: 'jwk gen',

  description: '',

  sync: true,

  inputs: {
    size: {
      type: 'number',
      example: 256,
      description: 'The size of the key, in bits.',
      required: true,
    },
  },

  exits: {
    success: {
      description: 'All done.',
    },
  },

  fn: function (inputs, exits) {
    let result = octKey(inputs.size);
    return exits.success(result);
  },
};
