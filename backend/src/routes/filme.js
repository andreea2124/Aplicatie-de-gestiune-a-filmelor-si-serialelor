import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { parseId, valideazaTitluCatalog } from "../validation.js";

const router = Router();

// Catalogul (tabela `catalog`), cu numele categoriei adus prin JOIN
const SELECT_TITLU = `
  SELECT t.id, t.titlu, t.format, t.categorie_id, c.nume AS categorie,
         t.an, t.durata, t.durataEp, t.sezoane, t.descriere, t.imdb, t.poster, t.trailer
  FROM catalog t
  LEFT JOIN categorii c ON c.id = t.categorie_id
`;

// Câmpurile goale nu se trimit; `sezoane` (JSON) poate veni ca text
function mapTitlu(rand) {
  const titlu = {};
  for (const [camp, v] of Object.entries(rand)) {
    if (v !== null || camp === "categorie" || camp === "categorie_id") titlu[camp] = v;
  }
  if (typeof titlu.sezoane === "string") titlu.sezoane = JSON.parse(titlu.sezoane);
  return titlu;
}

async function getTitlu(id) {
  const [rows] = await pool.query(`${SELECT_TITLU} WHERE t.id = ?`, [id]);
  return rows.length ? mapTitlu(rows[0]) : null;
}

// GET /filme
router.get("/", async (req, res) => {
  const [rows] = await pool.query(`${SELECT_TITLU} ORDER BY t.id`);
  res.json(rows.map(mapTitlu));
});

// GET /filme/:id
router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  const titlu = await getTitlu(id);
  if (!titlu) return res.status(404).json({ error: "Title not found" });
  res.json(titlu);
});

// POST /filme: adaugă un titlu în catalog. Un titlu scris de mână în formular intră aici, cu detaliile
// de la TMDB dacă s-a ales unul dintre sugestii. Dacă există deja (același id IMDb, sau același titlu și
// format), se întoarce cel existent, cu 200, ca să nu se dubleze.
router.post("/", requireAuth, async (req, res) => {
  const { erori, date } = valideazaTitluCatalog(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  // fără id IMDb, `t.imdb = NULL` nu e niciodată adevărat, deci rămâne doar titlul + formatul
  const [existente] = await pool.query(
    `${SELECT_TITLU} WHERE t.imdb = ? OR (t.titlu = ? AND t.format = ?) LIMIT 1`,
    [date.imdb ?? null, date.titlu, date.format],
  );
  if (existente.length) return res.json(mapTitlu(existente[0]));

  const [result] = await pool.query(
    `INSERT INTO catalog (categorie_id, titlu, format, an, durata, durataEp, sezoane, descriere, imdb, poster, trailer)
     VALUES ((SELECT id FROM categorii WHERE nume = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      date.categorie,
      date.titlu,
      date.format,
      date.an ?? null,
      date.durata ?? null,
      date.durataEp ?? null,
      date.sezoane ? JSON.stringify(date.sezoane) : null,
      date.descriere ?? null,
      date.imdb ?? null,
      date.poster ?? null,
      date.trailer ?? null,
    ],
  );
  res.status(201).json(await getTitlu(result.insertId));
});

export default router;
