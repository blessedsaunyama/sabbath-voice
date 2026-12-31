import { Pool } from "pg";
import { readFileSync } from "fs";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tables = await pool.query("select count(*)::int as tables from information_schema.tables where table_schema='public'");
const generated = await pool.query("select generation_expression from information_schema.columns where table_name='sermons' and column_name='search_vector'");
console.log("Tables:", tables.rows[0].tables);
console.log("search_vector:", generated.rows[0]?.generation_expression || "NOT GENERATED");
await pool.end();
