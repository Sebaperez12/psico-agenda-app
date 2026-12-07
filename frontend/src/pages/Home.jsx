import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import dashboardImage from "../assets/dashboard-web.jpg";
import logo from "../assets/logo 6 baja max.png";
import api from "../services/api";
import "./Home.css";

const videoId = "NvwIVEEGp8o";
const videoUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`;
const visitorStorageKey = "therapydesk_visitor_key";
const homeVisitSessionKey = "therapydesk_home_visit_recorded";

function createVisitorKey() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

function getVisitorKey() {
  const existingKey = localStorage.getItem(visitorStorageKey);
  if (existingKey) return existingKey;

  const newKey = createVisitorKey();
  localStorage.setItem(visitorStorageKey, newKey);
  return newKey;
}

export default function Home() {
  const [videoOpen, setVideoOpen] = useState(false);
  const [showMobileSignup, setShowMobileSignup] = useState(false);
  const signupRef = useRef(null);
  const [loggedInRedirect, setLoggedInRedirect] = useState("");
  const isLoggedIn = Boolean(localStorage.getItem("token"));

  useEffect(() => {
    const signup = signupRef.current;
    if (!signup || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowMobileSignup(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
    });
    observer.observe(signup);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (isLoggedIn || sessionStorage.getItem(homeVisitSessionKey)) return;

    sessionStorage.setItem(homeVisitSessionKey, "1");
    api.post("/site-visits", {
      page: "home",
      visitor_key: getVisitorKey(),
    }).catch(() => {
      sessionStorage.removeItem(homeVisitSessionKey);
    });
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;

    let active = true;
    api.get("/me")
      .then((data) => {
        if (!active) return;
        if (data?.user?.role === "admin") {
          setLoggedInRedirect("/admin");
        } else if (!data?.user?.email_verified) {
          setLoggedInRedirect("/confirm-email");
        } else {
          setLoggedInRedirect(data?.user?.has_profile ? "/appointments" : "/profile");
        }
      })
      .catch(() => {
        localStorage.removeItem("token");
        if (active) {
          setLoggedInRedirect("");
        }
      });

    return () => {
      active = false;
    };
  }, [isLoggedIn]);

  useEffect(() => {
    if (!videoOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setVideoOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [videoOpen]);

  if (loggedInRedirect) {
    return <Navigate to={loggedInRedirect} replace />;
  }

  return (
    <main className="home-page">
      <header className="home-page__header">
        <Link className="home-page__brand" to="/">
          <img src={logo} alt="TherapyDesk" />
          <span>TherapyDesk</span>
        </Link>
        <nav className="home-page__nav" aria-label="Acceso">
          <Link to="/login">Ingresar</Link>
          <Link className="home-page__nav-primary" to="/register">Crear cuenta gratis</Link>
        </nav>
      </header>

      <section className="home-page__main">
        <div className="home-page__hero">
          <p className="home-page__eyebrow">Agenda clínica gratuita para terapeutas</p>
          <h1>Tu agenda y tus pacientes, en un solo lugar.</h1>
          <p className="home-page__intro">
            Organizá tus turnos, guardá la información de tus pacientes y compartí tu
            disponibilidad. Gratis y desde cualquier dispositivo.
          </p>
          <div className="home-page__actions">
            <Link ref={signupRef} className="home-page__cta home-page__cta--primary" to="/register">
              Crear mi cuenta gratis
            </Link>
            <button className="home-page__demo-link" type="button" onClick={() => setVideoOpen(true)}>
              <span className="home-page__play-icon" aria-hidden="true" /> Ver cómo funciona
            </button>
          </div>
          <p className="home-page__free-note">
            Sin tarjeta. Empezá con tu email y una contraseña.
          </p>
          <p className="home-page__trust">
            <span aria-hidden="true" />
            Pensado para profesionales de la salud mental.
          </p>
        </div>

        <div className="home-page__preview-group">
          <button className="home-page__preview" type="button" onClick={() => setVideoOpen(true)} aria-label="Ver demo de TherapyDesk">
            <img src={dashboardImage} alt="" />
            <span className="home-page__preview-play" aria-hidden="true">
              <span className="home-page__play-icon" />
            </span>
          </button>
          <p className="home-page__preview-caption">Conocé tu próxima agenda. Mirá la demo sin registrarte.</p>
        </div>
      </section>

      <section className="home-page__info" aria-label="Información de TherapyDesk">
        <div className="home-page__section-heading">
          <p className="home-page__eyebrow">Todo en un mismo espacio</p>
          <h2>Una herramienta simple para gestionar tu consulta diaria.</h2>
          <p>
            Pensada para profesionales que necesitan ver su semana, registrar pacientes y compartir
            disponibilidad sin perder tiempo entre planillas, mensajes y recordatorios manuales.
          </p>
        </div>

        <div className="home-page__features">
          <article className="home-page__feature">
            <span>01</span>
            <h3>Agenda clara</h3>
            <p>
              Visualiza turnos por día y semana, crea citas en pocos pasos y mantén cada horario
              organizado con estado, paciente y modalidad.
            </p>
          </article>
          <article className="home-page__feature">
            <span>02</span>
            <h3>Pacientes centralizados</h3>
            <p>
              Guarda datos de contacto, historial de sesiones y notas importantes para encontrar
              rápido la información que necesitas antes de cada encuentro.
            </p>
          </article>
          <article className="home-page__feature">
            <span>03</span>
            <h3>Reservas más simples</h3>
            <p>
              Configura tu disponibilidad y permite que tus pacientes soliciten horarios de manera
              ordenada, reduciendo idas y vueltas por mensaje.
            </p>
          </article>
        </div>
      </section>

      <section className="home-page__workflow" aria-label="Cómo funciona">
        <div>
          <p className="home-page__eyebrow">Cómo empezar</p>
          <h2>Un primer paso simple. El resto, a tu ritmo.</h2>
        </div>
        <ol className="home-page__steps">
          <li>
            <strong>1. Creá tu cuenta gratis.</strong>
            Solo necesitás tu email y una contraseña. No te pedimos una tarjeta.
          </li>
          <li>
            <strong>2. Confirmá tu email.</strong>
            Abrí el enlace que te enviamos para activar tu cuenta.
          </li>
          <li>
            <strong>3. Prepará tu espacio.</strong>
            Completá tu perfil profesional y empezá a organizar tus horarios y pacientes.
          </li>
        </ol>
      </section>

      <section className="home-page__closing">
        <div>
          <p className="home-page__eyebrow">Para consultas profesionales</p>
          <h2>Menos administración, más foco en la atención.</h2>
        </div>
        <Link className="home-page__cta home-page__cta--primary" to="/register">
          Crear mi cuenta gratis
        </Link>
      </section>

      {showMobileSignup && !videoOpen && (
        <nav className="home-page__mobile-signup" aria-label="Crear una cuenta">
          <Link className="home-page__cta home-page__cta--primary" to="/register">Crear mi cuenta gratis</Link>
        </nav>
      )}

      {videoOpen && (
        <div className="home-page__video-modal" role="dialog" aria-modal="true" aria-label="Video de presentación">
          <button className="home-page__video-backdrop" type="button" onClick={() => setVideoOpen(false)} aria-label="Cerrar video" />
          <div className="home-page__video-dialog">
            <button className="home-page__video-close" type="button" onClick={() => setVideoOpen(false)} aria-label="Cerrar video">
              x
            </button>
            <iframe
              src={videoUrl}
              title="Video de presentación de TherapyDesk"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </main>
  );
}
