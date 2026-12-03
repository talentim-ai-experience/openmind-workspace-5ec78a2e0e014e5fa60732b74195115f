import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, posix } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

// Preserve npm's resolved placement and integrity data, including scoped overrides.
// Runtime-only dynamic dependencies must survive the build graph's import pruning.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SERVICE = process.argv[2];
assert(
  ['auth-service', 'bff-service', 'main-api', 'agent-service'].includes(
    SERVICE,
  ),
);
const read = (path) => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));
const source = read('package-lock.json');
const manifest = read(`dist/${SERVICE}/package.json`);
const rootPackage = read('package.json');
manifest.overrides = rootPackage.overrides;
const packages = {
  '': {
    name: manifest.name,
    version: manifest.version,
    dependencies: manifest.dependencies,
  },
};
const pending = Object.keys(manifest.dependencies).map((name) =>
  resolvePackage('', name),
);
function resolvePackage(parent, name) {
  let location = parent;
  while (true) {
    const path = location
      ? `${location}/node_modules/${name}`
      : `node_modules/${name}`;
    if (source.packages[path]) return path;
    if (!location) return null;
    const next = posix.dirname(location);
    location = next === '.' ? '' : next;
  }
}
while (pending.length) {
  const path = pending.pop();
  if (!path || packages[path]) continue;
  const entry = { ...source.packages[path] };
  delete entry.dev;
  delete entry.devOptional;
  packages[path] = entry;
  for (const name of new Set([
    ...Object.keys(entry.dependencies ?? {}),
    ...Object.keys(entry.optionalDependencies ?? {}),
    ...Object.keys(entry.peerDependencies ?? {}),
  ])) {
    const dependency = resolvePackage(path, name);
    if (dependency) pending.push(dependency);
    else
      assert(
        entry.peerDependencies?.[name] || entry.optionalDependencies?.[name],
        `Missing locked runtime dependency ${name}`,
      );
  }
}
const lock = {
  name: manifest.name,
  version: manifest.version,
  lockfileVersion: 3,
  requires: true,
  packages,
};
writeFileSync(
  resolve(ROOT, `dist/${SERVICE}/package.json`),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
writeFileSync(
  resolve(ROOT, `dist/${SERVICE}/package-lock.json`),
  `${JSON.stringify(lock, null, 2)}\n`,
);
