import { readFileSync } from "node:fs";
import postgres from "postgres";
import dotenv from "dotenv";
dotenv.config({ path: ".env.development" });
dotenv.config();

/**
 * apply drizzle/0007_add_debts.sql + drizzle/rls_debts.sql
 * รันซ้ำได้: ตารางใช้ IF NOT EXISTS ส่วน FK ที่มีอยู่แล้วจะข้าม
 */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");
  const sql = postgres(connectionString, { prepare: false, max: 1 });

  try {
    await sql.unsafe(readFileSync("drizzle/0007_add_debts.sql", "utf8"));
    console.log("tables ready: debts, debt_payments");

    const statements = readFileSync("drizzle/rls_debts.sql", "utf8")
      .split(";")
      .map((s) => s.replace(/--.*$/gm, "").trim())
      .filter(Boolean);
    for (const statement of statements) {
      try {
        await sql.unsafe(statement);
      } catch (error) {
        const message = (error as Error).message;
        if (!message.includes("already exists")) throw error;
        console.log("skip (already exists):", statement.split("\n")[0]);
      }
    }
    console.log("rls + fk applied");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error("migration failed:", error);
  process.exit(1);
});
