const cssLoaders = (modules) => [
  'style-loader',
  {
    loader: 'css-loader',
    options: {
      sourceMap: true,
      ...(modules ? {
        modules: {
          localIdentName: '[path]___[name]__[local]___[hash:base64:5]',
        },
      } : {}),
    },
  },
];

module.exports = [
  {
    test: /\.tsx?$/,
    exclude: /(node_modules|public_out)/,
    loader: 'ts-loader',
    options: {
      configFile: 'tsconfig.public.json',
      transpileOnly: true,
    },
  },
  {
    test: /\.(eot|woff2?|ttf|svg|gif|jpe?g|png)$/i,
    type: 'asset',
    parser: {
      dataUrlCondition: {
        maxSize: 10000,
      },
    },
  },
  {
    test: /\.css$/,
    include: /node_modules/,
    use: cssLoaders(false),
  },
  {
    test: /\.scss$/,
    exclude: /(node_modules|public_out)/,
    use: [
      ...cssLoaders(true).slice(0, 2),
      'postcss-loader',
      'sass-loader',
    ],
  },
  {
    test: /\.css$/,
    exclude: /(node_modules|public_out)/,
    use: cssLoaders(true),
  },
];
