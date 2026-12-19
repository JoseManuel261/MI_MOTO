"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";

export default function LoginPage() {
  const router = useRouter();
  const configured = Boolean(getSupabaseConfig());
  const supabase = useMemo(
    () => (configured ? getSupabaseBrowserClient() : null),
    [configured],
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "recovery">("login");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    void supabase.auth.getSession().then(({ data, error: authError }) => {
      if (authError) {
        setError(authError.message);
      } else if (data.session?.user) {
        router.replace("/dashboard");
      }
    });
  }, [router, supabase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!supabase) {
      setError("La aplicación aún no está conectada con Supabase.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "recovery") {
        const { error: recoveryError } =
          await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password`,
          });
        if (recoveryError) {
          throw recoveryError;
        }
        setMessage("Si el correo está registrado, recibirás un enlace para cambiar tu contraseña.");
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (loginError) {
          throw loginError;
        }
        router.replace("/dashboard");
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "No se pudo completar la solicitud. Intenta de nuevo.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page auth-page-minimal">
      <section className="auth-card auth-card-minimal">
        <h1 className="login-title">
          {mode === "login" ? "Iniciar sesión" : "Recuperar contraseña"}
        </h1>
        <div className="auth-form-wrap-minimal">
          {!configured && (
            <div className="notice notice-warning">
              <span>Falta conectar Supabase. Configura las variables del README.</span>
            </div>
          )}

          {error && <p className="form-message form-message-error" role="alert">{error}</p>}
          {message && <p className="form-message form-message-success" role="status">{message}</p>}

          <form className="auth-form" onSubmit={handleSubmit}>
            <input
              aria-label="Correo electrónico"
              autoComplete="email"
              id="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Correo electrónico"
              required
              type="email"
              value={email}
            />

            {mode === "login" && (
              <input
                aria-label="Contraseña"
                autoComplete="current-password"
                id="password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Contraseña"
                required
                type="password"
                value={password}
              />
            )}

            <button className="button button-primary auth-submit" disabled={busy || !configured} type="submit">
              {busy
                ? "Un momento..."
                : mode === "login"
                  ? "Entrar"
                  : "Enviar enlace"}
            </button>
          </form>

          <button
            className="text-button auth-switch-minimal"
            onClick={() => {
              setMode(mode === "login" ? "recovery" : "login");
              setError("");
              setMessage("");
            }}
            type="button"
          >
            {mode === "login" ? "Olvidé mi contraseña" : "Volver"}
          </button>
        </div>
      </section>
    </main>
  );
}
