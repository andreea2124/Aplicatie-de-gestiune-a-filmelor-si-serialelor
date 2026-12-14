import { Link } from "react-router-dom";
import { FORMATE } from "../constants.js";
import { recomandari } from "../logica.js";
import AfisCatalog from "./AfisCatalog.jsx";
import styles from "./Recomandari.module.css";

// „Because you liked X”: rânduri de titluri din catalog, pornind de la titlurile notate cu 4-5 stele
// în My List (vezi recomandari în logica.js). Fără titluri notate, panoul explică de ce e gol.
export default function Recomandari({ lista, catalog, idsInLista, onAdauga }) {
  const randuri = recomandari(lista, catalog);

  return (
    <section className={`panel ${styles.recomandari}`} aria-labelledby="titlu-recomandari">
      <div className="panel-head">
        <h2 id="titlu-recomandari">Picked for you</h2>
        <span className="panel-sub">based on the titles you rated 4 or 5 stars</span>
      </div>

      {randuri.length === 0 ? (
        <p className={styles.empty}>
          Rate a few titles you have watched with 4 or 5 stars, and you will get suggestions here.
        </p>
      ) : (
        randuri.map(({ sursa, titluri }) => (
          <div key={sursa.id} className={styles.rand}>
            <h3>
              Because you liked <Link to={`/catalog/${sursa.id}`}>{sursa.titlu}</Link>
              <small>
                {sursa.categorie} · {FORMATE.find((f) => f.id === sursa.format)?.eticheta}
              </small>
            </h3>
            <ul className={styles.posters}>
              {titluri.map((t) => (
                <AfisCatalog key={t.id} titlu={t} inLista={idsInLista.includes(t.id)} onAdauga={onAdauga} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
