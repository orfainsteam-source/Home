// icons.js را از بسته‌ی lucide-static (مجوز ISC) می‌سازد: node make-icons.mjs <پوشه‌ی icons> > ../www/js/icons.js
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const names = `house building-2 building users user user-round wallet receipt-text chart-column chart-pie settings bell megaphone phone
message-square-text calendar calendar-clock plus minus x check chevron-left chevron-right chevron-down arrow-right arrow-left search
trash-2 pencil share-2 printer download upload lock lock-open moon sun sun-moon info circle-alert triangle-alert clipboard-list banknote
credit-card hand-coins coins piggy-bank landmark wrench hammer droplet zap flame sparkles shield-check car door-open key ellipsis
ellipsis-vertical filter sliders-horizontal layout-grid trending-up trending-down history undo-2 refresh-cw copy send star archive
contact notebook-pen clock repeat layers tag smartphone save list-checks list-todo file-spreadsheet file-text arrow-down-left arrow-up-right
circle-check square-parking menu eye eye-off calculator split arrow-down-up fence trees brush-cleaning shield cctv fire-extinguisher
arrow-up-down image heart-handshake scale book-open circle-help database file-json a-large-small arrow-left-right badge-check
badge-percent bell-off bell-ring camera clipboard-paste external-link folder-open fingerprint hard-drive-download hourglass image-off
lightbulb mail-warning paperclip plug-zap qr-code receipt rocket scan-search scroll-text search-x settings-2 timer vote`.split(/\s+/).filter(Boolean);
const out = {};
const missing = [];
for (const n of names) {
  const f = path.join(dir, n + '.svg');
  if (!fs.existsSync(f)) { missing.push(n); continue; }
  const s = fs.readFileSync(f, 'utf8');
  const body = s.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '')
    .replace(/\s*\n\s*/g, '').replace(/ \/>/g, '/>').trim();
  out[n] = body;
}
if (missing.length) console.error('missing:', missing.join(' '));
process.stdout.write('/* آیکن‌ها از Lucide (https://lucide.dev) — مجوز ISC */\nwindow.ICONS = ' + JSON.stringify(out) + ';\n');
