import "dotenv/config"; // încarcă .env când există (dezvoltare locală); în Docker valorile vin din compose
import app from "./app.js";
import { pool } from "./db.js";

const PORT = Number(process.env.PORT) || 3001;

// Fără secret, token-urile ar putea fi falsificate: serverul refuză să pornească
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET is missing or too short (at least 32 characters).");
  process.exit(1);
}

// În Docker, baza poate avea nevoie de câteva secunde în plus: se reîncearcă
async function asteaptaDb(incercari = 10, pauzaMs = 3000) {
  for (let i = 1; i <= incercari; i++) {
    try {
      await pool.query("SELECT 1");
      console.log("Connected to MariaDB");
      return;
    } catch (err) {
      console.log(`Database unavailable (${i}/${incercari}): ${err.message || err.code}`);
      await new Promise((r) => setTimeout(r, pauzaMs));
    }
  }
  console.error("Cannot connect to the database.");
  process.exit(1);
}

await asteaptaDb();

app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
