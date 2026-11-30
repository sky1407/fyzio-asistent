import { neon } from "@neondatabase/serverless";

const TABLES = ["patients", "exercises", "conversations"];

try {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL nie je nastavená (doplň ju do .env.local)");
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("použitie: npm run claim-data -- <e-mail>");

  const sql = neon(url);
  const users = await sql.query("SELECT id FROM users WHERE lower(email) = $1", [email]);
  if (users.length !== 1) throw new Error(`používateľ ${email} neexistuje`);
  const userId = users[0].id;

  const results = await sql.transaction([
    ...TABLES.map((table) => sql.query(`UPDATE ${table} SET user_id = $1 WHERE user_id IS NULL RETURNING id`, [userId])),
    ...TABLES.map((table) => sql.query(`ALTER TABLE ${table} ALTER COLUMN user_id SET NOT NULL`)),
  ]);
  TABLES.forEach((table, index) => console.log(`${table}: priradených ${results[index].length}`));
  console.log(`Doterajšie dáta patria používateľovi ${email}. Stĺpce user_id sú teraz povinné.`);
} catch (error) {
  console.error("Chyba:", error instanceof Error ? error.message : error);
  process.exit(1);
}
