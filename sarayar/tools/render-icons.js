// آیکن‌های لانچر اندروید و آیکن ۵۱۲ بازار را از طرح SVG می‌سازد.
// اجرا: node tools/render-icons.js   (نیاز به playwright و chromium)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const logo = fs.readFileSync(path.join(ROOT, 'www/img/logo.svg'), 'utf8');
// بدنه‌ی ساختمان و خورشید (بدون پس‌زمینه)
const art = '<circle cx="366" cy="156" r="42" fill="#F5B94E"/><path d="M256 106 L390 196 Q400 203 400 215 V390 Q400 408 382 408 H130 Q112 408 112 390 V215 Q112 203 122 196 Z" fill="#fff"/>' +
  '<g fill="#0E7C66"><rect x="158" y="236" width="56" height="46" rx="11"/><rect x="298" y="236" width="56" height="46" rx="11"/><rect x="158" y="304" width="56" height="46" rx="11"/><rect x="298" y="304" width="56" height="46" rx="11"/><path d="M226 408 V334 a30 30 0 0 1 60 0 V408 Z"/></g>';
const fg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="translate(256 256) scale(0.72) translate(-256 -257)">' + art + '</g></svg>';
const mono = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><mask id="m"><rect width="512" height="512" fill="#000"/>' +
  '<circle cx="366" cy="156" r="42" fill="#fff"/><path d="M256 106 L390 196 Q400 203 400 215 V390 Q400 408 382 408 H130 Q112 408 112 390 V215 Q112 203 122 196 Z" fill="#fff"/>' +
  '<g fill="#000"><rect x="158" y="236" width="56" height="46" rx="11"/><rect x="298" y="236" width="56" height="46" rx="11"/><rect x="158" y="304" width="56" height="46" rx="11"/><rect x="298" y="304" width="56" height="46" rx="11"/><path d="M226 408 V334 a30 30 0 0 1 60 0 V408 Z"/></g>' +
  '</mask></defs><g transform="translate(256 256) scale(0.72) translate(-256 -257)"><rect width="512" height="512" fill="#fff" mask="url(#m)"/></g></svg>';
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  async function render(svg, size, out) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent('<html><body style="margin:0;background:transparent">' + svg.replace('<svg ', '<svg width="' + size + '" height="' + size + '" ') + '</body></html>');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await p.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  for (const [d, k] of Object.entries(dens)) {
    const dir = path.join(ROOT, 'android/res/mipmap-' + d);
    await render(logo, Math.round(48 * k), path.join(dir, 'ic_launcher.png'));
    await render(fg, Math.round(108 * k), path.join(dir, 'ic_launcher_fg.png'));
    await render(mono, Math.round(108 * k), path.join(dir, 'ic_launcher_mono.png'));
  }
  await render(logo, 512, path.join(ROOT, 'store/icon-512.png'));
  await b.close();
  console.log('icons done');
})();
