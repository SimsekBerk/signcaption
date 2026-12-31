// Makes the ZIP that people download from the Releases page.
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
const zip = `signcaption-${JSON.parse(readFileSync("dist/manifest.json", "utf8")).version}.zip`;
rmSync(zip, { force: true });
execFileSync("zip", ["-qrX", `../${zip}`, "."], { cwd: "dist" });
console.log(zip);
