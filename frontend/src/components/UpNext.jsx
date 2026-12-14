import { useState } from "react";
import { Link } from "react-router-dom";
import { ETICHETE_TIP } from "../constants.js";
import { formateazaDurata, muta, totalEpisoade } from "../logica.js";
import Afis from "./Afis.jsx";
import styles from "./UpNext.module.css";

// „Up next”: coada aleasă de utilizator din My List (butonul „+ Up next” de pe bilete).
// Ordinea se schimbă prin drag-and-drop sau cu săgețile (merg și pe telefon și din tastatură);
// fiecare schimbare merge întâi la server (onOrdine cu noile id-uri), apoi în listă.
// coada = elementele, deja în ordine și completate din catalog (afiș, durată).
export default function UpNext({ coada, ocupat = false, onOrdine, onScoate }) {
  const [tras, setTras] = useState(null); // poziția elementului tras
  const [peste, setPeste] = useState(null); // poziția peste care se află

  function reordoneaza(de, la) {
    const noua = muta(coada, de, la);
    if (noua !== coada) onOrdine(noua.map((f) => f.id));
  }

  function lasa(e, la) {
    e.preventDefault();
    if (tras !== null) reordoneaza(tras, la);
    setTras(null);
    setPeste(null);
  }

  const detaliu = (f) =>
    f.sezoane
      ? `${f.sezoane.length} ${f.sezoane.length === 1 ? "season" : "seasons"} · ${totalEpisoade(f)} ep`
      : f.durata
        ? formateazaDurata(f.durata)
        : "";

  return (
    <section className={`panel ${styles.upNext}`} aria-labelledby="titlu-up-next">
      <div className="panel-head">
        <h2 id="titlu-up-next">Up next</h2>
        <span className="panel-sub">
          {coada.length === 0
            ? "plan what to watch next"
            : `${coada.length} ${coada.length === 1 ? "title" : "titles"} · drag to reorder`}
        </span>
      </div>

      {coada.length === 0 ? (
        <p className={styles.empty}>
          Nothing queued yet. Press <b>+ Up next</b> on a ticket below to line up what you will watch next.
        </p>
      ) : (
        <ol className={ocupat ? `${styles.list} ${styles.saving}` : styles.list}>
          {coada.map((f, i) => (
            <li
              key={f.id}
              className={[styles.item, tras === i && styles.dragging, peste === i && tras !== i && styles.over]
                .filter(Boolean)
                .join(" ")}
              draggable={!ocupat}
              onDragStart={(e) => {
                setTras(i);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(f.id)); // Firefox pornește tragerea doar cu date
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (peste !== i) setPeste(i);
              }}
              onDragLeave={() => peste === i && setPeste(null)}
              onDrop={(e) => lasa(e, i)}
              onDragEnd={() => {
                setTras(null);
                setPeste(null);
              }}
            >
              <span className={styles.grip} aria-hidden="true">
                ⋮⋮
              </span>
              <span className={styles.no}>{i + 1}</span>
              <span className={styles.thumb}>
                <Afis titlu={f} />
              </span>
              <span className={styles.info}>
                <Link to={`/lista/${f.id}`} className={styles.title} draggable={false}>
                  {f.titlu}
                </Link>
                <span className={styles.meta}>
                  <span className={`badge badge-${f.format}`}>{ETICHETE_TIP[f.format]}</span>
                  {detaliu(f)}
                </span>
              </span>
              <span className={styles.tools}>
                <button
                  type="button"
                  onClick={() => reordoneaza(i, i - 1)}
                  disabled={ocupat || i === 0}
                  aria-label={`Move ${f.titlu} up`}
                  title="Move up"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => reordoneaza(i, i + 1)}
                  disabled={ocupat || i === coada.length - 1}
                  aria-label={`Move ${f.titlu} down`}
                  title="Move down"
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => onScoate(f.id)}
                  disabled={ocupat}
                  aria-label={`Remove ${f.titlu} from Up next`}
                  title="Remove from Up next"
                >
                  &times;
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
