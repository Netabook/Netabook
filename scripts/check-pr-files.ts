import { readFileSync } from "node:fs";
import { checkSourceListChange } from "../lib/source-list-guard.ts";

// Reads changed file paths (one per line) from stdin.
const files = readFileSync(0, "utf8").split("\n").map((l) => l.trim()).filter(Boolean);
const msg = checkSourceListChange(files);
if (msg) {
  console.log(`ERROR ${msg}`);
  process.exit(1);
}
console.log("ok");
