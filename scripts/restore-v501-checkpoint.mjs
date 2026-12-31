#!/usr/bin/env node
/**
 * Rollback utility: Restores IraqYar frontend source files and public_html.zip
 * back to the verified pre-redesign v5.0.1 checkpoint without touching live server
 * data or private config files.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const checkpointDir = path.join(root, 'rollback-checkpoints');
const srcArchive = path.join(checkpointDir, 'v5.0.1-pre-redesign-src.tar.gz');
const zipBackup = path.join(checkpointDir, 'public_html-v5.0.1-pre-redesign.zip');

if (!fs.existsSync(srcArchive)) {
  console.error('❌ Checkpoint archive not found:', srcArchive);
  process.exit(1);
}

console.log('⏪ Restoring src/, index.html, vite.config.ts, package.json from v5.0.1 checkpoint...');
fs.rmSync(path.join(root, 'src'), { recursive: true, force: true });
execSync(`tar -xzf "${srcArchive}" -C "${root}"`, { stdio: 'inherit' });

if (fs.existsSync(zipBackup)) {
  fs.copyFileSync(zipBackup, path.join(root, 'public_html.zip'));
  console.log('✅ Restored public_html.zip from v5.0.1 checkpoint.');
}

console.log('✅ IraqYar restored to pre-redesign v5.0.1 state. Run "npm run build" to verify.');
