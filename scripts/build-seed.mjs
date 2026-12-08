// Generează database/seed.sql (datele de test) din backend/src/data/:
// catalog.json (catalogul) și lista-initiala.json (My List la prima pornire, pentru utilizatorii
// demo din schema.sql: fără user_id în fișier = Ana, id 1; user_id 2 = Bogdan).
// Rulare, din rădăcină: node scripts/build-seed.mjs
// Apoi: docker compose down -v, docker compose up -d
import { readFileSync, writeFileSync } from "node:fs";
import { CATEGORII } from "../backend/src/validation.js";

const citeste = (cale) => JSON.parse(readFileSync(new URL(cale, import.meta.url), "utf8"));
const catalog = citeste("../backend/src/data/catalog.json");
const lista = citeste("../backend/src/data/lista-initiala.json");

// Valoare JS -> literal SQL (datele sunt ale noastre, nu vin de la client)
function sql(v) {
  if (v === undefined || v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  const text = Array.isArray(v) ? JSON.stringify(v) : v;
  return `'${text.replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
}

// id-urile categoriilor sunt pozițiile din CATEGORII (ca în schema.sql)
const idCategorie = (nume) => (CATEGORII.includes(nume) ? CATEGORII.indexOf(nume) + 1 : null);

function inserare(tabel, coloane, randuri) {
  const valori = randuri.map((r) => `  (${coloane.map((c) => sql(r[c])).join(", ")})`);
  return `INSERT INTO ${tabel} (${coloane.join(", ")}) VALUES\n${valori.join(",\n")};\n`;
}

const randCatalog = catalog.map((t) => ({ ...t, categorie_id: idCategorie(t.categorie) }));
const randLista = lista.map((f) => ({
  user_id: 1,
  rating: 0,
  manual: false,
  ...f,
  categorie_id: idCategorie(f.categorie),
}));

const text = [
  "-- Date de test, generate de scripts/build-seed.mjs. Nu se editează de mână.",
  "SET NAMES utf8mb4;",
  "USE plot;",
  "",
  inserare(
    "catalog",
    ["id", "categorie_id", "titlu", "format", "an", "durata", "durataEp", "sezoane", "descriere", "imdb", "poster"],
    randCatalog,
  ),
  inserare(
    "lista",
    ["id", "user_id", "categorie_id", "catalogId", "titlu", "vizionat", "format", "rating", "episoade", "manual"],
    randLista,
  ),
].join("\n");

writeFileSync(new URL("../database/seed.sql", import.meta.url), text, "utf8");
console.log(`database/seed.sql: ${randCatalog.length} titles in the catalog, ${randLista.length} in My List`);
