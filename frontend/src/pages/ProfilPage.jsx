import { startTransition, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { actualizeazaProfil, fetchMe, fetchRecenziileMele, schimbaParola, stergeCont } from "../api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import Afis from "../components/Afis.jsx";
import { CATEGORII } from "../constants.js";
import { formateazaData, statistici } from "../logica.js";
import { useLista } from "../useLista.js";
import { useTitlu } from "../useTitlu.js";
import styles from "./ProfilPage.module.css";

const PAROLA_MIN = 8; // ca pe server

const formatLuna = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

// Pagina de profil (/profil, doar cu cont): un rezumat al listei, recenziile proprii,
// schimbarea numelui și a parolei și ștergerea contului.
export default function ProfilPage() {
  useTitlu("Your profile");
  const { user, actualizeazaUser, logout } = useAuth();
  const { listaCompleta, loading } = useLista();
  const navigate = useNavigate();

  const [membruDin, setMembruDin] = useState(null);
  const [recenzii, setRecenzii] = useState(null);
  const [eroareRecenzii, setEroareRecenzii] = useState(null);

  // numele
  const [nume, setNume] = useState(user.nume);
  const [mesajNume, setMesajNume] = useState(null); // { ok, text }
  const [salveazaNume, setSalveazaNume] = useState(false);

  // parola
  const [parola, setParola] = useState("");
  const [parolaNoua, setParolaNoua] = useState("");
  const [confirmare, setConfirmare] = useState("");
  const [mesajParola, setMesajParola] = useState(null);
  const [salveazaParola, setSalveazaParola] = useState(false);

  // ștergerea contului
  const [parolaStergere, setParolaStergere] = useState("");
  const [eroareStergere, setEroareStergere] = useState("");
  const [sterge, setSterge] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchMe()
      .then((u) => !ignore && setMembruDin(u.created_at))
      .catch(() => {});
    fetchRecenziileMele()
      .then((r) => !ignore && setRecenzii(r))
      .catch((err) => !ignore && setEroareRecenzii(err.message));
    return () => {
      ignore = true;
    };
  }, []);

  async function handleNume(e) {
    e.preventDefault();
    const curat = nume.trim();
    if (!curat) return setMesajNume({ ok: false, text: "The name cannot be empty." });
    if (curat === user.nume) return setMesajNume(null);
    setSalveazaNume(true);
    try {
      const actualizat = await actualizeazaProfil(curat);
      actualizeazaUser({ nume: actualizat.nume });
      setNume(actualizat.nume);
      setMesajNume({ ok: true, text: "Name saved." });
    } catch (err) {
      setMesajNume({ ok: false, text: err.message });
    } finally {
      setSalveazaNume(false);
    }
  }

  async function handleParola(e) {
    e.preventDefault();
    if (!parola) return setMesajParola({ ok: false, text: "Enter your current password." });
    if (parolaNoua.length < PAROLA_MIN) {
      return setMesajParola({ ok: false, text: `The new password needs at least ${PAROLA_MIN} characters.` });
    }
    if (parolaNoua !== confirmare) return setMesajParola({ ok: false, text: "The new passwords do not match." });
    setSalveazaParola(true);
    try {
      await schimbaParola(parola, parolaNoua);
      setParola("");
      setParolaNoua("");
      setConfirmare("");
      setMesajParola({ ok: true, text: "Password changed." });
    } catch (err) {
      setMesajParola({ ok: false, text: err.message });
    } finally {
      setSalveazaParola(false);
    }
  }

  async function handleStergere(e) {
    e.preventDefault();
    if (!parolaStergere) return setEroareStergere("Enter your password to confirm.");
    if (!window.confirm("Delete your account, your list and your reviews? This cannot be undone.")) return;
    setSterge(true);
    try {
      await stergeCont(parolaStergere);
      // ca la „Log out”: ieșirea și navigarea în aceeași tranziție
      startTransition(() => {
        logout();
        navigate("/login", { replace: true });
      });
    } catch (err) {
      setEroareStergere(err.message);
      setSterge(false);
    }
  }

  const s = loading ? null : statistici(listaCompleta, CATEGORII);
  const cifre = s && [
    { valoare: s.total, eticheta: "In My List" },
    { valoare: s.vazute, eticheta: "Watched" },
    { valoare: Math.round(s.minute / 60), eticheta: "Hours watched" },
    { valoare: s.notate ? `★ ${s.medie.toFixed(1)}` : "–", eticheta: "Average rating" },
    { valoare: recenzii?.length ?? "–", eticheta: "Reviews" },
    { valoare: s.peCategorie[0]?.categorie ?? "–", eticheta: "Favourite category" },
  ];

  return (
    <div className={styles.profil}>
      <section className={`panel ${styles.card}`}>
        <div className={styles.avatar} aria-hidden="true">
          {user.nume.trim().charAt(0).toUpperCase()}
        </div>
        <div className={styles.who}>
          <h2>{user.nume}</h2>
          <p>
            {user.email}
            {membruDin && ` · member since ${formatLuna.format(new Date(membruDin))}`}
          </p>
        </div>
        {cifre && (
          <ul className={styles.cifre} aria-label="Your list in numbers">
            {cifre.map((c) => (
              <li key={c.eticheta}>
                <b>{c.valoare}</b>
                <span>{c.eticheta}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`panel ${styles.reviews}`} aria-labelledby="titlu-recenziile-mele">
        <div className="panel-head">
          <h2 id="titlu-recenziile-mele">Your reviews</h2>
          {recenzii && <span className="panel-sub">{recenzii.length}</span>}
        </div>
        {eroareRecenzii && <p className="error">Could not load your reviews: {eroareRecenzii}</p>}
        {recenzii && recenzii.length === 0 && (
          <p className={styles.muted}>
            You have not written any reviews yet. Open a title from the <Link to="/catalog">catalog</Link> and tell
            others what you think.
          </p>
        )}
        {recenzii && recenzii.length > 0 && (
          <ul className={styles.reviewList}>
            {recenzii.map((r) => (
              <li key={r.id}>
                <Link to={`/catalog/${r.catalogId}`} className={styles.reviewThumb} aria-label={r.titlu}>
                  <Afis titlu={{ id: r.catalogId, titlu: r.titlu, poster: r.poster }} />
                </Link>
                <div>
                  <Link to={`/catalog/${r.catalogId}`} className={styles.reviewTitle}>
                    {r.titlu}
                  </Link>
                  <span className={styles.reviewDate}>{formateazaData(r.updated_at ?? r.created_at)}</span>
                  <p>{r.text}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.settings}>
        <section className="panel" aria-labelledby="titlu-nume">
          <h2 id="titlu-nume">Name</h2>
          <form className={styles.form} onSubmit={handleNume} noValidate>
            <label>
              Display name
              <input value={nume} maxLength={100} onChange={(e) => setNume(e.target.value)} autoComplete="name" />
            </label>
            {mesajNume && <p className={mesajNume.ok ? styles.ok : "error"}>{mesajNume.text}</p>}
            <button type="submit" className="btn btn-primary" disabled={salveazaNume}>
              {salveazaNume ? "Saving..." : "Save name"}
            </button>
          </form>
        </section>

        <section className="panel" aria-labelledby="titlu-parola">
          <h2 id="titlu-parola">Password</h2>
          <form className={styles.form} onSubmit={handleParola} noValidate>
            <label>
              Current password
              <input
                type="password"
                value={parola}
                onChange={(e) => setParola(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            <label>
              New password
              <input
                type="password"
                value={parolaNoua}
                onChange={(e) => setParolaNoua(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label>
              Confirm the new password
              <input
                type="password"
                value={confirmare}
                onChange={(e) => setConfirmare(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            {mesajParola && <p className={mesajParola.ok ? styles.ok : "error"}>{mesajParola.text}</p>}
            <button type="submit" className="btn btn-primary" disabled={salveazaParola}>
              {salveazaParola ? "Saving..." : "Change password"}
            </button>
          </form>
        </section>

        <section className={`panel ${styles.danger}`} aria-labelledby="titlu-stergere">
          <h2 id="titlu-stergere">Delete account</h2>
          <p className={styles.muted}>
            Your list, notes and reviews are deleted for good. Titles you added to the catalog stay, because the catalog
            is shared.
          </p>
          <form className={styles.form} onSubmit={handleStergere} noValidate>
            <label>
              Password
              <input
                type="password"
                value={parolaStergere}
                onChange={(e) => setParolaStergere(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            {eroareStergere && <p className="error">{eroareStergere}</p>}
            <button type="submit" className={styles.deleteBtn} disabled={sterge}>
              {sterge ? "Deleting..." : "Delete my account"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
