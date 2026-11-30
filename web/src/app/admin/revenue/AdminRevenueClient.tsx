"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminContext } from "../admin-context";
import AbandonedCheckouts from "./AbandonedCheckouts";

type Tier = "clear" | "deep" | "individual" | "family" | "schools";

/** Four categories (Gadi 2026-10-10): legacy Clear and Deep are Individual. */
const showTier = (t: Tier): "individual" | "family" | "schools" => (t === "family" || t === "schools" ? t : "individual");

/** Breakdown rows merged by the shown category and billing. */
function mergeRows(rows: BreakdownEntry[]): BreakdownEntry[] {
  const m = new Map<string, BreakdownEntry>();
  for (const r of rows) {
    const tier = showTier(r.tier);
    const k = `${tier}_${r.billing}`;
    const cur = m.get(k) ?? { tier, billing: r.billing, count: 0, mrr: 0 };
    cur.count += r.count;
    cur.mrr += r.mrr;
    m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => b.mrr - a.mrr);
}

/** An amount in the customer's own currency (Gadi 2026-11-30: always, never converted). */
function nativeMoney(amount: number, currency: string): string {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount); }
  catch { return `${amount.toFixed(2)} ${currency.toUpperCase()}`; }
}

type Subscriber = {
  uid: string;
  email: string | null;
  tier: Tier;
  billing: "monthly" | "yearly" | "unknown";
  monthlyUsd: number;
  currency: string;
  /** One invoice in the currency the customer pays in. */
  amountNative?: number;
  chargeCurrency?: string;
  status: string;
  cancelAtPeriodEnd: boolean;
  trialEnd: string | null;
  signedUpAt: string | null;
  stripeCustomerId: string | null;
  country: string | null;
  hasCard?: boolean;
};

type BreakdownEntry = { tier: Tier; billing: "monthly" | "yearly"; count: number; mrr: number };

type RevenueResponse = {
  generatedAt: string;
  summary: {
    mrrUsd: number;
    arrUsd: number;
    trialingMrrUsd: number;
    trialingArrUsd: number;
    trialingCardedMrrUsd: number;
    trialingCardlessMrrUsd: number;
    trialingCardedCount: number;
    trialingCardlessCount: number;
    totalMrrUsd: number;
    totalArrUsd: number;
    activePayingCount: number;
    trialingCount: number;
    atRiskCount: number;
    recentlyCanceledCount: number;
  };
  breakdown: BreakdownEntry[];
  trialingBreakdown: BreakdownEntry[];
  active: Subscriber[];
  atRisk: Subscriber[];
  recentlyCanceled: Subscriber[];
};

const STRINGS = {
  en: {
    title: "Revenue",
    loading: "Loading…",
    cardMRR: "Monthly recurring",
    cardFuture: "Future (pipeline)",
    cardlessNote: (a: number, b: number, mrr: string) => `${a} with a card · ${b} without (${mrr}, won't charge)`,
    cardTotal: "Total (incl. trials)",
    cardARR: "Annual recurring",
    cardActive: "Active (paying)",
    cardTrialing: "In trial",
    cardAtRisk: "At risk",
    breakdownTitle: "MRR breakdown (paying)",
    trialBreakdownTitle: "Trial pipeline (not yet paying)",
    tierIndividual: "Individual", tierFamily: "Family", tierSchools: "Schools",
    activeTitle: "Active subscribers",
    atRiskTitle: "At-risk subscriptions",
    recentlyCanceledTitle: "Recently canceled (30 days)",
    emptyActive: "No active subscribers yet.",
    emptyAtRisk: "No at-risk subscriptions, clean books.",
    emptyCanceled: "No cancellations in the last 30 days.",
    colCustomer: "Customer",
    colPlan: "Plan",
    colBilling: "Billing",
    colMRR: "Charge",
    colStatus: "Status",
    colSignedUp: "Signed up",
    colStripe: "Stripe",
    openInStripe: "Open",
    billingMonthly: "Monthly",
    billingYearly: "Yearly",
    billingUnknown: ", ",
    willCancel: "Cancels at period end",
    noCard: "No card, won't charge",
  },
  he: {
    title: "הכנסות",
    loading: "טוען…",
    cardMRR: "הכנסה חודשית",
    cardFuture: "הכנסה עתידית",
    cardlessNote: (a: number, b: number, mrr: string) => `${a} עם כרטיס · ${b} בלי (${mrr}, לא ייגבו)`,
    cardTotal: "סכום כולל",
    cardARR: "הכנסה שנתית",
    cardActive: "משלמים פעילים",
    cardTrialing: "בניסיון",
    cardAtRisk: "בסיכון",
    breakdownTitle: "פירוט הכנסה חודשית (משלמים)",
    trialBreakdownTitle: "פייפליין ניסיונות (עדיין לא משלמים)",
    tierIndividual: "Individual", tierFamily: "Family", tierSchools: "בתי ספר",
    activeTitle: "מנויים פעילים",
    atRiskTitle: "מנויים בסיכון",
    recentlyCanceledTitle: "בוטלו לאחרונה (30 ימים)",
    emptyActive: "עוד אין מנויים פעילים.",
    emptyAtRisk: "אין מנויים בסיכון.",
    emptyCanceled: "אין ביטולים ב-30 הימים האחרונים.",
    colCustomer: "לקוח",
    colPlan: "מסלול",
    colBilling: "חיוב",
    colMRR: "סכום החיוב",
    colStatus: "סטטוס",
    colSignedUp: "נרשם",
    colStripe: "Stripe",
    openInStripe: "פתח",
    billingMonthly: "חודשי",
    billingYearly: "שנתי",
    billingUnknown: ", ",
    willCancel: "מבוטל בסוף התקופה",
    noCard: "ללא כרטיס, לא ייגבה",
  },
} as const;

function FlagImg({ iso2 }: { iso2: string }) {
  return (
    <img
      src={`https://flagcdn.com/40x30/${iso2.toLowerCase()}.png`}
      srcSet={`https://flagcdn.com/80x60/${iso2.toLowerCase()}.png 2x`}
      width={18} height={13} alt="" loading="lazy"
      style={{ borderRadius: 2, display: "inline-block", verticalAlign: "middle", boxShadow: "0 0 0 0.5px rgba(15,23,42,0.18)" }}
    />
  );
}

function tierBadge(tier: Tier) {
  if (tier === "schools") return { label: "Schools", bg: "#FEF3C7", fg: "#92400E" };
  if (tier === "family")  return { label: "Family",  bg: "#DCFCE7", fg: "#166534" };
  return                        { label: "Individual", bg: "#EDE9FE", fg: "#5B21B6" };
}

const TIER_COLOR: Record<Tier, string> = {
  clear: "#7C3AED", deep: "#7C3AED", individual: "#7C3AED", family: "#16A34A", schools: "#CA8A04",
};

function formatDate(iso: string | null): string {
  if (!iso) return ", ";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export default function AdminRevenueClient() {
  const { secret, lang } = useAdminContext();
  const [data, setData] = useState<RevenueResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = STRINGS[lang];

  // Read live from Stripe. Re-fetch on mount, on focus/visibility, and every
  // 60s while visible, so the numbers are never a stale snapshot (Gadi
  // 2026-08-06: the trial pipeline grows through the day).
  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/admin/revenue?secret=${encodeURIComponent(secret)}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          const j = (await r.json().catch(() => null)) as { error?: string } | null;
          throw new Error(j?.error ?? `HTTP ${r.status}`);
        }
        return r.json() as Promise<RevenueResponse>;
      })
      .then((j) => setData(j))
      .catch((e) => setError(String(e instanceof Error ? e.message : e)))
      .finally(() => setLoading(false));
  }, [secret]);

  useEffect(() => {
    load();
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", onVisible);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 60_000);
    return () => {
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(interval);
    };
  }, [load]);

  return (
    <>
      <div style={{ marginBottom: 24, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: "#111827" }}>{t.title}</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {data?.generatedAt && (
            <span style={{ fontSize: 12.5, color: "#9CA3AF" }}>
              {(lang === "he" ? "עודכן " : "as of ") + new Date(data.generatedAt).toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={load}
            disabled={loading}
            style={{ padding: "8px 16px", borderRadius: 10, border: "1px solid #D1D5DB", background: "#fff", color: "#374151", fontWeight: 700, fontSize: 14, cursor: loading ? "default" : "pointer", opacity: loading ? 0.6 : 1, fontFamily: "inherit" }}
          >
            {loading ? "…" : (lang === "he" ? "רענון" : "Refresh")}
          </button>
        </div>
      </div>

      {loading && <div style={{ padding: 32, textAlign: "center", color: "#6B7280" }}>{t.loading}</div>}
      {error && (
        <div style={{ background: "#FEF2F2", color: "#991B1B", padding: 12, borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
          {error}
        </div>
      )}

      {data && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 24 }}>
            <BigCard label={t.cardMRR} value={`$${data.summary.mrrUsd.toFixed(2)}`} accent="#0EA5A5" />
            <BigCard
              label={t.cardFuture}
              value={`${data.summary.trialingMrrUsd.toFixed(2)}`}
              accent="#F59E0B"
            />
            <BigCard label={t.cardTotal} value={`$${data.summary.totalMrrUsd.toFixed(2)}`} accent="#7C3AED" />
            <BigCard label={t.cardARR} value={`$${data.summary.arrUsd.toFixed(2)}`} accent="#0E7490" />
            <BigCard label={t.cardActive} value={data.summary.activePayingCount} accent="#7C3AED" />
            <BigCard label={t.cardTrialing} value={data.summary.trialingCount} accent="#0891B2" />
            <BigCard label={t.cardAtRisk} value={data.summary.atRiskCount} accent={data.summary.atRiskCount > 0 ? "#DC2626" : "#9CA3AF"} />
          </div>

          <div style={{ ...cardStyle, marginBottom: 24 }}>
            <div style={sectionTitleStyle}>{t.breakdownTitle}</div>
            {data.breakdown.length === 0 ? (
              <div style={{ color: "#9CA3AF", fontSize: 13, padding: "12px 0" }}>{t.emptyActive}</div>
            ) : (
              mergeRows(data.breakdown).map((b) => {
                const tierLabel = b.tier === "family" ? t.tierFamily : b.tier === "schools" ? t.tierSchools : t.tierIndividual;
                const billingLabel = b.billing === "monthly" ? t.billingMonthly : t.billingYearly;
                return (
                  <BreakdownRow
                    key={`${b.tier}_${b.billing}`}
                    label={`${tierLabel} · ${billingLabel}`}
                    count={b.count}
                    mrr={b.mrr}
                    color={TIER_COLOR[b.tier]}
                  />
                );
              })
            )}
          </div>

          {data.trialingBreakdown.length > 0 && (
            <div style={{ ...cardStyle, marginBottom: 24 }}>
              <div style={sectionTitleStyle}>{t.trialBreakdownTitle}</div>
              {mergeRows(data.trialingBreakdown).map((b) => {
                const tierLabel = b.tier === "family" ? t.tierFamily : b.tier === "schools" ? t.tierSchools : t.tierIndividual;
                const billingLabel = b.billing === "monthly" ? t.billingMonthly : t.billingYearly;
                return (
                  <BreakdownRow
                    key={`trial_${b.tier}_${b.billing}`}
                    label={`${tierLabel} · ${billingLabel}`}
                    count={b.count}
                    mrr={b.mrr}
                    color={TIER_COLOR[b.tier]}
                  />
                );
              })}
            </div>
          )}

          <AbandonedCheckouts secret={secret} lang={lang} />

          <SubscriberTable title={t.activeTitle} rows={data.active} empty={t.emptyActive} t={t} />
          {data.atRisk.length > 0 && (
            <SubscriberTable title={t.atRiskTitle} rows={data.atRisk} empty={t.emptyAtRisk} t={t} accentColor="#DC2626" />
          )}
          <SubscriberTable title={t.recentlyCanceledTitle} rows={data.recentlyCanceled} empty={t.emptyCanceled} t={t} />
        </>
      )}
    </>
  );
}

function SubscriberTable({
  title, rows, empty, t, accentColor,
}: {
  title: string;
  rows: Subscriber[];
  empty: string;
  // Union over both language variants — TypeScript narrows `as const`
  // literal-typed dictionaries to their specific values, so HE strings
  // aren't a subtype of EN strings even though both have the same shape.
  t: (typeof STRINGS)[keyof typeof STRINGS];
  accentColor?: string;
}) {
  return (
    <div style={{ ...cardStyle, marginBottom: 24 }}>
      <div style={{ ...sectionTitleStyle, color: accentColor ?? "#6B7280" }}>{title}</div>
      {rows.length === 0 ? (
        <div style={{ color: "#9CA3AF", fontSize: 13, padding: "12px 0" }}>{empty}</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #E5E7EB" }}>
                <Th>{t.colCustomer}</Th>
                <Th align="center">{t.colPlan}</Th>
                <Th align="center">{t.colBilling}</Th>
                <Th align="center">{t.colMRR}</Th>
                <Th align="center">{t.colStatus}</Th>
                <Th>{t.colSignedUp}</Th>
                <Th align="center">{t.colStripe}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const badge = tierBadge(r.tier);
                const billingLabel =
                  r.billing === "monthly" ? t.billingMonthly :
                  r.billing === "yearly"  ? t.billingYearly :
                  t.billingUnknown;
                return (
                  <tr key={r.uid} style={{ borderBottom: "1px solid #F3F4F6" }}>
                    <td style={{ padding: "10px 12px", textAlign: "start", color: "#111827" }}>
                      {r.email ?? ", "}
                      {r.country && (
                        <span style={{ marginInlineStart: 6, display: "inline-flex", verticalAlign: "middle" }}>
                          <FlagImg iso2={r.country} />
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "center" }}>
                      <span style={{ background: badge.bg, color: badge.fg, padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "center", color: "#374151" }}>{billingLabel}</td>
                    <td style={{ padding: "10px 12px", textAlign: "center", color: "#111827", fontWeight: 600 }}>
                      <span dir="ltr">{r.amountNative && r.amountNative > 0 ? nativeMoney(r.amountNative, r.chargeCurrency ?? r.currency) : r.monthlyUsd > 0 ? `$${r.monthlyUsd.toFixed(2)}` : ", "}</span>
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "center" }}>
                      <span style={{ fontSize: 11, color: r.status === "active" || r.status === "trialing" ? "#0E7490" : "#DC2626", textTransform: "capitalize", fontWeight: 600 }}>
                        {r.status || ", "}
                      </span>
                      {r.cancelAtPeriodEnd && (
                        <div style={{ fontSize: 10, color: "#DC2626", marginTop: 2 }}>{t.willCancel}</div>
                      )}
                      {r.status === "trialing" && r.hasCard === false && (
                        <div style={{ fontSize: 10, color: "#B45309", marginTop: 2, fontWeight: 600 }}>{t.noCard}</div>
                      )}
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "start", color: "#6B7280", fontSize: 12 }}>{formatDate(r.signedUpAt)}</td>
                    <td style={{ padding: "10px 12px", textAlign: "center" }}>
                      {r.stripeCustomerId ? (
                        <a href={`https://dashboard.stripe.com/customers/${r.stripeCustomerId}`} target="_blank" rel="noopener noreferrer" style={{ color: "#7C3AED", fontSize: 12, fontWeight: 600, textDecoration: "none" }}>
                          {t.openInStripe} ↗
                        </a>
                      ) : ", "}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function BigCard({ label, value, accent, sub }: { label: string; value: string | number; accent?: string; sub?: string }) {
  return (
    <div style={{ background: "white", border: "1px solid #E5E7EB", borderRadius: 12, padding: 16, textAlign: "center" }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#6B7280", marginBottom: 8, letterSpacing: 0.5, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color: accent ?? "#111827", lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "#9CA3AF", marginTop: 6, lineHeight: 1.3 }}>{sub}</div>}
    </div>
  );
}

function BreakdownRow({ label, count, mrr, color }: { label: string; count: number; mrr: number; color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #F3F4F6" }}>
      <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 999, background: color, marginInlineEnd: 10 }} />
      <span style={{ flex: 1, fontSize: 13, color: "#374151" }}>{label}</span>
      <span style={{ fontSize: 13, color: "#6B7280", marginInlineEnd: 14 }}>{count}</span>
      <span style={{ fontSize: 14, color: "#111827", fontWeight: 600, minWidth: 70, textAlign: "end" }}>${mrr.toFixed(2)}</span>
    </div>
  );
}

function Th({ children, align }: { children: React.ReactNode; align?: "center" }) {
  return (
    <th style={{ padding: "10px 12px", textAlign: align ?? "start", color: "#6B7280", fontWeight: 600, fontSize: 11, letterSpacing: 0.5, textTransform: "uppercase" }}>
      {children}
    </th>
  );
}

const cardStyle: React.CSSProperties = {
  background: "white",
  border: "1px solid #E5E7EB",
  borderRadius: 12,
  padding: 16,
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: "#6B7280",
  marginBottom: 12,
  letterSpacing: 0.5,
  textTransform: "uppercase",
};
