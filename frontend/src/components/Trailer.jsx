import { useEffect, useRef, useState } from "react";
import styles from "./Trailer.module.css";

// Butonul „Watch trailer” și fereastra cu video-ul. `trailer` e id-ul video-ului de pe YouTube,
// salvat în catalog (scripts/build-trailers.mjs). Se folosește youtube-nocookie.com, care nu pune
// cookie-uri până nu pornește video-ul. iframe-ul există doar cât e deschisă fereastra, deci
// închiderea oprește și sunetul.
export default function Trailer({ trailer, titlu }) {
  const [deschis, setDeschis] = useState(false);
  const dialog = useRef(null);

  useEffect(() => {
    if (deschis && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [deschis]);

  if (!trailer) return null;

  return (
    <>
      <button type="button" className={styles.play} onClick={() => setDeschis(true)}>
        <span className={styles.icon} aria-hidden="true">
          ▶
        </span>
        Watch trailer
      </button>

      {deschis && (
        <dialog
          ref={dialog}
          className={styles.dialog}
          onClose={() => setDeschis(false)}
          // un clic pe fundal (în afara video-ului) închide fereastra
          onClick={(e) => e.target === e.currentTarget && dialog.current.close()}
          aria-label={`Trailer: ${titlu}`}
        >
          <div className={styles.frame}>
            <button type="button" className={styles.close} onClick={() => dialog.current.close()} aria-label="Close">
              &times;
            </button>
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailer}?autoplay=1&rel=0`}
              title={`Trailer: ${titlu}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
        </dialog>
      )}
    </>
  );
}
