const nextConfig = require('eslint-config-next');

// eslint-config-next exports an array of flat config objects in ESLint v9.
module.exports = [...nextConfig, {
  ignores: ['.next/**', 'out/**', 'node_modules/**', 'pong-check*.png'],
}];
