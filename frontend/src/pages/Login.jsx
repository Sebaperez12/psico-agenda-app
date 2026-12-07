import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import logo from "../assets/logo 6 baja max.png";
import eyeOpenIcon from "../assets/ojo_abierto.png";
import eyeClosedIcon from "../assets/ojo_cerrado.png";
import portada from "../assets/PORTADA.png";
import api from "../services/api";
import { getPostLoginTarget } from "../utils/profileFlow";
import "./Login.css";

function normalizeEmail(value) {
  return value.trim().toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function Login({ register = false }) {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [accountExists, setAccountExists] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const nav = useNavigate();

  const isRegister = register || searchParams.get("mode") === "register";

  useEffect(() => {
    localStorage.removeItem("token");
  }, []);

  useEffect(() => {
    setMsg("");
    setAccountExists(false);
    setPassword("");
    setShowPassword(false);
  }, [isRegister]);

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setMsg("");
    setAccountExists(false);
    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      setMsg("Ingresá un email válido para continuar.");
      return;
    }

    setLoading(true);
    localStorage.removeItem("token");
    try {
      const data = await api.post(isRegister ? "/auth/register" : "/auth/login", {
        email: normalizedEmail,
        password,
      });
      if (isRegister) {
        localStorage.removeItem("therapydesk_register_full_name");
      }
      localStorage.setItem("token", data.access_token);
      if (data?.user?.role === "admin") {
        nav("/admin");
        return;
      }
      if (!data?.user?.email_verified) {
        nav("/confirm-email");
        return;
      }
      nav(getPostLoginTarget(data?.user));
    } catch (e) {
      setAccountExists(isRegister && e.status === 409);
      setMsg(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page login-page--access">
      <Link className="login-page__home-link" to="/" aria-label="Volver al inicio">
        ←
      </Link>
      <section className="login-page__visual" aria-label="Consultorio terapeutico">
        <img src={portada} alt="" className="login-page__image" />
        <div className="login-page__visual-shade" />
        <div className="login-page__visual-copy">
          <span className="login-page__eyebrow">Agenda clínica</span>
          <h2>Más claridad en tu práctica.</h2>
          <p>Turnos, pacientes y recordatorios en un mismo lugar.</p>
        </div>
      </section>

      <section className="login-page__panel" aria-label="Acceso a TherapyDesk">
        <div className="login-card">
          <div className="login-card__brand">
            <img src={logo} alt="TherapyDesk" className="login-card__logo" />
            <div>
              <h1>TherapyDesk</h1>
              <p>Tu consulta, más organizada.</p>
            </div>
          </div>

          <div className="login-card__heading">
            <h2>{isRegister ? "Creá tu cuenta gratis" : "Ingresá a tu agenda"}</h2>
            <p>{isRegister ? "Empezá con tu email y una contraseña. Sin tarjeta." : "Qué bueno tenerte de vuelta."}</p>
          </div>

          <form className="login-card__form" onSubmit={submit} aria-busy={loading}>
            <label className="login-card__label" htmlFor="account-email">Tu email</label>
            <input
              id="account-email"
              name="email"
              className="login-card__field"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nombre@ejemplo.com"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck="false"
              required
              maxLength={120}
              disabled={loading}
            />
            <label className="login-card__label" htmlFor="account-password">{isRegister ? "Creá una contraseña" : "Contraseña"}</label>
            <div className="login-card__password-field">
              <input
                id="account-password"
                name="password"
                className="login-card__field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña"
                type={showPassword ? "text" : "password"}
                autoComplete={isRegister ? "new-password" : "current-password"}
                aria-describedby={isRegister ? "account-password-help" : undefined}
                required
                minLength={isRegister ? 8 : undefined}
                disabled={loading}
              />
              <button
                type="button"
                className={`login-card__password-toggle${showPassword ? " login-card__password-toggle--active" : ""}`}
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-pressed={showPassword}
                disabled={loading}
              >
                <img src={showPassword ? eyeOpenIcon : eyeClosedIcon} alt="" aria-hidden="true" />
              </button>
            </div>
            {isRegister && (
              <p className="login-card__help" id="account-password-help">
                Al menos 8 caracteres, una mayúscula, una minúscula y un número.
              </p>
            )}
            {!isRegister && (
              <Link
                className="login-card__forgot"
                to="/forgot-password"
                state={{ email }}
              >
                ¿Olvidaste tu contraseña?
              </Link>
            )}

            {msg && (
              <div className="login-card__msg login-card__msg--error" role="alert">
                <p>{msg}</p>
                {accountExists && <Link to="/forgot-password" state={{ email }}>Recuperar mi contraseña</Link>}
              </div>
            )}
            <button
              type="submit"
              className={`login-card__action login-card__submit login-card__action--${isRegister ? "register" : "login"}`}
              disabled={loading}
            >
              {loading ? (isRegister ? "Creando tu cuenta..." : "Ingresando...") : (isRegister ? "Crear mi cuenta gratis" : "Ingresar")}
            </button>
            {isRegister && (
              <p className="login-card__next-step">Después confirmás tu email y completás tu perfil profesional.</p>
            )}
          </form>
          <p className="login-card__switch">
            {isRegister ? "¿Ya tenés cuenta? " : "¿Primera vez acá? "}
            {loading ? (
              <span>{isRegister ? "Ingresar" : "Crear cuenta gratis"}</span>
            ) : (
              <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Ingresar" : "Crear cuenta gratis"}</Link>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
