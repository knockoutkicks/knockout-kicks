// Copy your Google Sheet (Sneakers, Clothing, Accessories, Watches, Settings, Help tabs) into Supabase.
//
//   cd backend
//   npm run import-sheet                     # uses google_sheet_id from the settings table
//   npm run import-sheet -- <SHEET_ID>       # or give the ID
//   npm run import-sheet -- <SHEET_ID> --keep   # don't hide products that aren't in the sheet
//   npm run import-sheet -- --from-dir ./csv    # read Sneakers.csv, Clothing.csv… from a folder instead
//
// Needs DATABASE_URL in backend/.env. The admin panel has the same thing as a button.
import fs from "node:fs/promises";
import path from "node:path";
import { importFromSheet } from "../src/importer.js";
import { pool, query } from "../src/db.js";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const dirIdx = args.indexOf("--from-dir");
const fromDir = dirIdx >= 0 ? args[dirIdx + 1] : null;
let sheetId = args.find((a, i) => !a.startsWith("--") && i !== dirIdx + 1);

try {
  let fetchTab;
  if (fromDir) {
    fetchTab = async (name) => fs.readFile(path.join(fromDir, `${name}.csv`), "utf8").catch(() => `__missing_${name}__`);
  } else if (!sheetId) {
    const { rows } = await query(`select value from public.settings where key='google_sheet_id'`);
    sheetId = rows[0]?.value;
    if (!sheetId) throw new Error("Give the Google Sheet ID: npm run import-sheet -- <SHEET_ID>");
  }
  const summary = await importFromSheet({ sheetId, hideMissing: !keep, fetchTab });
  console.log("Imported:", JSON.stringify(summary, null, 2));
} catch (e) {
  console.error("Import failed:", e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
