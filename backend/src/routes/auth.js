import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAROLA_MIN = 8;
const NUME_MAX = 100; // ca în tabela users
const EMAIL_MAX = 255;
const BCRYPT_COST = 10;

function creeazaToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "2h",
  });
}

// Hash-ul parolei nu pleacă niciodată către client
function userPublic(user) {
  return { id: user.id, nume: user.nume, email: user.email };
}

// POST /auth/register
router.post("/register", async (req, res) => {
  const nume = String(req.body?.nume ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const parola = String(req.body?.parola ?? "");

  const eroareNume = valideazaNume(nume);
  if (eroareNume) return res.status(400).json({ error: eroareNume });
  if (email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: "Invalid email" });
  }
  if (parola.length < PAROLA_MIN) {
    return res.status(400).json({ error: `Password must have at least ${PAROLA_MIN} characters` });
  }

  const parolaHash = await bcrypt.hash(parola, BCRYPT_COST);
  try {
    const [result] = await pool.query("INSERT INTO users (nume, email, parola_hash) VALUES (?, ?, ?)", [
      nume,
      email,
      parolaHash,
    ]);
    const user = { id: result.insertId, nume, email };
    res.status(201).json({ token: creeazaToken(user), user: userPublic(user) });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "An account with this email already exists" });
    }
    throw err;
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const parola = String(req.body?.parola ?? "");

  const [rows] = await pool.query("SELECT id, nume, email, parola_hash FROM users WHERE email = ?", [email]);
  const user = rows[0];

  // Același mesaj pentru email inexistent și pentru parolă greșită
  const ok = user ? await bcrypt.compare(parola, user.parola_hash) : false;
  if (!ok) {
    return res.status(401).json({ error: "Wrong email or password" });
  }

  res.json({ token: creeazaToken(user), user: userPublic(user) });
});

// GET /auth/me (verifică token-ul și întoarce utilizatorul curent)
router.get("/me", requireAuth, async (req, res) => {
  const [rows] = await pool.query("SELECT id, nume, email, created_at FROM users WHERE id = ?", [req.user.id]);
  if (rows.length === 0) {
    return res.status(401).json({ error: "User no longer exists" });
  }
  res.json(rows[0]);
});

// ---------- pagina de profil ----------

function valideazaNume(nume) {
  if (!nume) return "Name is required";
  if (nume.length > NUME_MAX) return `Name must have at most ${NUME_MAX} characters`;
  return null;
}

// Verifică parola curentă a utilizatorului (pentru schimbarea parolei și ștergerea contului)
async function parolaCorecta(userId, parola) {
  const [rows] = await pool.query("SELECT parola_hash FROM users WHERE id = ?", [userId]);
  return rows.length > 0 && (await bcrypt.compare(String(parola ?? ""), rows[0].parola_hash));
}

// PATCH /auth/me { nume } -> schimbă numele afișat
router.patch("/me", requireAuth, async (req, res) => {
  const nume = String(req.body?.nume ?? "").trim();
  const eroare = valideazaNume(nume);
  if (eroare) return res.status(400).json({ error: eroare });
  await pool.query("UPDATE users SET nume = ? WHERE id = ?", [nume, req.user.id]);
  const [rows] = await pool.query("SELECT id, nume, email, created_at FROM users WHERE id = ?", [req.user.id]);
  if (rows.length === 0) return res.status(401).json({ error: "User no longer exists" });
  res.json(rows[0]);
});

// PUT /auth/me/parola { parola, parolaNoua } -> schimbă parola, după ce o verifică pe cea veche
router.put("/me/parola", requireAuth, async (req, res) => {
  const parolaNoua = String(req.body?.parolaNoua ?? "");
  if (parolaNoua.length < PAROLA_MIN) {
    return res.status(400).json({ error: `Password must have at least ${PAROLA_MIN} characters` });
  }
  if (!(await parolaCorecta(req.user.id, req.body?.parola))) {
    return res.status(403).json({ error: "The current password is wrong" });
  }
  const hash = await bcrypt.hash(parolaNoua, BCRYPT_COST);
  await pool.query("UPDATE users SET parola_hash = ? WHERE id = ?", [hash, req.user.id]);
  res.status(204).end();
});

// DELETE /auth/me { parola } -> șterge contul; My List și recenziile se șterg odată cu el (ON DELETE CASCADE).
// Titlurile adăugate de utilizator în catalog rămân: catalogul e comun.
router.delete("/me", requireAuth, async (req, res) => {
  if (!(await parolaCorecta(req.user.id, req.body?.parola))) {
    return res.status(403).json({ error: "The password is wrong" });
  }
  await pool.query("DELETE FROM users WHERE id = ?", [req.user.id]);
  res.status(204).end();
});

// GET /auth/me/recenzii -> recenziile utilizatorului, cu titlul și afișul din catalog
router.get("/me/recenzii", requireAuth, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT r.id, r.catalog_id AS catalogId, t.titlu, t.format, t.poster, r.text, r.created_at, r.updated_at
     FROM recenzii r JOIN catalog t ON t.id = r.catalog_id
     WHERE r.user_id = ? ORDER BY r.updated_at DESC, r.id DESC`,
    [req.user.id],
  );
  res.json(rows);
});

export default router;
