import { Link } from "react-router-dom";
import { useLista } from "../useLista.js";
import Afis from "./Afis.jsx";
import styles from "./Prezentare.module.css";

const FUNCTII = [
  { icon: "🎞️", titlu: "A catalog with trailers", text: "Over a thousand movies, series and animations. Watch the trailer, add it in one click." },
  { icon: "📺", titlu: "Episode tracking", text: "+1 episode from the ticket, and a binge calculator that tells you when you will finish." },
  { icon: "⏭️", titlu: "Up next", text: "Line up what you will watch next and drag it into your own order." },
  { icon: "⭐", titlu: "Ratings and reviews", text: "Rate what you watched and see what other Plot users think." },
  { icon: "🎰", titlu: "Random pick and Plot Wrapped", text: "Let the reel choose tonight's title, then see your year in numbers." },
];

// Partea de prezentare a paginilor de login și de înregistrare (pagina de start pentru vizitatori):
// ce face Plot și câteva afișe din catalog. Catalogul e public, deci afișele se văd și fără cont.
export default function Prezentare() {
  const { catalog } = useLista();
  const afise = catalog.filter((t) => t.poster).slice(0, 7);

  return (
    <section className={styles.prezentare} aria-labelledby="titlu-prezentare">
      <p className={styles.kicker}>Your movies and TV, in one place</p>
      <h2 id="titlu-prezentare" className={styles.title}>
        Track it. Rate it. <em>Pick what&apos;s next.</em>
      </h2>
      <p className={styles.lead}>
        Plot keeps your personal list of movies and series: what you want to watch, what you finished and what you
        thought of it.
      </p>

      {afise.length > 0 && (
        <div className={styles.fan} aria-hidden="true">
          {afise.map((t, i) => (
            <span key={t.id} className={styles.card} style={{ "--i": i - (afise.length - 1) / 2 }}>
              <Afis titlu={t} />
            </span>
          ))}
        </div>
      )}

      <ul className={styles.functii}>
        {FUNCTII.map((f) => (
          <li key={f.titlu}>
            <span className={styles.icon} aria-hidden="true">
              {f.icon}
            </span>
            <span>
              <b>{f.titlu}</b>
              {f.text}
            </span>
          </li>
        ))}
      </ul>

      <Link to="/catalog" className={styles.browse}>
        Browse the catalog without an account &rarr;
      </Link>
    </section>
  );
}
