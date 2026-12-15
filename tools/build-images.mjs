// Cloudflare Pages build step.
// The original photos in /images are 3,000–5,000 px wide (about 30 MB each once a phone
// decodes them). Phones, iPhones especially, close the page when it uses too much memory,
// so the website gets resized copies instead:
//   frontend/images/<name>     max 1200 px wide  (big product views)
//   frontend/images/sm/<name>  max 480 px wide   (cards, thumbnails, bag, search)
// The originals in /images are never changed.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(root, "images");
const OUT = path.join(root, "frontend", "images");
const SIZES = [
  { dir: OUT, width: 1200, quality: 80 },
  { dir: path.join(OUT, "sm"), width: 480, quality: 72 },
];
const IMG = /\.(webp|jpe?g|png|avif|gif)$/i;

async function main() {
  const files = (await fs.readdir(SRC)).filter((f) => IMG.test(f));
  for (const s of SIZES) await fs.mkdir(s.dir, { recursive: true });
  const sizes = await Promise.all(
    files.map(async (f) => {
      const input = path.join(SRC, f);
      const before = (await fs.stat(input)).size;
      let after = 0;
      const ext = path.extname(f).toLowerCase();
      for (const s of SIZES) {
        let img = sharp(input, { animated: ext === ".gif" }).rotate().resize({ width: s.width, withoutEnlargement: true });
        // keep the same file name (and so the same format) so links in the database still work
        if (ext === ".webp") img = img.webp({ quality: s.quality, effort: 4 });
        else if (ext === ".png") img = img.png({ compressionLevel: 9, palette: true });
        else if (ext === ".avif") img = img.avif({ quality: s.quality - 20 });
        else if (ext === ".gif") img = img.gif();
        else img = img.jpeg({ quality: s.quality, mozjpeg: true });
        const out = path.join(s.dir, f);
        await img.toFile(out);
        if (s.dir === OUT) after = (await fs.stat(out)).size;
      }
      return [before, after];
    })
  );
  // the admin panel reads this list when moving the shop's photos into Supabase Storage
  await fs.writeFile(path.join(OUT, "manifest.json"), JSON.stringify({ photos: files.sort() }, null, 1));
  const before = sizes.reduce((a, x) => a + x[0], 0), after = sizes.reduce((a, x) => a + x[1], 0);
  console.log(`Resized ${files.length} photos: ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB (plus small copies).`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
