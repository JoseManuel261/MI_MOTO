"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { CREDIT_PLAN, getNextScheduledPayment } from "@/lib/credit-plan";
import type {
  Database,
  ExpenseCategory,
  MotorcycleModel,
} from "@/lib/supabase/database.types";

type Credit = Database["public"]["Tables"]["credits"]["Row"];
type Motorcycle = Database["public"]["Tables"]["motorcycles"]["Row"];
type Payment = Database["public"]["Tables"]["credit_payments"]["Row"];
type Expense = Database["public"]["Tables"]["expenses"]["Row"];
type DashboardSection = "resumen" | "credito" | "gastos";

const MOTORCYCLES: Array<{ model: MotorcycleModel; price: number; detail: string }> = [
  { model: "V-Strom 160", price: 13_500_000, detail: "Aventura y comodidad" },
  { model: "DR160X", price: 13_000_000, detail: "Ágil para cada día" },
];

const CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: "gasolina", label: "Gasolina" },
  { value: "aceite", label: "Aceite" },
  { value: "revision_garantia", label: "Revisión de garantía" },
  { value: "mantenimiento", label: "Mantenimiento" },
  { value: "repuestos", label: "Repuestos" },
  { value: "otros", label: "Otros" },
];

const CATEGORY_LABELS = Object.fromEntries(
  CATEGORIES.map(({ value, label }) => [value, label]),
) as Record<ExpenseCategory, string>;

function formatMoney(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function localDate() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function errorText(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Ocurrió un error inesperado. Intenta de nuevo.";
}

export default function Dashboard() {
  const router = useRouter();
  const configured = Boolean(getSupabaseConfig());
  const supabase = useMemo(
    () => (configured ? getSupabaseBrowserClient() : null),
    [configured],
  );
  const [credit, setCredit] = useState<Credit | null>(null);
  const [motorcycle, setMotorcycle] = useState<Motorcycle | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState<DashboardSection>("resumen");
  const [today, setToday] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [expenseDate, setExpenseDate] = useState("");
  const [balanceInput, setBalanceInput] = useState("");
  const [monthlyPaymentInput, setMonthlyPaymentInput] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) {
        throw userError;
      }
      if (!user) {
        router.replace("/");
        return;
      }
      setEmail(user.email ?? "");

      const { data: existingCredit, error: creditError } = await supabase
        .from("credits")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (creditError) {
        throw creditError;
      }

      let activeCredit = existingCredit;
      if (!activeCredit) {
        const { data: newCredit, error: createCreditError } = await supabase
          .from("credits")
          .insert({
            user_id: user.id,
            initial_amount: 13_000_000,
            term_months: 36,
            monthly_payment: CREDIT_PLAN.monthlyPayment,
            current_balance: CREDIT_PLAN.principal,
          })
          .select()
          .single();
        if (createCreditError) {
          throw createCreditError;
        }
        activeCredit = newCredit;
      }
      setCredit(activeCredit);
      setBalanceInput(
        activeCredit.current_balance === null
          ? String(activeCredit.initial_amount)
          : String(activeCredit.current_balance),
      );
      setMonthlyPaymentInput(
        activeCredit.monthly_payment === null
          ? String(CREDIT_PLAN.monthlyPayment)
          : String(activeCredit.monthly_payment),
      );

      const { data: existingMotorcycle, error: motorcycleError } = await supabase
        .from("motorcycles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (motorcycleError) {
        throw motorcycleError;
      }

      let activeMotorcycle = existingMotorcycle;
      if (!activeMotorcycle) {
        const { data: newMotorcycle, error: createMotorcycleError } =
          await supabase
            .from("motorcycles")
            .insert({ user_id: user.id })
            .select()
            .single();
        if (createMotorcycleError) {
          throw createMotorcycleError;
        }
        activeMotorcycle = newMotorcycle;
      }
      setMotorcycle(activeMotorcycle);

      const { data: paymentRows, error: paymentsError } = await supabase
        .from("credit_payments")
        .select("*")
        .eq("user_id", user.id)
        .order("paid_on", { ascending: false });
      if (paymentsError) {
        throw paymentsError;
      }
      setPayments(paymentRows);

      const { data: expenseRows, error: expensesError } = await supabase
        .from("expenses")
        .select("*")
        .eq("user_id", user.id)
        .order("spent_on", { ascending: false });
      if (expensesError) {
        throw expensesError;
      }
      setExpenses(expenseRows);
    } catch (caughtError) {
      setError(errorText(caughtError));
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const currentDate = localDate();
      setToday(currentDate);
      setPaymentDate(currentDate);
      setExpenseDate(currentDate);
      void loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadData]);

  const totalPaid = payments.reduce((total, payment) => total + payment.amount, 0);
  const totalExpenses = expenses.reduce((total, expense) => total + expense.amount, 0);
  const nextPayment = getNextScheduledPayment(today, payments);

  async function handleSelectMotorcycle(model: MotorcycleModel, price: number) {
    if (!supabase || !motorcycle) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error: updateError } = await supabase
        .from("motorcycles")
        .update({ model, purchase_price: price })
        .eq("id", motorcycle.id);
      if (updateError) {
        throw updateError;
      }
      await loadData();
    } catch (caughtError) {
      setError(errorText(caughtError));
    } finally {
      setBusy(false);
    }
  }

  async function handlePaymentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !credit) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const amount = Number(formData.get("amount"));
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setError("Ingresa un valor de abono válido.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const { error: insertError } = await supabase
        .from("credit_payments")
        .insert({
          credit_id: credit.id,
          user_id: credit.user_id,
          paid_on: String(formData.get("paid_on")),
          amount,
          note: String(formData.get("note") ?? "").trim() || null,
        });
      if (insertError) {
        throw insertError;
      }
      form.reset();
      setPaymentDate(localDate());
      await loadData();
    } catch (caughtError) {
      setError(errorText(caughtError));
    } finally {
      setBusy(false);
    }
  }

  async function handleExpenseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !motorcycle) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const amount = Number(formData.get("amount"));
    const selectedCategory = CATEGORIES.find(
      ({ value }) => value === formData.get("category"),
    );
    const odometerValue = String(formData.get("odometer") ?? "").trim();
    const odometer = odometerValue ? Number(odometerValue) : null;
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setError("Ingresa un valor de gasto válido.");
      return;
    }
    if (!selectedCategory) {
      setError("Selecciona una categoría de gasto válida.");
      return;
    }
    if (odometer !== null && (!Number.isSafeInteger(odometer) || odometer < 0)) {
      setError("El kilometraje debe ser un número entero igual o mayor que cero.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) {
        throw authError;
      }
      if (!authData.user) {
        throw new Error("Tu sesión terminó. Inicia sesión de nuevo.");
      }

      const { error: insertError } = await supabase.from("expenses").insert({
        user_id: authData.user.id,
        motorcycle_id: motorcycle.id,
        spent_on: String(formData.get("spent_on")),
        category: selectedCategory.value,
        amount,
        odometer_km: odometer,
        note: String(formData.get("note") ?? "").trim() || null,
      });
      if (insertError) {
        throw insertError;
      }
      form.reset();
      setExpenseDate(localDate());
      await loadData();
    } catch (caughtError) {
      setError(errorText(caughtError));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreditSettingsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !credit) {
      return;
    }
    const balance = Number(balanceInput);
    const monthlyPayment = monthlyPaymentInput.trim()
      ? Number(monthlyPaymentInput)
      : null;
    if (!Number.isSafeInteger(balance) || balance < 0) {
      setError("Ingresa un saldo pendiente válido (puede ser cero).");
      return;
    }
    if (
      monthlyPayment !== null &&
      (!Number.isSafeInteger(monthlyPayment) || monthlyPayment <= 0)
    ) {
      setError("La cuota debe ser un valor positivo o quedar pendiente.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const { error: updateError } = await supabase
        .from("credits")
        .update({
          current_balance: balance,
          balance_updated_at: localDate(),
          monthly_payment: monthlyPayment,
        })
        .eq("id", credit.id);
      if (updateError) {
        throw updateError;
      }
      await loadData();
    } catch (caughtError) {
      setError(errorText(caughtError));
    } finally {
      setBusy(false);
    }
  }

  async function deletePayment(payment: Payment) {
    if (!supabase || !window.confirm("¿Eliminar este abono registrado?")) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error: deleteError } = await supabase
        .from("credit_payments")
        .delete()
        .eq("id", payment.id);
      if (deleteError) {
        throw deleteError;
      }
      await loadData();
    } catch (caughtError) {
      setError(errorText(caughtError));
    } finally {
      setBusy(false);
    }
  }

  async function deleteExpense(expense: Expense) {
    if (!supabase || !window.confirm("¿Eliminar este gasto registrado?")) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error: deleteError } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expense.id);
      if (deleteError) {
        throw deleteError;
      }
      await loadData();
    } catch (caughtError) {
      setError(errorText(caughtError));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) {
      return;
    }
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    router.replace("/");
  }

  if (!configured) {
    return (
      <main className="setup-screen">
        <div className="setup-card">
          <span className="brand-mark" aria-hidden="true">M</span>
          <p className="eyebrow">CASI LISTO</p>
          <h1>Conecta tu espacio privado</h1>
          <p>Configura las variables de Supabase que aparecen en el README para guardar tus datos de forma segura.</p>
          <Link className="button button-primary" href="/">Volver al inicio</Link>
        </div>
      </main>
    );
  }

  const sectionTitle = {
    resumen: "Resumen",
    credito: "Crédito",
    gastos: "Gastos",
  }[activeSection];
  const selectedMotorcycle = MOTORCYCLES.find(
    ({ model }) => model === motorcycle?.model,
  );
  const purchasePriceDifference = selectedMotorcycle
    ? selectedMotorcycle.price - (credit?.initial_amount ?? CREDIT_PLAN.principal)
    : null;

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <a className="brand-lockup" href="/dashboard">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MI MOTO</span>
        </a>
        <nav aria-label="Secciones principales" className="sidebar-nav">
          {(["resumen", "credito", "gastos"] as const).map((section) => (
            <button
              aria-current={activeSection === section ? "page" : undefined}
              className={`nav-item ${activeSection === section ? "nav-item-active" : ""}`}
              key={section}
              onClick={() => setActiveSection(section)}
              type="button"
            >
              {section === "resumen" ? "Resumen" : section === "credito" ? "Crédito" : "Gastos"}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="sign-out-button" onClick={handleSignOut} type="button">
            Cerrar sesión
          </button>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <span className="mobile-brand">MI MOTO</span>
          <div className="user-chip">
            <span className="user-avatar">{email.slice(0, 1).toUpperCase() || "M"}</span>
            <span>{email || "Mi cuenta"}</span>
          </div>
        </header>

        <nav aria-label="Secciones principales" className="section-tabs">
          {(["resumen", "credito", "gastos"] as const).map((section) => (
            <button
              aria-current={activeSection === section ? "page" : undefined}
              className={`section-tab ${activeSection === section ? "section-tab-active" : ""}`}
              key={section}
              onClick={() => setActiveSection(section)}
              type="button"
            >
              {section === "resumen" ? "Resumen" : section === "credito" ? "Crédito" : "Gastos"}
            </button>
          ))}
        </nav>

        <div className="page-content">
          <div className="page-heading">
            <h1>{sectionTitle}</h1>
            {activeSection === "resumen" && today && (
              <span className="today-pill">{formatDate(today)}</span>
            )}
          </div>

          {error && (
            <div className="notice notice-error" role="alert">
              <span>{error}</span>
              <button className="notice-dismiss" onClick={() => setError("")} type="button" aria-label="Cerrar mensaje">×</button>
              <button className="notice-retry" onClick={() => void loadData()} type="button">Reintentar</button>
            </div>
          )}

          {loading ? (
            <div className="loading-card"><span className="spinner" /> Cargando...</div>
          ) : activeSection === "resumen" ? (
            <div className="summary-view">
              <section className="motorcycle-summary">
                <div>
                  <p className="eyebrow">MOTOCICLETA</p>
                  <strong>{motorcycle?.model ?? "Aún por elegir"}</strong>
                  {selectedMotorcycle && (
                    <span>Precio de referencia: {formatMoney(selectedMotorcycle.price)}</span>
                  )}
                  {purchasePriceDifference !== null && (
                    <span>
                      {purchasePriceDifference === 0
                        ? "El precio coincide con el crédito desembolsado."
                        : `${formatMoney(Math.abs(purchasePriceDifference))} ${purchasePriceDifference > 0 ? "por encima" : "por debajo"} del crédito desembolsado.`}
                    </span>
                  )}
                </div>
                <label className="model-select">
                  <span>{motorcycle?.model ? "Cambiar modelo" : "Elegir modelo"}</span>
                  <select
                    aria-label="Selecciona tu motocicleta"
                    disabled={busy}
                    onChange={(event) => {
                      const option = MOTORCYCLES.find(
                        ({ model }) => model === event.target.value,
                      );
                      if (option) {
                        void handleSelectMotorcycle(option.model, option.price);
                      }
                    }}
                    value={motorcycle?.model ?? ""}
                  >
                    <option disabled value="">Selecciona</option>
                    {MOTORCYCLES.map((option) => (
                      <option key={option.model} value={option.model}>{option.model}</option>
                    ))}
                  </select>
                </label>
              </section>

              <section aria-label="Resumen financiero" className="stats-grid">
                <article className="stat-card">
                  <span>Pagos registrados</span>
                  <strong>{formatMoney(totalPaid)}</strong>
                </article>
                <article className="stat-card">
                  <span>Saldo pendiente</span>
                  <strong>{formatMoney(credit?.current_balance ?? credit?.initial_amount ?? CREDIT_PLAN.principal)}</strong>
                  {credit?.balance_updated_at && <small>Actualizado {formatDate(credit.balance_updated_at)}</small>}
                  {credit?.current_balance === null && <small>Saldo inicial; confirma el saldo con la entidad</small>}
                </article>
                <article className="stat-card">
                  <span>Gastos registrados</span>
                  <strong>{formatMoney(totalExpenses)}</strong>
                </article>
              </section>

              <section aria-label="Próximo pago del crédito" className="next-payment-card">
                <div>
                  <p className="eyebrow">{nextPayment ? "PRÓXIMO PAGO DEL CRÉDITO" : "CRÉDITO AL DÍA"}</p>
                  <strong>{nextPayment ? formatMoney(nextPayment.amount) : "Plan completado"}</strong>
                  <span>
                    {nextPayment
                      ? `${nextPayment.period === 0 ? "Primer cobro (solo intereses)" : "Vence"} · ${formatDate(nextPayment.dueOn)}`
                      : "Todos los pagos del plan aparecen registrados."}
                  </span>
                </div>
                <span className="due-day-badge">Día {CREDIT_PLAN.dueDay} de cada mes</span>
              </section>

              <p className="summary-credit">
                Crédito desembolsado: {formatMoney(credit?.initial_amount ?? CREDIT_PLAN.principal)}
                <span>·</span>
                Plazo: {credit?.term_months ?? CREDIT_PLAN.termMonths} meses
              </p>
            </div>
          ) : activeSection === "credito" ? (
            <section className="panel">
              <div className="panel-heading">
                <h2>Estado del crédito</h2>
                <span className="panel-badge">{credit?.term_months ?? 36} meses</span>
              </div>
              <div className="credit-overview">
                <div><span>Crédito desembolsado</span><strong>{formatMoney(credit?.initial_amount ?? CREDIT_PLAN.principal)}</strong></div>
                <div><span>Cuota mensual</span><strong>{formatMoney(credit?.monthly_payment ?? CREDIT_PLAN.monthlyPayment)}</strong></div>
              </div>
              <section aria-label="Detalle del plan de pagos" className="credit-plan-card">
                <div className="credit-plan-heading">
                  <div>
                    <p className="eyebrow">PLAN DE PAGOS CONFIRMADO</p>
                    <strong>Pagas el día {CREDIT_PLAN.dueDay} de cada mes</strong>
                  </div>
                  <span>{CREDIT_PLAN.termMonths} cuotas mensuales</span>
                </div>
                <p className="first-payment-note">
                  El primer cobro fue de <strong>{formatMoney(CREDIT_PLAN.firstPaymentAmount)}</strong> el{" "}
                  {formatDate(CREDIT_PLAN.firstPaymentDate)}. Corresponde a intereses del primer periodo y no reduce el capital.
                </p>
                <div className="plan-totals">
                  <div><span>Total proyectado a pagar</span><strong>{formatMoney(CREDIT_PLAN.totalPayments)}</strong></div>
                  <div><span>Intereses del plan</span><strong>{formatMoney(CREDIT_PLAN.totalInterest)}</strong></div>
                  <div><span>Seguro de vida deudores</span><strong>{formatMoney(CREDIT_PLAN.totalInsurance)}</strong></div>
                  <div><span>Aportes</span><strong>{formatMoney(CREDIT_PLAN.totalContributions)}</strong></div>
                </div>
                <p className="helper-text">
                  La cuota ordinaria es de {formatMoney(CREDIT_PLAN.monthlyPayment)}; la última queda en {formatMoney(CREDIT_PLAN.finalPayment)}. El seguro varía según el saldo. Verifica cualquier cambio con la entidad financiera.
                </p>
              </section>
              <form className="stack-form balance-form" onSubmit={handleCreditSettingsSubmit}>
                <div className="form-section-label">Actualizar información del crédito</div>
                <div className="form-row">
                  <div className="field">
                    <label htmlFor="balance">Saldo pendiente actual</label>
                    <div className="input-prefix"><span>$</span><input id="balance" inputMode="numeric" min="0" onChange={(event) => setBalanceInput(event.target.value)} placeholder="Ej. 11.800.000" required step="1" type="number" value={balanceInput} /></div>
                  </div>
                  <div className="field">
                    <label htmlFor="monthly-payment">Cuota mensual</label>
                    <div className="input-prefix"><span>$</span><input id="monthly-payment" inputMode="numeric" min="1" onChange={(event) => setMonthlyPaymentInput(event.target.value)} placeholder="Aún no lo recuerdo" step="1" type="number" value={monthlyPaymentInput} /></div>
                  </div>
                </div>
                <button className="button button-secondary" disabled={busy} type="submit">
                  {busy ? "Guardando..." : "Actualizar saldo"}
                </button>
                <p className="helper-text">Usa el saldo informado por la entidad financiera; no lo estimamos restando las cuotas.</p>
              </form>

              <div className="divider" />
              <h3 className="form-section-label">Registrar pago al crédito</h3>
              <form className="stack-form" onSubmit={handlePaymentSubmit}>
                <div className="form-row">
                  <div className="field"><label htmlFor="payment-amount">Total debitado</label><div className="input-prefix"><span>$</span><input id="payment-amount" inputMode="numeric" min="1" name="amount" placeholder="Ej. 524.763" required step="1" type="number" /></div></div>
                  <div className="field"><label htmlFor="payment-date">Fecha</label><input id="payment-date" max={today || undefined} name="paid_on" onChange={(event) => setPaymentDate(event.target.value)} required type="date" value={paymentDate} /></div>
                </div>
                <div className="field"><label htmlFor="payment-note">Nota <span>(opcional)</span></label><input id="payment-note" maxLength={160} name="note" placeholder="Ej. Cuota de diciembre" type="text" /></div>
                <p className="helper-text">Incluye la cuota, el seguro y los aportes; no registres solo el abono a capital.</p>
                <button className="button button-primary" disabled={busy} type="submit">{busy ? "Guardando..." : "Guardar pago"}</button>
              </form>

              <div className="history-block">
                <div className="history-title"><h3>Pagos registrados</h3><span>{payments.length}</span></div>
                {payments.length === 0 ? <p className="empty-copy">Aún no hay pagos registrados.</p> : (
                  <ul className="record-list">
                    {payments.slice(0, 5).map((payment) => (
                      <li className="record-item" key={payment.id}>
                        <span className="record-description"><strong>{payment.note || "Pago del crédito"}</strong><small>{formatDate(payment.paid_on)}</small></span>
                        <span className="record-amount">{formatMoney(payment.amount)}</span>
                        <button aria-label={`Eliminar abono de ${formatMoney(payment.amount)}`} className="delete-record" disabled={busy} onClick={() => void deletePayment(payment)} type="button">×</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ) : (
            <section className="panel">
              <div className="panel-heading">
                <h2>Registrar gasto</h2>
                <span className="expense-total">{formatMoney(totalExpenses)} en total</span>
              </div>
              {!motorcycle?.model && <p className="inline-hint">Elige tu moto en Resumen para asociar los gastos.</p>}
              <form className="stack-form" onSubmit={handleExpenseSubmit}>
                <div className="field"><label htmlFor="expense-category">Categoría</label><select defaultValue="gasolina" id="expense-category" name="category">{CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></div>
                <div className="form-row">
                  <div className="field"><label htmlFor="expense-amount">Valor</label><div className="input-prefix"><span>$</span><input id="expense-amount" inputMode="numeric" min="1" name="amount" placeholder="Ej. 35.000" required step="1" type="number" /></div></div>
                  <div className="field"><label htmlFor="expense-date">Fecha</label><input id="expense-date" max={today || undefined} name="spent_on" onChange={(event) => setExpenseDate(event.target.value)} required type="date" value={expenseDate} /></div>
                </div>
                <div className="field"><label htmlFor="odometer">Kilometraje <span>(opcional)</span></label><div className="input-suffix"><input id="odometer" inputMode="numeric" min="0" name="odometer" placeholder="Ej. 1.250" step="1" type="number" /><span>km</span></div></div>
                <div className="field"><label htmlFor="expense-note">Detalle <span>(opcional)</span></label><input id="expense-note" maxLength={160} name="note" placeholder="Taller, estación, observación..." type="text" /></div>
                <button className="button button-primary" disabled={busy || !motorcycle?.model} type="submit">{busy ? "Guardando..." : "Guardar gasto"}</button>
              </form>

              <div className="history-block">
                <div className="history-title"><h3>Gastos recientes</h3><span>{expenses.length}</span></div>
                {expenses.length === 0 ? <p className="empty-copy">Aún no hay gastos registrados.</p> : (
                  <ul className="record-list">
                    {expenses.slice(0, 5).map((expense) => (
                      <li className="record-item" key={expense.id}>
                        <span className="record-description"><strong>{CATEGORY_LABELS[expense.category] ?? "Otro gasto"}</strong><small>{formatDate(expense.spent_on)}{expense.odometer_km !== null ? ` · ${expense.odometer_km.toLocaleString("es-CO")} km` : ""}</small></span>
                        <span className="record-amount">{formatMoney(expense.amount)}</span>
                        <button aria-label={`Eliminar gasto de ${formatMoney(expense.amount)}`} className="delete-record" disabled={busy} onClick={() => void deleteExpense(expense)} type="button">×</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}
        </div>
      </section>
    </main>
  );
}
