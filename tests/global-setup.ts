import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Creates a fresh test database (prisma/test.db) from the migrations before the suite runs. */
export default function setup() {
  const db = path.resolve(__dirname, "../prisma/test.db");
  for (const f of [db, `${db}-journal`]) if (fs.existsSync(f)) fs.rmSync(f);
  execSync("npx prisma migrate deploy", {
    cwd: path.resolve(__dirname, ".."),
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "pipe",
  });
}
