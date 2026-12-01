## Playgrounds

The main playground is available at <https://nitro-bolt.github.io/scratch-blocks/tests/playground.html>.

More playgrounds and browser tests are listed at <https://nitro-bolt.github.io/scratch-blocks/>.

## Local development

The project uses Node.js, pnpm, webpack, Mocha, and Playwright. Java, Python, and the Closure compiler are not required.

```sh
pnpm i --frozen-lockfile
pnpm start
```

Then open <http://localhost:8102/> or <http://localhost:8102/tests/playground.html>.

For local integration work, this repository can be linked into the GUI repository's `node_modules` directory.
