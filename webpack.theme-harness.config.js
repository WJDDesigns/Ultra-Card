/**
 * Theme harness bundle (real <ultra-card> + simulated hass) for
 * scripts/theme-harness. Not shipped; output goes to .harness-output/.
 */
const path = require('path');
const base = require('./webpack.demo.config.js');

module.exports = {
  ...base,
  entry: { 'theme-harness': './src/website-demo/theme-harness-entry.ts' },
  output: {
    filename: '[name].js',
    path: path.resolve(__dirname, '.harness-output/theme-bundle'),
    chunkFilename: 'uch-[name].js',
  },
};
