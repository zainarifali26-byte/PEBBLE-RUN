// After `vite build --mode crazygames`: CrazyGames uploads take loose files, not a zip, and its file
// picker drops folders. So everything in dist-crazy is moved into one flat folder and the paths fixed.
import fs from "node:fs";
import path from "node:path";

const dir = "dist-crazy";
const moved = [];
for (const sub of ["assets", "fonts"]) {
  const from = path.join(dir, sub);
  if (!fs.existsSync(from)) continue;
  for (const f of fs.readdirSync(from)) {
    if (fs.existsSync(path.join(dir, f))) throw new Error(`name clash: ${f}`);
    fs.renameSync(path.join(from, f), path.join(dir, f));
    moved.push(f);
  }
  fs.rmdirSync(from);
}
for (const f of fs.readdirSync(dir)) {
  if (!/\.(html|css|js)$/.test(f)) continue;
  const p = path.join(dir, f);
  const s = fs.readFileSync(p, "utf8");
  const out = s.replace(/(\.\.\/|\.\/|\/)?(assets|fonts)\/([\w.-]+)/g, (m, pre, sub, name) => (moved.includes(name) ? (f.endsWith(".html") ? `./${name}` : name) : m));
  if (out !== s) fs.writeFileSync(p, out);
}
console.log(`dist-crazy flattened: ${moved.length} files moved, ${fs.readdirSync(dir).length} files in all`);
