import express from "express";
import cors from "cors";
import { requireAuth } from "./middleware/auth.js";
import authRouter from "./routes/auth.js";
import categoriiRouter from "./routes/categorii.js";
import cautaRouter from "./routes/cauta.js";
import filmeRouter from "./routes/filme.js";
import listaRouter from "./routes/lista.js";

const app = express();

// CORS: browserul blochează cererile de pe :5173 către :3001
// dacă serverul nu spune explicit că le permite
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }));

// Transformă corpul JSON al cererii în req.body
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter); // înregistrare, autentificare, utilizatorul curent
app.use("/filme", filmeRouter); // catalogul: citire publică, adăugare doar cu token
// Tot ce e sub /lista cere un token valid
app.use("/lista", requireAuth, listaRouter); // My List, CRUD
app.use("/categorii", categoriiRouter);
app.use("/cauta", requireAuth, cautaRouter); // sugestii și detalii de la TMDB, pentru formularul „Custom title”

// Rută necunoscută
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Tratare centralizată a erorilor (Express 5 trimite aici și erorile async,
// iar un JSON invalid în corp ajunge aici cu status 400)
app.use((err, req, res, next) => {
  // Cheie străină invalidă, de exemplu un categorie_id care nu există
  if (err.code === "ER_NO_REFERENCED_ROW_2") {
    const categorie = err.sqlMessage?.includes("categorie_id");
    return res.status(400).json({ error: categorie ? "Category does not exist" : "Catalog title does not exist" });
  }
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: status === 500 ? "Internal server error" : err.message });
});

export default app;
