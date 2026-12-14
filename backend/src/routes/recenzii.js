import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { parseId } from "../validation.js";

// Recenziile unui titlu din catalog: /filme/:id/recenzii
// Citirea e publică; scrierea și ștergerea cer cont și privesc doar recenzia proprie (req.user.id).
// Nota nu stă în recenzie: e ratingul din My List al autorului, deci un utilizator are o singură
// notă pentru un titlu. Nota comunității = media ratingurilor din My List ale tuturor utilizatorilor.
const router = Router({ mergeParams: true });

const TEXT_MAX = 1000; // ca în tabela recenzii

const SELECT_RECENZIE = `
  SELECT r.id, r.user_id AS userId, u.nume, r.text, r.created_at, r.updated_at,
         (SELECT MAX(l.rating) FROM lista l
           WHERE l.user_id = r.user_id AND l.catalogId = r.catalog_id AND l.rating > 0) AS rating
  FROM recenzii r
  JOIN users u ON u.id = r.user_id
`;

// rating = null când autorul nu a notat titlul în My List
const mapRecenzie = ({ rating, ...r }) => ({ ...r, rating: rating ?? null });

// Validează :id și verifică dacă titlul există, sau răspunde cu 400 / 404
async function idTitlu(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return null;
  }
  const [rows] = await pool.query("SELECT id FROM catalog WHERE id = ?", [id]);
  if (rows.length === 0) {
    res.status(404).json({ error: "Title not found" });
    return null;
  }
  return id;
}

// GET /filme/:id/recenzii -> { medie, numarNote, recenzii: [...] }, cele mai noi întâi
router.get("/", async (req, res) => {
  const id = await idTitlu(req, res);
  if (!id) return;
  const [[nota]] = await pool.query(
    "SELECT AVG(rating) AS medie, COUNT(*) AS numar FROM lista WHERE catalogId = ? AND rating > 0",
    [id],
  );
  const [rows] = await pool.query(`${SELECT_RECENZIE} WHERE r.catalog_id = ? ORDER BY r.updated_at DESC, r.id DESC`, [
    id,
  ]);
  res.json({
    medie: nota.numar > 0 ? Math.round(Number(nota.medie) * 10) / 10 : null,
    numarNote: Number(nota.numar),
    recenzii: rows.map(mapRecenzie),
  });
});

// PUT /filme/:id/recenzii { text } -> scrie sau înlocuiește recenzia utilizatorului (201 nouă, 200 modificată)
router.put("/", requireAuth, async (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) return res.status(400).json({ error: "text is required" });
  if (text.length > TEXT_MAX) {
    return res.status(400).json({ error: `text must have at most ${TEXT_MAX} characters` });
  }
  const id = await idTitlu(req, res);
  if (!id) return;
  // UNIQUE (user_id, catalog_id): a doua recenzie a aceluiași utilizator o înlocuiește pe prima
  const [result] = await pool.query(
    `INSERT INTO recenzii (user_id, catalog_id, text) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE text = VALUES(text)`,
    [req.user.id, id, text],
  );
  const [rows] = await pool.query(`${SELECT_RECENZIE} WHERE r.catalog_id = ? AND r.user_id = ?`, [id, req.user.id]);
  // affectedRows: 1 = rând nou, 2 = rând modificat, 0 = același text
  res.status(result.affectedRows === 1 ? 201 : 200).json(mapRecenzie(rows[0]));
});

// DELETE /filme/:id/recenzii -> șterge recenzia utilizatorului
router.delete("/", requireAuth, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  const [result] = await pool.query("DELETE FROM recenzii WHERE catalog_id = ? AND user_id = ?", [id, req.user.id]);
  if (result.affectedRows === 0) return res.status(404).json({ error: "Review not found" });
  res.status(204).end();
});

export default router;
