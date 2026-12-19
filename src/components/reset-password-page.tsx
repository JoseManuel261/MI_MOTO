"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";

export default function ResetPasswordPage() {
  const configured = Boolean(getSupabaseConfig());
  const supabase = useMemo(
    () => (configured ? getSupabaseBrowserClient() : null),
    [configured],
  );
  const [password, setPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) {
        setReady(true);
      }
    });

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) {
        setError(sessionError.message);
      } else if (data.session) {
        setReady(true);
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!supabase) {
      setError("La aplicación aún no está conectada con Supabase.");
      return;
    }
    if (password !== confirmedPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        throw updateError;
      }
      setMessage("Contraseña actualizada. Ya puedes iniciar sesión.");
      setReady(false);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "No se pudo actualizar la contraseña.",
      );
    } finally {
      setBusy(false);
    }
  }

  const [confirmedPassword, setConfirmedPassword] = useState("");

  return (
    <main className="auth-page">
      <section className="reset-card">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MI MOTO</span>
        </div>
        <p className="eyebrow">RECUPERAR ACCESO</p>
        <h1>Define una nueva contraseña</h1>

        {error && <p className="form-message form-message-error" role="alert">{error}</p>}
        {message && <p className="form-message form-message-success" role="status">{message}</p>}

        {ready ? (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="new-password">Nueva contraseña</label>
            <input
              autoComplete="new-password"
              id="new-password"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            <label htmlFor="confirm-password">Confirma la contraseña</label>
            <input
              autoComplete="new-password"
              id="confirm-password"
              minLength={8}
              onChange={(event) => setConfirmedPassword(event.target.value)}
              required
              type="password"
              value={confirmedPassword}
            />
            <button className="button button-primary auth-submit" disabled={busy} type="submit">
              {busy ? "Guardando..." : "Actualizar contraseña"}
            </button>
          </form>
        ) : (
          <p className="muted-copy">
            {message
              ? "Tu acceso quedó actualizado."
              : "Abre el enlace de recuperación que enviamos a tu correo. Si ya venció, solicita uno nuevo desde el inicio de sesión."}
          </p>
        )}

        <Link className="text-button reset-back" href="/">Volver al inicio</Link>
      </section>
    </main>
  );
}
