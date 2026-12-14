import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext.jsx";
import { ListaContext } from "./ListaContext.js";
import {
  createFilm,
  createTitluCatalog,
  deleteFilm,
  fetchCategorii,
  fetchFilme,
  fetchLista,
  salveazaOrdine,
  updateFilm,
} from "./api.js";
import {
  completeazaDinCatalog,
  dinCatalog,
  existaTitlu,
  idsDinCatalog,
  inlocuieste,
  pozitieNoua,
  ratingNou,
  schimbareEpisoade,
  schimbareVizionat,
  stergeFilm,
  titluDinFormular,
} from "./logica.js";

// Ține într-un singur loc My List și catalogul (de la server) și toate acțiunile asupra lor,
// ca să nu se reîncarce la fiecare schimbare de pagină și ca ferestrele din antet să meargă pe orice pagină.
// Orice modificare merge întâi la server, apoi în state, cu obiectul întors de server.
export default function ListaProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null; // null = vizitator: vede doar catalogul
  const navigate = useNavigate();
  const location = useLocation();
  const [filme, setFilme] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [categorii, setCategorii] = useState([]); // { id, nume }, din tabela categorii
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [listaPentru, setListaPentru] = useState(null); // al cui este My List deja încărcat
  // erorile de la încărcare (nu e ce arăta) și eroarea unei acțiuni (lista rămâne pe ecran)
  const [eroareCatalog, setEroareCatalog] = useState(null);
  const [eroareLista, setEroareLista] = useState(null);
  const [eroareActiune, setEroareActiune] = useState(null);
  // cereri în curs: id-uri din listă (bifare, rating, ștergere) și id-uri din catalog (adăugare)
  const [idsOcupate, setIdsOcupate] = useState([]);
  const [seAdauga, setSeAdauga] = useState([]);
  // mesajul scurt de jos: { prefix, titlu, text, actiune? }
  const [toast, setToast] = useState(null);
  const timerToast = useRef(null);
  // filtrul de status din My List; stă aici ca să-l poată schimba și cifrele din antet (Layout)
  const [statusLista, setStatusLista] = useState("toate");

  // La schimbarea contului nu rămâne nimic de la utilizatorul dinainte (nici „Undo”).
  // Se face în timpul randării, ca lista veche să nu apară nicio clipă.
  const [proprietar, setProprietar] = useState(userId);
  if (proprietar !== userId) {
    setProprietar(userId);
    setFilme([]);
    setListaPentru(null);
    setEroareLista(null);
    setEroareActiune(null);
    setIdsOcupate([]);
    setSeAdauga([]);
    setToast(null);
    setStatusLista("toate");
  }

  // Catalogul și categoriile sunt publice: se cer o singură dată
  useEffect(() => {
    let ignore = false; // nu se setează state dacă aplicația s-a închis între timp

    async function load() {
      try {
        const [dateCatalog, dateCategorii] = await Promise.all([fetchFilme(), fetchCategorii()]);
        if (!ignore) {
          setCatalog(dateCatalog);
          setCategorii(dateCategorii);
        }
      } catch (err) {
        if (!ignore) setEroareCatalog(err.message);
      } finally {
        if (!ignore) setLoadingCatalog(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, []);

  // My List se cere după autentificare și din nou la schimbarea contului
  useEffect(() => {
    if (userId === null) return;
    let ignore = false;

    async function load() {
      try {
        const dateLista = await fetchLista();
        if (!ignore) setFilme(dateLista);
      } catch (err) {
        if (!ignore) setEroareLista(err.message);
      } finally {
        if (!ignore) setListaPentru(userId);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [userId]);

  const loading = loadingCatalog || (userId !== null && listaPentru !== userId);
  const error = eroareCatalog || eroareLista;

  useEffect(() => () => clearTimeout(timerToast.current), []);

  const arataToast = useCallback((mesaj) => {
    clearTimeout(timerToast.current);
    setToast(mesaj);
    timerToast.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const inchideToast = useCallback(() => {
    clearTimeout(timerToast.current);
    setToast(null);
  }, []);

  const deVazut = filme.filter((f) => !f.vizionat).length;
  // lista cu detaliile din catalog (durată, sezoane), pentru afișare, episoade și statistici
  const listaCompleta = completeazaDinCatalog(filme, catalog);
  const idsInLista = [...idsDinCatalog(filme), ...seAdauga];

  // Un element poate dispărea de pe server (șters din alt tab, baza de date resetată).
  // Atunci se aduc din nou lista și catalogul, ca pagina să arate ce are serverul.
  async function sincronizeazaCuServerul() {
    try {
      const [dateCatalog, dateLista] = await Promise.all([fetchFilme(), fetchLista()]);
      setCatalog(dateCatalog);
      setFilme(dateLista);
    } catch {
      // serverul nu răspunde deloc: rămâne mesajul de eroare de mai jos
    }
  }

  // Rulează o cerere marcând cheia ca ocupată; eroarea apare deasupra listei.
  async function cuCerere(setOcupate, cheie, actiune) {
    setOcupate((prev) => [...prev, cheie]);
    try {
      await actiune();
      setEroareActiune(null);
    } catch (err) {
      if (err.status === 404) {
        // elementul nu mai există pe server: lista se reîncarcă
        await sincronizeazaCuServerul();
        setEroareActiune("the item no longer exists on the server, so the list was refreshed.");
      } else {
        setEroareActiune(err.message);
      }
    } finally {
      setOcupate((prev) => prev.filter((k) => k !== cheie));
    }
  }

  // Titlu scris în formular. Nu prinde erorile: ajung înapoi în formular, care le afișează.
  async function handleAdd(date) {
    if (existaTitlu(filme, date.titlu, date.format)) {
      throw new Error("This title is already in your list.");
    }
    if (existaTitlu(catalog, date.titlu, date.format)) {
      throw new Error("This title is already in the catalog - add it from there.");
    }
    // Titlul intră întâi în catalog (cu detaliile găsite la TMDB, dacă s-a ales o sugestie), apoi în
    // My List, ca orice titlu din catalog; elementul din listă primește doar catalogId + câmpurile de bază.
    const categorie = categorii.find((c) => c.id === date.categorie_id)?.nume ?? null;
    const intrare = await createTitluCatalog(titluDinFormular({ ...date, categorie }));
    setCatalog((prev) => (prev.some((t) => t.id === intrare.id) ? prev : [...prev, intrare]));
    if (idsInLista.includes(intrare.id)) {
      throw new Error("This title is already in your list.");
    }
    const creat = await createFilm({ ...dinCatalog(intrare), manual: true }); // serverul întoarce elementul cu id
    setFilme((prev) => [creat, ...prev]); // cele mai noi primele, ca la server
    arataToast({ prefix: "✓", titlu: creat.titlu, text: "added to My List" });
  }

  // Titlu din catalog (sau din Random pick); butonul e blocat cât timp se trimite.
  function handleAdaugaDinCatalog(titlu) {
    if (userId === null) {
      // un vizitator ajunge la login, apoi înapoi la pagina de unde a apăsat
      navigate("/login", { state: { from: location } });
      return;
    }
    if (idsInLista.includes(titlu.id)) return;
    cuCerere(setSeAdauga, titlu.id, async () => {
      const creat = await createFilm(dinCatalog(titlu));
      setFilme((prev) => [creat, ...prev]);
      arataToast({ prefix: "✓", titlu: creat.titlu, text: "added to My List" });
    });
  }

  function handleToggle(id) {
    if (idsOcupate.includes(id)) return; // o cerere pentru element e deja în curs
    const film = listaCompleta.find((f) => f.id === id);
    cuCerere(setIdsOcupate, id, async () => {
      const actualizat = await updateFilm(id, schimbareVizionat(film));
      setFilme((prev) => inlocuieste(prev, actualizat));
    });
  }

  function handleRating(id, n) {
    if (idsOcupate.includes(id)) return;
    const film = filme.find((f) => f.id === id);
    cuCerere(setIdsOcupate, id, async () => {
      const actualizat = await updateFilm(id, { rating: ratingNou(film.rating ?? 0, n) });
      setFilme((prev) => inlocuieste(prev, actualizat));
    });
  }

  // Progresul pe episoade al unui serial; la ultimul episod titlul devine văzut.
  function handleEpisoade(id, nou) {
    if (idsOcupate.includes(id)) return;
    const film = listaCompleta.find((f) => f.id === id);
    cuCerere(setIdsOcupate, id, async () => {
      const actualizat = await updateFilm(id, schimbareEpisoade(film, nou));
      setFilme((prev) => inlocuieste(prev, actualizat));
    });
  }

  // „+ Up next” pe bilet: titlul intră la sfârșitul cozii; apăsat din nou, iese din coadă.
  function handleUpNext(id) {
    if (idsOcupate.includes(id)) return;
    const film = filme.find((f) => f.id === id);
    const ordine = film.ordine != null ? null : pozitieNoua(filme);
    cuCerere(setIdsOcupate, id, async () => {
      const actualizat = await updateFilm(id, { ordine });
      setFilme((prev) => inlocuieste(prev, actualizat));
    });
  }

  // Noua ordine din Up next (după drag-and-drop sau săgeți): serverul întoarce toată lista.
  const [ordineSeSalveaza, setOrdineSeSalveaza] = useState(false);
  async function handleOrdine(ids) {
    if (ordineSeSalveaza) return;
    setOrdineSeSalveaza(true);
    try {
      setFilme(await salveazaOrdine(ids));
      setEroareActiune(null);
    } catch (err) {
      setEroareActiune(err.message);
    } finally {
      setOrdineSeSalveaza(false);
    }
  }

  // Readuce în listă un titlu șters (primește alt id de la server și apare primul).
  async function anuleazaStergerea(film) {
    const faraId = Object.fromEntries(Object.entries(film).filter(([camp]) => camp !== "id"));
    try {
      const creat = await createFilm(faraId);
      setFilme((prev) => [creat, ...prev]);
      arataToast({ prefix: "✓", titlu: creat.titlu, text: "is back in My List" });
    } catch (err) {
      setEroareActiune(err.message);
    }
  }

  // Șterge un element: întâi serverul, apoi state-ul, apoi mesajul cu „Undo”.
  // Arată eroarea mai departe (pagina de detaliu o afișează la ea).
  async function stergeElement(film) {
    await deleteFilm(film.id);
    setFilme((prev) => stergeFilm(prev, film.id));
    arataToast({
      prefix: "Removed",
      titlu: film.titlu,
      text: "",
      actiune: { eticheta: "Undo", onClick: () => anuleazaStergerea(film) },
    });
  }

  function handleDelete(id) {
    if (idsOcupate.includes(id)) return;
    const film = filme.find((f) => f.id === id);
    cuCerere(setIdsOcupate, id, () => stergeElement(film));
  }

  // Pagina de detaliu a modificat un element: îl pune și aici, ca lista să rămână la zi.
  function sincronizeaza(element) {
    setFilme((prev) => inlocuieste(prev, element));
  }

  const value = {
    filme,
    catalog,
    categorii,
    listaCompleta,
    idsInLista,
    deVazut,
    loading,
    error,
    eroareActiune,
    setEroareActiune,
    idsOcupate,
    toast,
    arataToast,
    inchideToast,
    handleAdd,
    handleAdaugaDinCatalog,
    handleToggle,
    handleRating,
    handleEpisoade,
    handleDelete,
    handleUpNext,
    handleOrdine,
    ordineSeSalveaza,
    stergeElement,
    sincronizeaza,
    statusLista,
    setStatusLista,
  };

  return <ListaContext.Provider value={value}>{children}</ListaContext.Provider>;
}
