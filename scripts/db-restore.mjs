import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const TABLES = ["users", "patients", "exercises", "plans", "massages", "conversations", "messages"];
const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;
const BATCH = 200;

try {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL nie je nastavená");
  const path = process.argv[2];
  if (!path) throw new Error("použitie: npm run db:restore -- <súbor zálohy>");

  const dump = JSON.parse(await readFile(path, "utf8"));
  if (dump?.format !== "fyzio-asistent-dump" || dump.version !== 1) throw new Error("neznámy formát zálohy");

  const sql = neon(url);
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  for (const statement of schema.split(";").map((s) => s.trim()).filter(Boolean)) await sql.query(statement);

  for (const table of TABLES) {
    const [{ count }] = await sql.query(`SELECT count(*)::int AS count FROM ${table}`);
    if (count > 0) throw new Error(`cieľová databáza nie je prázdna (${table}: ${count} riadkov)`);
  }

  for (const table of TABLES) {
    const rows = dump.tables?.[table] ?? [];
    for (let start = 0; start < rows.length; start += BATCH) {
      const batch = rows.slice(start, start + BATCH);
      await sql.transaction(
        batch.map((row) => {
          const columns = Object.keys(row);
          if (!columns.every((column) => IDENTIFIER.test(column))) throw new Error(`neplatný stĺpec v ${table}`);
          const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
          return sql.query(
            `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`,
            columns.map((column) => row[column]),
          );
        }),
      );
    }
    console.log(`${table}: ${rows.length}`);
  }
  console.log("Obnova dokončená.");
} catch (error) {
  console.error("Chyba:", error instanceof Error ? error.message : error);
  process.exit(1);
}
