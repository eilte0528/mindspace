// Run after packaging: switches off Electron features an attacker could abuse and makes the app refuse to start
// if its code archive was tampered with. (These switches are baked into Mindspace.exe.)
const path = require('path');
const { flipFuses, FuseVersion, FuseV1Options } = require('@electron/fuses');

const exe = path.join(__dirname, '..', 'dist', 'Mindspace-win32-x64', 'Mindspace.exe');
const integrity = process.argv.includes('--no-integrity') ? false : true;
flipFuses(exe, {
  version: FuseVersion.V1,
  [FuseV1Options.RunAsNode]: false,                        // the exe can no longer be used as a general Node.js interpreter
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,    // no --inspect backdoor
  [FuseV1Options.EnableCookieEncryption]: true,
  [FuseV1Options.OnlyLoadAppFromAsar]: true,               // only the sealed archive is ever loaded, never loose files
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: integrity,
  [FuseV1Options.GrantFileProtocolExtraPrivileges]: true,  // must stay on: the app's own page is loaded from the sealed archive through file://
}).then(() => console.log('fuses set' + (integrity ? ' (with archive integrity check)' : ''))).catch((e) => { console.error('fuses failed:', e.message); process.exit(1); });
