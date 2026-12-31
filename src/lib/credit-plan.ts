export const CREDIT_PLAN = {
  principal: 13_000_000,
  termMonths: 36,
  dueDay: 5,
  firstPaymentDate: "2027-01-05",
  firstPaymentAmount: 43_615,
  monthlyPayment: 524_763,
  finalPayment: 524_759,
  totalPayments: 18_935_079,
  totalInterest: 4_484_510,
  totalInsurance: 190_569,
  totalContributions: 1_260_000,
} as const;

export type ScheduledPayment = {
  period: number;
  dueOn: string;
  amount: number;
};

export function getNextScheduledPayment(
  today: string,
  payments: Array<{ paid_on: string; amount: number }>,
): ScheduledPayment | null {
  if (!today) {
    return null;
  }

  const paidByMonth = new Map<string, number>();
  for (const payment of payments) {
    const month = payment.paid_on.slice(0, 7);
    paidByMonth.set(month, (paidByMonth.get(month) ?? 0) + payment.amount);
  }

  for (let period = 0; period <= CREDIT_PLAN.termMonths; period += 1) {
    const dueOn = new Date(Date.UTC(2027, period, CREDIT_PLAN.dueDay))
      .toISOString()
      .slice(0, 10);
    const amount =
      period === 0
        ? CREDIT_PLAN.firstPaymentAmount
        : period === CREDIT_PLAN.termMonths
          ? CREDIT_PLAN.finalPayment
          : CREDIT_PLAN.monthlyPayment;
    const paidInDueMonth = paidByMonth.get(dueOn.slice(0, 7)) ?? 0;

    if (paidInDueMonth < amount) {
      return { period, dueOn, amount };
    }
  }

  return null;
}
