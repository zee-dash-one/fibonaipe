// The server bundle (apps/web/dist/server/main.js) reads the Postgres migrations from apps/web/dist/migrations.
// Copy them there after the web build so `npm start` can apply them.
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "packages/adapter-persistence-postgres/migrations");
const to = join(root, "apps/web/dist/migrations");
if (!existsSync(from)) throw new Error(`Migrations not found: ${from}`);
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`Copied migrations to ${to}`);
