import { useEffect, useRef, useState } from "react";
import flexibilityImage from "../assets/publications/flexibilidad.jpg";
import flexibilityText from "../assets/publications/flexibilidad.txt?raw";
import silenceImage from "../assets/publications/silencio.jpg";
import silenceText from "../assets/publications/silencio.txt?raw";
import mentalLoadImage from "../assets/publications/carga-mental.jpg";
import mentalLoadText from "../assets/publications/carga-mental.txt?raw";
import "./HomePublications.css";

const publications = [
  {
    id: "flexibilidad",
    title: "La flexibilidad también necesita estructura",
    category: "Organización de la consulta",
    image: flexibilityImage,
    alt: "Una persona reorganiza una estructura de grandes bloques de madera verdes.",
    text: flexibilityText,
  },
  {
    id: "silencio",
    title: "El espacio del silencio",
    category: "Práctica clínica",
    image: silenceImage,
    alt: "Dos esculturas verdes con forma de ondas, separadas por un espacio en silencio.",
    text: silenceText,
  },
  {
    id: "carga-mental",
    title: "La carga mental de organizar una consulta",
    category: "El día a día profesional",
    image: mentalLoadImage,
    alt: "Un cerebro con notas que representan horarios, mensajes y tareas pendientes.",
    text: mentalLoadText,
  },
].map((publication) => {
  const paragraphs = publication.text.trim().split(/\r?\n\s*\r?\n/);
  const firstParagraph = paragraphs[0].replace(/\*\*/g, "");
  const excerpt = firstParagraph.length > 110
    ? `${firstParagraph.slice(0, 110).replace(/\s+\S*$/, "")}…`
    : `${firstParagraph}…`;
  return { ...publication, paragraphs, excerpt };
});

function PublicationDialog({ publication, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  function closeOnBackdrop(event) {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="publication-dialog"
      aria-labelledby="publication-dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={closeOnBackdrop}
    >
      <header className="publication-dialog__header">
        <span>Publicaciones · TherapyDesk</span>
        <button type="button" className="publication-dialog__close" onClick={onClose} aria-label="Cerrar publicación">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </header>
      <div className="publication-dialog__layout">
        <img className="publication-dialog__image" src={publication.image} alt={publication.alt} width="960" height="1200" />
        <div className="publication-dialog__copy">
          <p className="home-publications__category">{publication.category}</p>
          <h2 id="publication-dialog-title">{publication.title}</h2>
          {publication.paragraphs.map((paragraph, index) => (
            <p className="publication-dialog__paragraph" key={index}>
              {paragraph.split(/(\*\*.*?\*\*)/g).map((part, partIndex) => (
                part.startsWith("**") && part.endsWith("**")
                  ? <strong key={partIndex}>{part.slice(2, -2)}</strong>
                  : part
              ))}
            </p>
          ))}
        </div>
      </div>
    </dialog>
  );
}

export default function HomePublications() {
  const [selectedPublication, setSelectedPublication] = useState(null);

  return (
    <section className="home-publications" aria-labelledby="home-publications-title">
      <header className="home-publications__heading">
        <p className="home-page__eyebrow">Lecturas de TherapyDesk</p>
        <h2 id="home-publications-title">Ideas para la práctica clínica.</h2>
        <p>Un espacio para pensar la consulta y el día a día profesional.</p>
      </header>
      <div className="home-publications__grid">
        {publications.map((publication) => (
          <article key={publication.id}>
            <button
              type="button"
              className="home-publications__card"
              aria-haspopup="dialog"
              aria-labelledby={`publication-title-${publication.id}`}
              aria-describedby={`publication-excerpt-${publication.id}`}
              onClick={() => setSelectedPublication(publication)}
            >
              <img src={publication.image} alt={publication.alt} width="960" height="1200" loading="lazy" decoding="async" />
              <span className="home-publications__category">{publication.category}</span>
              <span className="home-publications__title" id={`publication-title-${publication.id}`}>{publication.title}</span>
              <span className="home-publications__excerpt" id={`publication-excerpt-${publication.id}`}>{publication.excerpt}</span>
              <span className="home-publications__read">Leer publicación <span aria-hidden="true">↗</span></span>
            </button>
          </article>
        ))}
      </div>
      {selectedPublication && (
        <PublicationDialog publication={selectedPublication} onClose={() => setSelectedPublication(null)} />
      )}
    </section>
  );
}
