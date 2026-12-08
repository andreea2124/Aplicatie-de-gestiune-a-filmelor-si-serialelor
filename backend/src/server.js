import "dotenv/config"; // încarcă .env în process.env; trebuie să fie primul import
import app from "./app.js";
import { pool } from "./db.js";

const PORT = Number(process.env.PORT) || 3001;

// Fără secret, token-urile ar putea fi falsificate: serverul refuză să pornească
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET is missing or too short (at least 32 characters).");
  process.exit(1);
}

// Verifică legătura cu baza de date înainte de a primi cereri
try {
  await pool.query("SELECT 1");
  console.log("Connected to MariaDB");
} catch (err) {
  console.error("Cannot connect to the database:", err.message || err.code);
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
