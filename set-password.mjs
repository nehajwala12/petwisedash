#!/usr/bin/env node
/**
 * Writes a SHA-256 hash of your password into middleware.js, so the plain
 * text password never lands in git.
 *
 *   npm run set-password -- "your password here"
 *
 * Optionally also set the username:
 *
 *   npm run set-password -- "your password here" --user vidya
 *
 * Then commit and push. Nothing else to do.
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const userFlag = args.indexOf('--user');
let user = null;
if (userFlag !== -1) {
  user = args[userFlag + 1];
  args.splice(userFlag, 2);
}
const password = args[0];

if (!password) {
  console.error('\nUsage:  npm run set-password -- "your password here"\n');
  process.exit(1);
}
if (password.length < 8) {
  console.error('\nThat password is under 8 characters. Pick a longer one.\n');
  process.exit(1);
}

const file = join(dirname(fileURLToPath(import.meta.url)), 'middleware.js');
let src = readFileSync(file, 'utf8');

const hash = createHash('sha256').update(password, 'utf8').digest('hex');

const before = src;
src = src.replace(/^(\s*)password: .*$/m, "$1password: '',");
src = src.replace(/^(\s*)passwordSha256: .*$/m, `$1passwordSha256: '${hash}',`);
if (user) src = src.replace(/^(\s*)user: .*$/m, `$1user: '${user}',`);

if (src === before) {
  console.error(
    '\nCould not find the AUTH block in middleware.js. Edit it by hand instead.\n'
  );
  process.exit(1);
}

writeFileSync(file, src, 'utf8');

console.log('\n  Password set in middleware.js');
console.log(`  username:  ${user || 'petwise'}`);
console.log(`  sha256:    ${hash}`);
console.log('\n  The plain text password is not stored anywhere. Keep it safe —');
console.log('  a hash cannot be reversed, so if you lose it, just run this again.');
console.log('\n  Now:  git add -A && git commit -m "set dashboard password" && git push\n');
