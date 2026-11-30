import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";
import { neon } from "@neondatabase/serverless";

function readHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
    if (process.stdin.isTTY) {
      rl._writeToOutput = (text) => {
        if (text.includes(question)) process.stdout.write(text);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (process.stdin.isTTY) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

try {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL nie je nastavená (doplň ju do .env.local)");
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("použitie: npm run set-password -- <e-mail>");

  const sql = neon(url);
  const users = await sql.query("SELECT id FROM users WHERE lower(email) = $1", [email]);
  if (users.length !== 1) throw new Error(`používateľ ${email} neexistuje`);

  const password = await readHidden("Nové heslo (min. 10 znakov): ");
  if (password.length < 10) throw new Error("heslo musí mať aspoň 10 znakov");
  const confirmation = process.stdin.isTTY ? await readHidden("Zopakuj heslo: ") : password;
  if (password !== confirmation) throw new Error("heslá sa nezhodujú");

  const salt = randomBytes(16);
  const hash = `scrypt:${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
  await sql.query("UPDATE users SET password_hash = $1 WHERE id = $2", [hash, users[0].id]);
  console.log(`Heslo pre ${email} zmenené.`);
} catch (error) {
  console.error("Chyba:", error instanceof Error ? error.message : error);
  process.exit(1);
}
