// Bundles the API into one Vercel Function using the Build Output API (.vercel/output).
import { build } from 'esbuild';
import { cp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const out = '.vercel/output';
const fn = `${out}/functions/api.func`;

await rm(out, { recursive: true, force: true });

await build({
  entryPoints: ['src/vercel.ts'],
  outfile: `${fn}/index.mjs`,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Express, Mongoose and their dependencies are CommonJS and expect these globals.
  banner: {
    js: [
      // Aliased: a bundled dependency may import `createRequire` itself, and a plain import here would clash.
      "import { createRequire as __createRequire } from 'node:module';",
      "import { fileURLToPath as __fileURLToPath } from 'node:url';",
      "import { dirname as __pathDirname } from 'node:path';",
      'const require = __createRequire(import.meta.url);',
      'const __filename = __fileURLToPath(import.meta.url);',
      'const __dirname = __pathDirname(__filename);',
    ].join('\n'),
  },
  logLevel: 'warning',
});

// The PDF report needs its Arabic fonts next to the bundle.
await cp('assets/fonts', `${fn}/assets/fonts`, { recursive: true });

// unicode-properties (used by the PDF font library) reads this file from next to the bundle at startup.
const require = createRequire(import.meta.url);
await cp(
  join(dirname(require.resolve('unicode-properties')), 'data.trie'),
  `${fn}/data.trie`,
);

await writeFile(
  `${fn}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs' }),
);
await writeFile(
  `${out}/config.json`,
  JSON.stringify({ version: 3, routes: [{ src: '/(.*)', dest: '/api' }] }),
);

console.log(`Built ${fn}`);
