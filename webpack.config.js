const path = require('path');
const webpack = require('webpack');

const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
const FaviconsWebpackPlugin = require('favicons-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');

const rules = require('./webpack.loaders');

const HOST = process.env.NUCLEUS_HOST || '127.0.0.1';
const PORT = Number(process.env.NUCLEUS_PORT || 8888);

let mainPort = 3030;
try {
  mainPort = require('./config.js').port;
} catch (err) {
  // The default development server port is used when no local config exists.
}

module.exports = {
  mode: 'development',
  entry: './public/index.tsx',
  devtool: process.env.WEBPACK_DEVTOOL || 'eval-source-map',
  output: {
    publicPath: '/',
    path: path.join(__dirname, 'public_out'),
    filename: 'bundle.js',
    clean: true,
  },
  resolve: {
    extensions: ['.ts', '.tsx', '.js', '.jsx'],
  },
  module: {
    rules,
  },
  devServer: {
    static: {
      directory: path.join(__dirname, 'public_out'),
    },
    hot: true,
    historyApiFallback: true,
    port: PORT,
    host: HOST,
    proxy: [
      {
        context: ['/rest'],
        target: `http://localhost:${mainPort}`,
      },
    ],
  },
  plugins: [
    new webpack.NoEmitOnErrorsPlugin(),
    new webpack.HotModuleReplacementPlugin(),
    new HtmlWebpackPlugin({
      template: './public/template.html',
      title: 'Nucleus',
    }),
    new FaviconsWebpackPlugin({
      logo: path.resolve(__dirname, 'public/favicon.png'),
      favicons: {
        appName: 'Nucleus',
        background: '#0F4AA3',
      },
    }),
  ],
};

if (process.env.ANALYZE) {
  module.exports.plugins.push(new BundleAnalyzerPlugin());
}
