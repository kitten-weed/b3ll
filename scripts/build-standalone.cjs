'use strict';

/*
 * Bell / scripts/build-standalone.cjs
 *
 * Zero-dependency builder that hardcodes the entire Bell vocal parlor
 * (HTML, CSS, base64-inlined WOFF2 fonts, inline SVG icon, Three.js,
 * DSP, curriculum, data, audio vault, rig, HUD, face, and app) into a
 * single self-contained offline HTML file that runs anywhere with zero
 * dependencies or build tools.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(OUT_DIR, 'Bell-v1.2.0-Standalone.html');

fs.mkdirSync(OUT_DIR, { recursive: true });

let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
let css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');

// 1. Base64-inline local WOFF2 fonts inside CSS
css = css.replace(/url\((['"]?)(assets\/fonts\/[^'")]+)\1\)/g, (_m, _q, rel) => {
  const buf = fs.readFileSync(path.join(SRC, rel));
  return `url("data:font/woff2;base64,${buf.toString('base64')}")`;
});

// 2. Inline bell-icon.svg as data URI
const svgBuf = fs.readFileSync(path.join(SRC, 'assets', 'bell-icon.svg'));
const svgDataUri = 'data:image/svg+xml;base64,' + svgBuf.toString('base64');

// 3. Relax CSP slightly for single-file inlined script/font data URIs while keeping connect-src 'none'
html = html.replace(
  /<meta http-equiv="Content-Security-Policy"[^>]*>/,
  '<meta http-equiv="Content-Security-Policy" content="default-src \'self\' \'unsafe-inline\' data: blob:; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; media-src \'self\' blob:; font-src \'self\' data:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'" />'
);

// 4. Replace external manifest, icon, stylesheet, and scripts with inlined equivalents
html = html.replace(/<link rel="manifest"[^>]*>\n?/g, '');
html = html.replace(/href="assets\/bell-icon\.svg"/g, `href="${svgDataUri}"`);
html = html.replace(/src="assets\/bell-icon\.svg"/g, `src="${svgDataUri}"`);
html = html.replace(
  /<link rel="stylesheet" href="styles\.css[^"]*" \/>/,
  `<style>\n${css}\n</style>`
);

function inlineScript(srcPath) {
  const code = fs.readFileSync(path.join(SRC, srcPath), 'utf8')
    .replace(/<\/script>/gi, '<\\/script>');
  return `<script>\n${code}\n</script>`;
}

html = html.replace(/<script src="([^"]+)"(?:\s+defer)?><\/script>/g, (_m, srcPath) => {
  return inlineScript(srcPath);
});

fs.writeFileSync(OUT_FILE, html, 'utf8');
const kb = Math.round(fs.statSync(OUT_FILE).size / 1024);
console.log(`[bell] built standalone single-file release: ${OUT_FILE} (${kb} KB, zero external dependencies)`);
