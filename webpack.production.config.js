const webpack = require('webpack');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

const config = require('./webpack.config');

config.mode = 'production';
config.output.filename = 'core.[contenthash].min.js';
config.output.chunkFilename = '[id].[contenthash].min.js';
delete config.devServer;
config.devtool = false;

config.plugins = config.plugins.filter(plugin => {
  return !(plugin instanceof webpack.NoEmitOnErrorsPlugin) &&
    !(plugin instanceof webpack.HotModuleReplacementPlugin);
});

config.module.rules.forEach(rule => {
  if (Array.isArray(rule.use)) {
    rule.use = rule.use.map(loader => {
      return loader === 'style-loader' ? MiniCssExtractPlugin.loader : loader;
    });
  }
});

config.plugins.unshift(
  new webpack.DefinePlugin({
    'process.env.NODE_ENV': JSON.stringify('production'),
  }),
  new MiniCssExtractPlugin({
    filename: '[contenthash].css',
  }),
);

module.exports = config;
