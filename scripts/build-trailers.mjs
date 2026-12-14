// Adaugă în catalog trailerul fiecărui titlu (id-ul video-ului de pe YouTube), de la TMDB.
// Rulare, din rădăcina proiectului:  node scripts/build-trailers.mjs   (apoi node scripts/build-seed.mjs)
//
// Cheia TMDB se citește ca la build-posters.mjs: variabila de mediu TMDB_API_KEY sau scripts/.env.local.
// În catalog se salvează doar id-ul YouTube (de exemplu "YoHD9XEInc0"), deci aplicația arată trailerul
// și fără cheie: pagina titlului îl deschide de pe youtube-nocookie.com.
//
// Titlurile care au deja `trailer` se sar; cu --refa se cer din nou toate.
// Pași: /find/{imdb_id} (id-ul TMDB și tipul: film sau serial), apoi /{tip}/{id}/videos.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPTS = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(SCRIPTS, "..", "backend", "src", "data", "catalog.json");
const REFA = process.argv.includes("--refa");

function citesteCheia() {
  if (process.env.TMDB_API_KEY) return process.env.TMDB_API_KEY.trim();
  const fisier = path.join(SCRIPTS, ".env.local");
  if (fs.existsSync(fisier)) {
    const linie = fs.readFileSync(fisier, "utf8").split(/\r?\n/).find((l) => l.trim().startsWith("TMDB_API_KEY="));
    if (linie) return linie.slice(linie.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  }
  return null;
}

const cheie = citesteCheia();
if (!cheie) {
  console.error("Lipsește cheia TMDB. Pune în scripts/.env.local linia  TMDB_API_KEY=cheia_ta  (sau variabila de mediu).");
  process.exit(1);
}
const BEARER = cheie.length > 60;

const somn = (ms) => new Promise((r) => setTimeout(r, ms));

async function tmdb(cale, parametri = {}, incercari = 6) {
  const url = new URL(`https://api.themoviedb.org/3${cale}`);
  if (!BEARER) url.searchParams.set("api_key", cheie);
  for (const [k, v] of Object.entries(parametri)) url.searchParams.set(k, v);
  for (let i = 0; i < incercari; i++) {
    try {
      const res = await fetch(url, { headers: BEARER ? { Authorization: `Bearer ${cheie}` } : {} });
      if (res.status === 401) throw new Error("Cheia TMDB e respinsă (401). Verific-o în scripts/.env.local.");
      if (res.status === 404) return null;
      if (res.status === 429) {
        await somn((Number(res.headers.get("retry-after")) || 2) * 1000);
        continue;
      }
      if (!res.ok) {
        await somn(1000 * (i + 1));
        continue;
      }
      return await res.json();
    } catch (err) {
      if (err.message.includes("401")) throw err;
      await somn(1000 * (i + 1));
    }
  }
  return null;
}

// Cel mai bun video: trailerul oficial, apoi orice trailer, apoi un teaser; doar de pe YouTube.
function alegeTrailer(videos = []) {
  const yt = videos.filter((v) => v.site === "YouTube" && /^[A-Za-z0-9_-]{11}$/.test(v.key ?? ""));
  const scor = (v) => (v.type === "Trailer" ? 4 : v.type === "Teaser" ? 1 : 0) + (v.official ? 2 : 0);
  const buni = yt.filter((v) => scor(v) > 0).sort((a, b) => scor(b) - scor(a));
  return buni[0]?.key ?? null;
}

const catalog = JSON.parse(fs.readFileSync(CATALOG, "utf8"));
const deFacut = catalog.filter((t) => t.imdb && (REFA || !t.trailer));
console.log(`${deFacut.length} titluri fără trailer din ${catalog.length}`);

let gata = 0;
let gasite = 0;
const lipsa = [];

async function lucrator() {
  while (deFacut.length) {
    const t = deFacut.shift();
    const rez = await tmdb(`/find/${t.imdb}`, { external_source: "imdb_id" });
    const serial = t.format === "series" || Boolean(t.sezoane);
    const tv = (rez?.tv_results ?? []).map((x) => ({ tip: "tv", id: x.id }));
    const film = (rez?.movie_results ?? []).map((x) => ({ tip: "movie", id: x.id }));
    const gasit = (serial ? [...tv, ...film] : [...film, ...tv])[0];
    let trailer = null;
    if (gasit) {
      // întâi videoclipurile în engleză; dacă nu e niciunul bun, toate
      const en = await tmdb(`/${gasit.tip}/${gasit.id}/videos`, { language: "en-US" });
      trailer = alegeTrailer(en?.results);
      if (!trailer) {
        const toate = await tmdb(`/${gasit.tip}/${gasit.id}/videos`);
        trailer = alegeTrailer(toate?.results);
      }
    }
    if (trailer) {
      t.trailer = trailer;
      gasite++;
    } else {
      lipsa.push(t.titlu);
    }
    if (++gata % 100 === 0) {
      fs.writeFileSync(CATALOG, JSON.stringify(catalog, null, 2) + "\n");
      console.log(`${gata} gata, ${gasite} cu trailer`);
    }
  }
}

await Promise.all(Array.from({ length: 5 }, lucrator));
fs.writeFileSync(CATALOG, JSON.stringify(catalog, null, 2) + "\n");
console.log(`Gata: ${gasite} trailere noi, ${lipsa.length} fără trailer.`);
if (lipsa.length) console.log(`Fără trailer: ${lipsa.slice(0, 40).join(", ")}${lipsa.length > 40 ? "..." : ""}`);
console.log(`În total: ${catalog.filter((t) => t.trailer).length}/${catalog.length} titluri au trailer.`);
