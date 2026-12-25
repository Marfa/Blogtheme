#!/usr/bin/env node
/**
 * Fail if installed extract-zip is missing the CVE-2026-19693 leaf-symlink guard.
 */
const path = require('path');
const fs = require('fs');

const searchPaths = [
  path.join(__dirname, '..', 'node_modules', '@tryghost', 'zip'),
  path.join(__dirname, '..'),
];

let indexPath;
for (const base of searchPaths) {
  try {
    indexPath = require.resolve('extract-zip', { paths: [base] });
    break;
  } catch (_) {
    /* try next */
  }
}

if (!indexPath) {
  // gscan 6.8 / @tryghost/zip 4 extract with yauzl and no longer install extract-zip.
  console.log('extract-zip not installed; skip assert');
  process.exit(0);
}

const src = fs.readFileSync(indexPath, 'utf8');
if (!src.includes('existing.isSymbolicLink()') || !src.includes('Out of bound path')) {
  console.error('extract-zip CVE-2026-19693 patch missing:', indexPath);
  console.error('Run: node scripts/patch-extract-zip.js');
  process.exit(1);
}

console.log('extract-zip patch OK:', indexPath);
