import { build } from "esbuild";
import { cp, readFile, rm, writeFile } from "node:fs/promises";
const out = process.env.OUT ?? "dist";
await rm(out, { recursive: true, force: true });
await cp("extension", out, { recursive: true });
await build({
  entryPoints: ["src/panel.ts", "src/popup.ts", "src/permission.ts"],
  outdir: out,
  bundle: true,
  format: "esm",
  target: "chrome135",
});
if (process.argv.includes("--tab-test")) {
  const f = `${out}/manifest.json`,
    m = JSON.parse(await readFile(f, "utf8"));
  m.permissions.push("tabCapture");
  delete m.optional_permissions;
  await writeFile(f, JSON.stringify(m));
}
