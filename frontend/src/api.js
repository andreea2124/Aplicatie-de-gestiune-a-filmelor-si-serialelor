// Toate cererile HTTP stau aici; componentele nu apelează fetch direct.
// Backend propriu (Express, folderul backend/). Resurse: /filme = catalogul (cu /filme/:id/recenzii), /categorii,
// /lista = My List (citire, adăugare, modificare, ștergere, ordinea din Up next), /auth = contul.
export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

const TOKEN_KEY = "plot_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// AuthProvider înregistrează aici o funcție de ieșire din cont, pentru 401
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// Funcție comună: trimite JSON (și token-ul, dacă există) și aruncă eroare dacă răspunsul nu este 2xx
async function request(path, options = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    // fetch aruncă TypeError ("Failed to fetch") când serverul nu răspunde deloc
    throw new Error("Could not reach the server. Is the backend running (`npm run dev` in backend/)?");
  }
  if (!res.ok) {
    // API-ul propriu răspunde cu { error: "..." }; fără corp JSON se folosește mesajul generic
    const body = await res.json().catch(() => ({}));
    // Token expirat sau invalid pe o rută protejată: ieșire din cont
    if (res.status === 401 && token && !path.startsWith("/auth/")) {
      onUnauthorized();
    }
    const err = new Error(body.error || `Server error: ${res.status}`);
    err.status = res.status; // ca interfața să poată reacționa diferit la 404
    throw err;
  }
  // 204 No Content nu are corp
  return res.status === 204 ? null : res.json();
}

// Autentificare
export function login(email, parola) {
  return request("/auth/login", { method: "POST", body: JSON.stringify({ email, parola }) });
}

export function register(nume, email, parola) {
  return request("/auth/register", { method: "POST", body: JSON.stringify({ nume, email, parola }) });
}

export function fetchMe() {
  return request("/auth/me");
}

// Pagina de profil
export function actualizeazaProfil(nume) {
  return request("/auth/me", { method: "PATCH", body: JSON.stringify({ nume }) });
}

export function schimbaParola(parola, parolaNoua) {
  return request("/auth/me/parola", { method: "PUT", body: JSON.stringify({ parola, parolaNoua }) });
}

export function stergeCont(parola) {
  return request("/auth/me", { method: "DELETE", body: JSON.stringify({ parola }) });
}

export function fetchRecenziileMele() {
  return request("/auth/me/recenzii");
}

export function fetchFilme() {
  return request("/filme");
}

export function fetchCategorii() {
  return request("/categorii");
}

export function fetchLista() {
  return request("/lista");
}

export function createFilm(film) {
  return request("/lista", { method: "POST", body: JSON.stringify(film) });
}

export function updateFilm(id, changes) {
  return request(`/lista/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function deleteFilm(id) {
  return request(`/lista/${id}`, { method: "DELETE" });
}

// Noua ordine din „Up next” (id-uri din My List); serverul întoarce toată lista
export function salveazaOrdine(ids) {
  return request("/lista/ordine", { method: "PUT", body: JSON.stringify({ ids }) });
}

// Un singur element din My List (pagina de detaliu): GET /lista/:id
export function fetchElement(id) {
  return request(`/lista/${id}`);
}

// Adaugă un titlu în catalog: POST /filme. Serverul întoarce titlul cu id (201), sau pe cel existent (200).
export function createTitluCatalog(titlu) {
  return request("/filme", { method: "POST", body: JSON.stringify(titlu) });
}

// Sugestii de titluri de la TMDB, prin backend (formularul „Custom title”): GET /cauta?q=...
export function cautaTitluri(text) {
  return request(`/cauta?q=${encodeURIComponent(text)}`);
}

// Detaliile titlului ales (an, durată sau sezoane, descriere, poster...): GET /cauta/:tip/:id
export function detaliiTitlu(tip, id) {
  return request(`/cauta/${tip}/${id}`);
}

// Recenziile unui titlu și nota comunității: GET /filme/:id/recenzii -> { medie, numarNote, recenzii }
export function fetchRecenzii(catalogId) {
  return request(`/filme/${catalogId}/recenzii`);
}

// Scrie sau înlocuiește recenzia proprie
export function salveazaRecenzie(catalogId, text) {
  return request(`/filme/${catalogId}/recenzii`, { method: "PUT", body: JSON.stringify({ text }) });
}

export function stergeRecenzie(catalogId) {
  return request(`/filme/${catalogId}/recenzii`, { method: "DELETE" });
}

// Un singur titlu din catalog: GET /filme/:id
export function fetchTitluCatalog(id) {
  return request(`/filme/${id}`);
}
