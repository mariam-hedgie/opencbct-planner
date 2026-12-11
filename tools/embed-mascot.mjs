// Embeds the tooth-mascot stickers and the favicon into index.html as data URIs,
// so the app stays one offline file. Re-run after changing anything in docs/mascot/.
// Usage: node tools/embed-mascot.mjs
// Sources: docs/mascot/embed/<state>.webp (cut from docs/mascot/sticker-sheet.webp),
//          docs/mascot/favicon-{16,32,48}.png (from favicon-source.png), docs/mascot/apple-touch-icon.png
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const file = new URL('index.html', root);
const b64 = p => fs.readFileSync(new URL(p, root)).toString('base64');
let html = fs.readFileSync(file, 'utf8');
const put = (name, body) => {
  const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!re.test(html)) throw new Error(`marker ${name} missing in index.html`);
  html = html.replace(re, `$1\n${body}\n$2`);
};
put('favicon', [16, 32, 48].map(s => `<link rel="icon" type="image/png" sizes="${s}x${s}" href="data:image/png;base64,${b64(`docs/mascot/favicon-${s}.png`)}">`).join('\n') +
  `\n<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,${b64('docs/mascot/apple-touch-icon.png')}">`);
const dir = new URL('docs/mascot/embed/', root);
const imgs = fs.readdirSync(dir).filter(n => n.endsWith('.webp')).sort()
  .map(n => `<img data-k="${n.replace('.webp', '')}" alt="" src="data:image/webp;base64,${b64('docs/mascot/embed/' + n)}">`);
put('mascot', `<div id="mascotSprites" hidden>\n${imgs.join('\n')}\n</div>`);
fs.writeFileSync(file, html);
console.log(`embedded favicon + ${imgs.length} stickers; index.html is now ${(html.length / 1024).toFixed(0)} KB`);
