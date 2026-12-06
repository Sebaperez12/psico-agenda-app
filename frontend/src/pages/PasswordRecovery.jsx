import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import logo from "../assets/logo 6 baja max.png";
import portada from "../assets/PORTADA.png";
import api from "../services/api";
import "./Login.css";

export default function PasswordRecovery({ reset = false }) {
  const location = useLocation();
  const token = new URLSearchParams(location.hash.slice(1)).get("token") || "";
  const validToken = /^[A-Za-z0-9_-]{43}$/.test(token);
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function submit(event) {
    event.preventDefault();
    if (loading || cooldown) return;
    setError("");
    setMessage("");
    if (reset && password !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      const data = await api.post(
        reset ? "/auth/reset-password" : "/auth/forgot-password",
        reset ? { token, password } : { email: email.trim().toLowerCase() },
      );
      setMessage(data.msg);
      if (reset) {
        setComplete(true);
        setPassword("");
        setConfirmation("");
        localStorage.removeItem("token");
        window.history.replaceState(window.history.state, "", location.pathname);
      } else {
        setCooldown(60);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <Link className="login-page__home-link" to="/login" aria-label="Volver al ingreso">←</Link>
      <section className="login-page__visual" aria-label="Consultorio terapéutico">
        <img src={portada} alt="" className="login-page__image" />
        <div className="login-page__visual-shade" />
        <div className="login-page__visual-copy">
          <span className="login-page__eyebrow">Tu cuenta</span>
          <h2>Volvé a tu agenda.</h2>
          <p>Recuperá el acceso a tu espacio de trabajo.</p>
        </div>
      </section>
      <section className="login-page__panel" aria-label="Recuperación de contraseña">
        <div className="login-card">
          <div className="login-card__brand">
            <img src={logo} alt="" className="login-card__logo" />
            <div>
              <h1>TherapyDesk</h1>
              <p>{reset ? "Elegí una nueva contraseña" : "Recuperá tu contraseña"}</p>
            </div>
          </div>

          {complete ? (
            <div className="login-card__form">
              <p className="login-card__msg" role="status">{message}</p>
              <Link className="login-card__action login-card__action--login" to="/login">Ir a ingresar</Link>
            </div>
          ) : reset && !validToken ? (
            <div className="login-card__form">
              <p className="login-card__msg" role="alert">El enlace es inválido. Solicitá uno nuevo para cambiar tu contraseña.</p>
              <Link className="login-card__action login-card__action--login" to="/forgot-password">Solicitar nuevo enlace</Link>
            </div>
          ) : (
            <form className="login-card__form" onSubmit={submit}>
              {reset ? (
                <>
                  <p className="login-card__recovery-help" id="password-help">Usá al menos 8 caracteres, una mayúscula, una minúscula y un número.</p>
                  <label className="login-card__recovery-label" htmlFor="new-password">Nueva contraseña</label>
                  <input id="new-password" className="login-card__field" type={showPassword ? "text" : "password"}
                    autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)}
                    required minLength={8} maxLength={256} aria-describedby="password-help" disabled={loading} />
                  <label className="login-card__recovery-label" htmlFor="confirm-password">Repetí la nueva contraseña</label>
                  <input id="confirm-password" className="login-card__field" type={showPassword ? "text" : "password"}
                    autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)}
                    required minLength={8} maxLength={256} disabled={loading} />
                  <label className="login-card__recovery-show">
                    <input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />
                    Mostrar contraseñas
                  </label>
                </>
              ) : (
                <>
                  <p className="login-card__recovery-help">Ingresá el email de tu cuenta y te enviaremos un enlace para elegir una nueva contraseña. El enlace vence en 30 minutos.</p>
                  <label className="login-card__recovery-label" htmlFor="recovery-email">Email de tu cuenta</label>
                  <input id="recovery-email" className="login-card__field" type="email" autoComplete="email"
                    autoCapitalize="none" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)}
                    required maxLength={120} disabled={loading} />
                </>
              )}
              <button className="login-card__action login-card__action--login" type="submit" disabled={loading || cooldown > 0}>
                {loading ? "Procesando..." : reset ? "Guardar nueva contraseña" : cooldown ? `Reenviar en ${cooldown} s` : "Enviar enlace"}
              </button>
              {message && <p className="login-card__msg" role="status">{message}</p>}
              {error && <p className="login-card__msg" role="alert">{error}</p>}
              {reset && <Link className="login-card__forgot" to="/forgot-password">Solicitar nuevo enlace</Link>}
              <Link className="login-card__forgot" to="/login">Volver al ingreso</Link>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
