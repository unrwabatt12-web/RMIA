export default {
  plugins: {
    'tailwindcss/nesting': {},
    tailwindcss: {},
    autoprefixer: {},
    ...(process.env.NODE_ENV === 'production' && {
      'postcss-preset-env': {
        stage: 3,
        features: {
          'nesting-rules': true,
          'custom-media-queries': true,
          'color-functional-notation': true,
        },
        autoprefixer: {
          flexbox: 'no-2009',
        },
      },
      cssnano: {
        preset: ['default', {
          discardComments: {
            removeAll: true,
          },
          normalizeWhitespace: true,
          minifyFontValues: true,
          minifySelectors: true,
          convertValues: true,
          reduceIdents: false,
        }],
      },
    }),
  },
};