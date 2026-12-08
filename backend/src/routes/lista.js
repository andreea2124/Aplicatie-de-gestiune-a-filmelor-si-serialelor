import { Router } from "express";
import { pool } from "../db.js";
import { parseId, valideazaFilm } from "../validation.js";

const router = Router();

// Regula de proprietate: fiecare interogare filtrează după req.user.id,
// adică după id-ul din token, niciodată după un user_id trimis de client.

// JOIN cu categorii, ca răspunsul să conțină și numele categoriei
const SELECT_ELEMENT = `
  SELECT l.id, l.titlu, l.vizionat, l.format, l.categorie_id, c.nume AS categorie_nume,
         l.catalogId, l.rating, l.episoade, l.manual, l.notita, l.unde, l.revizionari,
         l.adaugatLa, l.vizionatLa, l.created_at
  FROM lista l
  LEFT JOIN categorii c ON c.id = l.categorie_id
`;

// Rândul din baza de date -> obiectul trimis la frontend.
// MariaDB întoarce BOOLEAN ca 0 sau 1; câmpurile opționale goale nu se trimit.
// `categorie` repetă numele categoriei, sub numele folosit și de titlurile din catalog.
function mapElement({ catalogId, episoade, adaugatLa, ...rand }) {
  const element = {
    ...rand,
    vizionat: Boolean(rand.vizionat),
    manual: Boolean(rand.manual),
    categorie: rand.categorie_nume,
  };
  if (catalogId !== null) element.catalogId = catalogId;
  if (episoade !== null) element.episoade = episoade;
  if (adaugatLa !== null) element.adaugatLa = adaugatLa;
  return element;
}

// Datele vin ca text ISO; coloanele DATETIME primesc un obiect Date
const valoareSql = (coloana, v) =>
  (coloana === "adaugatLa" || coloana === "vizionatLa") && v ? new Date(v) : v;

async function getElement(id, userId) {
  const [rows] = await pool.query(`${SELECT_ELEMENT} WHERE l.id = ? AND l.user_id = ?`, [id, userId]);
  return rows.length ? mapElement(rows[0]) : null;
}

// Validează :id și încarcă elementul, sau răspunde cu 400 / 404
async function loadElement(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return null;
  }
  const element = await getElement(id, req.user.id);
  if (!element) {
    res.status(404).json({ error: "Title not found" });
    return null;
  }
  return element;
}

// GET /lista: nevăzutele întâi, apoi cele mai noi
router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `${SELECT_ELEMENT} WHERE l.user_id = ? ORDER BY l.vizionat ASC, l.created_at DESC, l.id DESC`,
    [req.user.id],
  );
  res.json(rows.map(mapElement));
});

// GET /lista/:id
router.get("/:id", async (req, res) => {
  const element = await loadElement(req, res);
  if (element) res.json(element);
});

// POST /lista
router.post("/", async (req, res) => {
  const { erori, date } = valideazaFilm(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  // Numele coloanelor vin din cheile validate; valorile călătoresc separat, prin semnele de întrebare
  const coloane = ["user_id", ...Object.keys(date)];
  const valori = [req.user.id, ...Object.entries(date).map(([col, v]) => valoareSql(col, v))];
  const [result] = await pool.query(
    `INSERT INTO lista (${coloane.join(", ")}) VALUES (${coloane.map(() => "?").join(", ")})`,
    valori,
  );
  res.status(201).json(await getElement(result.insertId, req.user.id));
});

// PATCH /lista/:id (modificare parțială)
router.patch("/:id", async (req, res) => {
  const element = await loadElement(req, res);
  if (!element) return;
  const { erori, date } = valideazaFilm(req.body ?? {}, { partial: true });
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  const coloane = Object.keys(date); // doar câmpurile acceptate de valideazaFilm
  if (coloane.length === 0) {
    return res.status(400).json({ error: "Nothing to update" });
  }
  const set = coloane.map((col) => `${col} = ?`).join(", ");
  await pool.query(`UPDATE lista SET ${set} WHERE id = ? AND user_id = ?`, [
    ...coloane.map((col) => valoareSql(col, date[col])),
    element.id,
    req.user.id,
  ]);
  res.json(await getElement(element.id, req.user.id));
});

// DELETE /lista/:id
router.delete("/:id", async (req, res) => {
  const element = await loadElement(req, res);
  if (!element) return;
  await pool.query("DELETE FROM lista WHERE id = ? AND user_id = ?", [element.id, req.user.id]);
  res.status(204).end();
});

export default router;
