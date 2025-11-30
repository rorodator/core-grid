import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default (env = {}, argv = {}) => {
  const isProd = argv.mode === 'production';

  return {
    entry: './src/index.js',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: isProd ? 'core-grid.js' : 'core-grid.debug.js',
      library: { type: 'module' },
      module: true,
      chunkFormat: 'module',
      clean: true
    },
    experiments: {
      outputModule: true
    },
    devtool: isProd ? 'source-map' : 'eval-cheap-module-source-map',
    devServer: {
      static: {
        directory: path.resolve(__dirname, 'demo')
      },
      devMiddleware: {
        writeToDisk: true
      },
      port: 5173,
      hot: true,
      open: true
    },
    module: {
      rules: [
        {
          test: /\.js$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader'
          }
        }
      ]
    },
    resolve: {
      extensions: ['.js']
    }
  };
};

