// Builds ../scripts/tow.js, one file with everything it needs, and ../scripts/tag-ontology.js, the core command that
// tow.py runs until its commands are in tow.js too. The plugin is installed as the repository is, so both files are
// committed; `--check` fails when they aren't what the source builds.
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

const commandFile = at('node_modules/tag-ontology/dist/cli/main.js');
const version = "JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))";
const versionInside = {
  // The core command reads its version from a package.json that isn't beside the built file.
  name: 'version-inside',
  setup({ onLoad }) {
    onLoad({ filter: /[\\/]dist[\\/]cli[\\/]main\.js$/ }, () => {
      const source = readFileSync(commandFile, 'utf8');
      if (!source.includes(version)) throw new Error('tag-ontology reads its version in another way; change build.mjs');
      return { contents: source.replace(version, JSON.stringify({ version: core.version })), loader: 'js' };
    });
  },
};

for (const [entry, name] of [[at('src/main.ts'), 'tow.js'], [commandFile, 'tag-ontology.js']]) {
  const result = await build({
    entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', target: 'node22', charset: 'utf8', write: false,
    absWorkingDir: at('.'), logLevel: 'warning', legalComments: 'none', banner: { js: banner }, plugins: [versionInside],
  });
  const text = result.outputFiles[0].text.replace(/^#!.*\n/, ''), target = at(`../scripts/${name}`);
  if (!process.argv.includes('--check')) writeFileSync(target, text);
  else if (readFileSync(target, 'utf8') !== text) {
    console.error(`scripts/${name} is not what cli/ builds: run npm run build in cli/ and commit it`);
    process.exitCode = 1;
  }
}
