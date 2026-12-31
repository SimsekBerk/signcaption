import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  d = mkdtempSync(join(tmpdir(), "sc-i-"));
for (const n of [16, 32, 48, 128]) {
  const big = join(d, `${n}.png`);
  writeFileSync(
    join(d, "i.html"),
    `<style>*{margin:0}img{display:block;width:512px;height:512px}</style><img src="file://${encodeURI(resolve(n === 128 ? "docs/simge/simge-128.svg" : "docs/simge/simge.svg"))}">`,
  );
  spawnSync(CHROME, [
    "--headless=new",
    `--user-data-dir=${join(d, "p")}`,
    "--allow-file-access-from-files",
    "--default-background-color=00000000",
    "--window-size=512,512",
    `--screenshot=${big}`,
    `file://${join(d, "i.html")}`,
  ]);
  spawnSync("sips", ["-z", n, n, big, "--out", `extension/icons/${n}.png`]);
}
rmSync(d, { recursive: true, force: true, maxRetries: 5 });
