// Builds ../scripts/tow.js, one file with everything it needs. The plugin is installed as the repository is, so the
// file is committed; `--check` fails when it isn't what the source builds.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const at = path => fileURLToPath(new URL(path, import.meta.url));
const read = path => readFileSync(at(path), 'utf8');
const core = JSON.parse(read('node_modules/tag-ontology/package.json')), yaml = JSON.parse(read('node_modules/yaml/package.json'));
const comment = text => text.trim().split(/\r?\n/).map(line => `// ${line}`.trimEnd()).join('\n');
const banner = `// Built from cli/ by \`npm run build\`; do not edit. Tag Ontology Wiki (TOW), Apache-2.0: see LICENSE and NOTICE.
// Contains tag-ontology ${core.version} (Apache-2.0, Copyright 2026 NamhyeonKo) and yaml ${yaml.version}:
${comment(read('node_modules/yaml/LICENSE'))}
import { createRequire as __createRequire } from 'node:module';
const require = __createRequire(import.meta.url);`;

const result = await build({
  entryPoints: [at('src/main.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node22', charset: 'utf8', write: false,
  absWorkingDir: at('.'), logLevel: 'warning', legalComments: 'none', banner: { js: banner },
});
const text = result.outputFiles[0].text, target = at('../scripts/tow.js');
if (!process.argv.includes('--check')) writeFileSync(target, text);
else if (readFileSync(target, 'utf8') !== text) {
  console.error('scripts/tow.js is not what cli/ builds: run npm run build in cli/ and commit it');
  process.exitCode = 1;
}
