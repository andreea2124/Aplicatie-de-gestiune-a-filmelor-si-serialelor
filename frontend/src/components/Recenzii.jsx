import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { fetchRecenzii, salveazaRecenzie, stergeRecenzie } from "../api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { formateazaData } from "../logica.js";
import styles from "./Recenzii.module.css";

const TEXT_MAX = 1000; // ca pe server

// Stele doar de citit: ★★★★☆
function SteleFixe({ n }) {
  return (
    <span className={styles.stars} role="img" aria-label={`${n} out of 5 stars`}>
      {"★".repeat(n)}
      <span className={styles.off}>{"★".repeat(5 - n)}</span>
    </span>
  );
}

// Recenziile unui titlu din catalog și nota comunității (media ratingurilor din My List ale tuturor).
// ratingulMeu = ratingul utilizatorului din My List (0 sau lipsă = nenotat); când se schimbă, nota
// comunității se cere din nou. Un utilizator are cel mult o recenzie pe titlu, cu stelele din My List.
export default function Recenzii({ catalogId, ratingulMeu = 0 }) {
  const { user } = useAuth();
  const location = useLocation();
  const [date, setDate] = useState(null); // { medie, numarNote, recenzii }
  const [error, setError] = useState(null);
  const [editare, setEditare] = useState(false);
  const [text, setText] = useState("");
  const [eroareForm, setEroareForm] = useState("");
  const [trimite, setTrimite] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchRecenzii(catalogId)
      .then((d) => {
        if (!ignore) {
          setDate(d);
          setError(null);
        }
      })
      .catch((err) => !ignore && setError(err.message));
    return () => {
      ignore = true;
    };
  }, [catalogId, ratingulMeu]);

  if (error) {
    return (
      <section className={styles.recenzii} aria-labelledby="titlu-recenzii">
        <h3 id="titlu-recenzii" className={styles.heading}>
          Reviews
        </h3>
        <p className="error">Could not load the reviews: {error}</p>
      </section>
    );
  }
  if (!date) return null;

  const aMea = user ? date.recenzii.find((r) => r.userId === user.id) : null;
  const celelalte = date.recenzii.filter((r) => r !== aMea);
  const arataForm = user && (!aMea || editare);

  function incepeEditarea() {
    setText(aMea?.text ?? "");
    setEroareForm("");
    setEditare(true);
  }

  async function salveaza(e) {
    e.preventDefault();
    const curat = text.trim();
    if (!curat) {
      setEroareForm("Write a few words first.");
      return;
    }
    setTrimite(true);
    try {
      const recenzie = await salveazaRecenzie(catalogId, curat);
      setDate((d) => ({ ...d, recenzii: [recenzie, ...d.recenzii.filter((r) => r.id !== recenzie.id)] }));
      setEditare(false);
      setText("");
      setEroareForm("");
    } catch (err) {
      setEroareForm(err.message);
    } finally {
      setTrimite(false);
    }
  }

  async function sterge() {
    if (!window.confirm("Delete your review?")) return;
    setTrimite(true);
    try {
      await stergeRecenzie(catalogId);
      setDate((d) => ({ ...d, recenzii: d.recenzii.filter((r) => r.id !== aMea.id) }));
      setEditare(false);
    } catch (err) {
      setEroareForm(err.message);
    } finally {
      setTrimite(false);
    }
  }

  // o recenzie din listă; cea proprie are și butoanele Edit și Delete
  function recenzie(r, aUtilizatorului = false) {
    return (
      <li key={r.id} className={aUtilizatorului ? `${styles.item} ${styles.mine}` : styles.item}>
        <div className={styles.avatar} aria-hidden="true">
          {r.nume.trim().charAt(0).toUpperCase()}
        </div>
        <div className={styles.body}>
          <p className={styles.meta}>
            <b>{r.nume}</b>
            {aUtilizatorului && <span className={styles.you}>You</span>}
            {r.rating ? <SteleFixe n={r.rating} /> : <span className={styles.noRating}>not rated</span>}
            <span className={styles.date}>{formateazaData(r.updated_at ?? r.created_at)}</span>
          </p>
          <p className={styles.text}>{r.text}</p>
          {aUtilizatorului && (
            <span className={styles.tools}>
              <button type="button" className={styles.link} onClick={incepeEditarea} disabled={trimite}>
                Edit
              </button>
              <button type="button" className={`${styles.link} ${styles.danger}`} onClick={sterge} disabled={trimite}>
                Delete
              </button>
            </span>
          )}
        </div>
      </li>
    );
  }

  return (
    <section className={styles.recenzii} aria-labelledby="titlu-recenzii">
      <div className={styles.head}>
        <h3 id="titlu-recenzii" className={styles.heading}>
          Reviews <small>{date.recenzii.length}</small>
        </h3>
        <div className={styles.score} title="The average of the ratings Plot users gave this title in My List">
          {date.medie !== null ? (
            <>
              <b>★ {date.medie.toFixed(1)}</b>
              <span>
                from {date.numarNote} Plot {date.numarNote === 1 ? "rating" : "ratings"}
              </span>
            </>
          ) : (
            <span>No Plot ratings yet</span>
          )}
        </div>
      </div>

      {arataForm && (
        <form className={styles.form} onSubmit={salveaza} noValidate>
          <label htmlFor={`recenzie-${catalogId}`} className="sr-only">
            Your review
          </label>
          <textarea
            id={`recenzie-${catalogId}`}
            value={text}
            maxLength={TEXT_MAX}
            rows={3}
            placeholder="What did you think? No spoilers, please."
            onChange={(e) => setText(e.target.value)}
          />
          <div className={styles.formFoot}>
            <span className={styles.hint}>
              {ratingulMeu > 0 ? (
                <>
                  Your stars from My List: <SteleFixe n={ratingulMeu} />
                </>
              ) : (
                "Your stars come from your rating in My List."
              )}
              <span className={styles.counter}>
                {text.length}/{TEXT_MAX}
              </span>
            </span>
            <span className={styles.buttons}>
              {editare && (
                <button type="button" className="btn" onClick={() => setEditare(false)} disabled={trimite}>
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={trimite}>
                {trimite ? "Saving..." : aMea ? "Save review" : "Post review"}
              </button>
            </span>
          </div>
          {eroareForm && <p className="error">{eroareForm}</p>}
        </form>
      )}

      {!user && (
        <p className={styles.login}>
          <Link to="/login" state={{ from: location }}>
            Log in
          </Link>{" "}
          to write a review.
        </p>
      )}

      {date.recenzii.length === 0 ? (
        <p className={styles.empty}>No reviews yet{user ? " - be the first." : "."}</p>
      ) : (
        <ul className={styles.list}>
          {aMea && !editare && recenzie(aMea, true)}
          {celelalte.map((r) => recenzie(r))}
        </ul>
      )}
    </section>
  );
}
