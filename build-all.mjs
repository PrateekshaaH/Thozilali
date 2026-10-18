import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function run(cmd, cwd) {
  console.log(`\n=== Running "${cmd}" in ${cwd} ===`);
  execSync(cmd, { cwd, stdio: 'inherit', shell: true });
}

const adminDir = path.join(__dirname, 'admin-panel');
const mobileDir = path.join(__dirname, 'mobile');
const adminDist = path.join(adminDir, 'dist');
const targetAdminDist = path.join(mobileDir, 'dist', 'admin');

// (1) Build admin-panel
run('npm ci', adminDir);
run('npm run build', adminDir);

// (2) Build mobile web
run('npm ci', mobileDir);
run('npx expo export --platform web', mobileDir);

// (3) Copy admin-panel/dist into mobile/dist/admin
console.log(`\n=== Copying ${adminDist} to ${targetAdminDist} ===`);
fs.cpSync(adminDist, targetAdminDist, { recursive: true });

console.log('\n=== Build completed successfully! ===');
