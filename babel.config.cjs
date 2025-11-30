module.exports = {
  presets: [
    ['@babel/preset-env', { targets: 'defaults', modules: false }]
  ],
  env: {
    test: {
      presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
    }
  }
};

