import { mkdir, writeFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const TABLES = ["users", "patients", "exercises", "plans", "massages", "conversations", "messages"];

try {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL nie je nastavená");
  const sql = neon(url);
  const tables = {};
  for (const table of TABLES) {
    tables[table] = await sql.query(`SELECT * FROM ${table} ORDER BY created_at, id`);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = new URL("../backups/", import.meta.url);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = new URL(`fyzio-asistent-${stamp}.json`, dir);
  const dump = { format: "fyzio-asistent-dump", version: 1, createdAt: new Date().toISOString(), tables };
  await writeFile(file, JSON.stringify(dump), { mode: 0o600 });
  for (const table of TABLES) console.log(`${table}: ${tables[table].length}`);
  console.log(`Záloha uložená do ${file.pathname}. Obsahuje zdravotné údaje – nikam ju neposielaj.`);
} catch (error) {
  console.error("Chyba:", error instanceof Error ? error.message : error);
  process.exit(1);
}
