'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const MIC_COPY =
  'Bell listens only while you record a take. The audio is measured on this Mac and never leaves it.';

// Electron ships generic usage strings for capabilities this app never uses.
// Leaving them in the bundle is misleading at best and invites review questions
// at worst; the microphone is the only protected resource Bell touches.
const UNUSED_PRIVACY_KEYS = [
  'NSCameraUsageDescription',
  'NSAudioCaptureUsageDescription',
  'NSBluetoothAlwaysUsageDescription',
  'NSBluetoothPeripheralUsageDescription'
];

function readPlist(file) {
  const json = execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', file], {
    encoding: 'utf8'
  });
  return JSON.parse(json);
}

function writePlist(file, value) {
  const tmp = file + '.bell-tmp';
  fs.writeFileSync(tmp, JSON.stringify(value), 'utf8');
  try {
    execFileSync('/usr/bin/plutil', ['-convert', 'xml1', '-o', file, tmp]);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function decorateBundle(appBundle, privacySource) {
  const info = path.join(appBundle, 'Contents', 'Info.plist');
  if (fs.existsSync(info)) {
    const plist = readPlist(info);
    let changed = false;
    for (const key of UNUSED_PRIVACY_KEYS) {
      if (Object.prototype.hasOwnProperty.call(plist, key)) {
        delete plist[key];
        changed = true;
      }
    }
    if (plist.NSMicrophoneUsageDescription !== MIC_COPY) {
      plist.NSMicrophoneUsageDescription = MIC_COPY;
      changed = true;
    }
    if (changed) {
      writePlist(info, plist);
    }
  }

  if (privacySource && fs.existsSync(privacySource)) {
    const resources = path.join(appBundle, 'Contents', 'Resources');
    // Helper .app bundles may ship without a Resources directory; create it so
    // the privacy manifest travels with every executable that can touch these
    // APIs, not just the main bundle.
    fs.mkdirSync(resources, { recursive: true });
    fs.copyFileSync(privacySource, path.join(resources, 'PrivacyInfo.xcprivacy'));
  }
}

exports.default = async function afterPack(context) {
  if (process.platform !== 'darwin') return;

  const appName = context.packager.appInfo.productFilename + '.app';
  const rootBundle = path.join(context.appOutDir, appName);
  const privacySource = path.join(context.packager.projectDir, 'build', 'PrivacyInfo.xcprivacy');

  decorateBundle(rootBundle, privacySource);

  const frameworks = path.join(rootBundle, 'Contents', 'Frameworks');
  if (!fs.existsSync(frameworks)) return;

  for (const entry of fs.readdirSync(frameworks)) {
    if (!entry.endsWith('.app')) continue;
    decorateBundle(path.join(frameworks, entry), privacySource);
  }

  console.log('[bell] microphone disclosure, privacy manifest and unused-key cleanup written into app bundles');
};
