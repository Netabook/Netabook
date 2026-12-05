import { validateRepo } from "../lib/validate-repo.ts";

const today = new Date().toISOString().slice(0, 10);
const { errors, warnings } = validateRepo(process.cwd(), today);
for (const i of errors) console.log(`ERROR   ${i.file}: ${i.path || "(file)"} — ${i.message}`);
for (const i of warnings) console.log(`WARNING ${i.file}: ${i.path || "(file)"} — ${i.message}`);
console.log(`${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length > 0 ? 1 : 0);
