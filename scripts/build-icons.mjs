// Builds src/app/favicon.ico (16/32/48) and src/app/apple-icon.png (180)
// from src/app/icon.svg. Usage: npm run icons
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/app");
const [svgPath, icoOut, appleOut] = ["icon.svg", "favicon.ico", "apple-icon.png"].map((f) => path.join(app, f));
const uri = "data:image/svg+xml;base64," + Buffer.from(readFileSync(svgPath, "utf8")).toString("base64");
const b = await chromium.launch();
async function png(size, bg, bleed = 0) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  // bleed < 0 zooms past the badge's rounded corners so the tile fills the square
  const pad = Math.round(size * bleed);
  await p.setContent(`<body style="margin:0;background:${bg ?? "transparent"}"><img src="${uri}" style="display:block;width:${size - 2 * pad}px;height:${size - 2 * pad}px;margin:${pad}px"></body>`);
  const buf = await p.screenshot({ omitBackground: !bg });
  await p.close();
  return buf;
}
// ICO with PNG entries (supported by every browser that reads .ico)
const sizes = [16, 32, 48];
const imgs = [];
for (const s of sizes) imgs.push(await png(s));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s, e); header.writeUInt8(s, e + 1); header.writeUInt8(0, e + 2); header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(imgs[i].length, e + 8); header.writeUInt32LE(offset, e + 12);
  offset += imgs[i].length;
});
writeFileSync(icoOut, Buffer.concat([header, ...imgs]));
// The badge is already a tile: fill the square (iOS rounds the corners itself)
writeFileSync(appleOut, await png(180, "#0b0a0f", -0.03));
await b.close();
console.log("Wrote favicon.ico and apple-icon.png");
