import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const FILES = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  { encoding: 'utf8' },
)
  .split('\0')
  .filter(Boolean);
const SECRET_PATTERNS = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
];
for (const path of FILES) {
  assert(
    !/(?:^|\/)\.env(?:\.|$)/.test(path) || path.endsWith('.env.example'),
    `Do not publish ${path}`,
  );
  assert(
    !/\.tfstate(?:\.|$)|\.tfplan$|(?:^|\/)\.terraform\//.test(path),
    `Do not publish infrastructure state: ${path}`,
  );
  if (/\.(woff2?|png|jpe?g|webp|ico)$/.test(path)) continue;
  const source = readFileSync(path, 'utf8');
  for (const pattern of SECRET_PATTERNS)
    assert(
      !pattern.test(source),
      `Potential secret in ${path}; remove it before publication.`,
    );
  assert(
    !/\/Users\/[^/\s]+\//.test(source),
    `Do not publish workstation paths: ${path}`,
  );
}
console.log(
  'Public source checks passed. CI also scans full Git history with Gitleaks.',
);
