// scratch-gui bundles the source of scratch-blocks itself. This builds the
// consumable blocks bundle and the playgrounds in tests/. `pnpm start` serves
// them from memory on http://localhost:8102.

const path = require("path");

module.exports = (env, argv) => ({
  mode: argv.mode || "development",
  devtool: argv.mode === "production" ? false : "source-map",
  entry: {
    blocks: "./blocks.js",
  },
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "[name].js",
    clean: true,
    library: {
      name: "ScratchBlocks",
      type: "umd",
      export: "default",
    },
    globalObject: "globalThis",
  },
  performance: {
    hints: false,
  },
  devServer: {
    port: 8102,
    static: {
      directory: __dirname,
      watch: false,
    },
    devMiddleware: {
      publicPath: "/dist/",
    },
    hot: false,
    client: {
      overlay: false,
    },
  },
});
