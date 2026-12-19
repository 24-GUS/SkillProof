import { useEffect, useState } from "react";
import translations from "../i18n/translations.json";
import type { Lang } from "../components/Navbar";

type VerifiedSkill = {
  skill_id: string;
  name?: string;
  level: number;
  evidence_type: string;
  data_origin?: string;
};

type VerifyPayload = {
  cred_id: string;
  handle: string;
  role_id: string;
  verified_skills: VerifiedSkill[];
  evidence_digest: string;
  issued_at: string;
  data_origin: string;
};

type VerifyResult = {
  valid: boolean;
  reason?: string | null;
  id?: string;
  jws?: string;
  payload?: VerifyPayload;
  evidenceDigest?: string;
  dataOrigin?: string;
  issuedAt?: string;
};

function mutateJwsSignature(jws: string): string {
  const parts = jws.split(".");
  if (parts.length !== 3) return `${jws}X`;
  const sig = parts[2];
  const last = sig[sig.length - 1];
  const replacement = last === "A" ? "B" : "A";
  return `${parts[0]}.${parts[1]}.${sig.slice(0, -1)}${replacement}`;
}

export function VerifyPage({
  credentialId,
  lang,
}: {
  credentialId: string | null;
  lang: Lang;
}) {
  const t = translations[lang];
  const [inputId, setInputId] = useState(credentialId ?? "");
  const [record, setRecord] = useState<VerifyResult | null>(null);
  const [tampered, setTampered] = useState(false);
  const [tamperCheck, setTamperCheck] = useState<{ valid: boolean; reason?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function verifyId(id: string) {
    if (!id.trim()) return;
    setLoading(true);
    setError(null);
    setTampered(false);
    setTamperCheck(null);
    try {
      const res = await fetch(`/api/credentials/verify/${encodeURIComponent(id.trim())}`);
      const data = (await res.json()) as VerifyResult;
      if (!res.ok) {
        setRecord(null);
        setError(data.reason === "not_found" ? "Credential ID not found." : `HTTP ${res.status}`);
        return;
      }
      setRecord(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (credentialId) {
      setInputId(credentialId);
      void verifyId(credentialId);
    }
  }, [credentialId]);

  async function toggleTamper() {
    if (!record?.jws) return;
    if (tampered) {
      setTampered(false);
      setTamperCheck(null);
      return;
    }
    setLoading(true);
    try {
      const mutated = mutateJwsSignature(record.jws);
      const res = await fetch("/api/credentials/verify-raw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jws: mutated }),
      });
      const check = (await res.json()) as { valid: boolean; reason?: string };
      setTampered(true);
      setTamperCheck(check);
    } finally {
      setLoading(false);
    }
  }

  const isCurrentlyValid = tampered ? Boolean(tamperCheck?.valid) : Boolean(record?.valid);
  const payload = record?.payload;

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div style={card}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <input
            value={inputId}
            onChange={(e) => setInputId(e.target.value)}
            placeholder="Paste credential ID (e.g. sp_...)"
            style={{
              flex: 1,
              minWidth: 160,
              padding: "6px 8px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              fontSize: 13,
            }}
          />
          <button onClick={() => verifyId(inputId)} disabled={loading || !inputId.trim()} style={btnPrimary}>
            {loading ? "Checking…" : t.tabs.verify}
          </button>
        </div>
        {!record && !error && (
          <p style={{ margin: "8px 0 0", fontSize: 12, color: "#64748b" }}>
            Issue a credential on the Assess tab to auto-load it here, or paste an existing credential ID.
          </p>
        )}
      </div>

      {error && (
        <div style={{ ...card, borderColor: "#dc2626", background: "#fef2f2", color: "#991b1b", fontSize: 13 }}>
          {error}
        </div>
      )}

      {record && payload && (
        <>
          <div
            style={{
              ...card,
              borderColor: isCurrentlyValid ? "#16a34a" : "#dc2626",
              background: isCurrentlyValid ? "#f0fdf4" : "#fef2f2",
              color: isCurrentlyValid ? "#166534" : "#991b1b",
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            {isCurrentlyValid
              ? "✓ Ed25519 Signature Valid — Tamper-Free Credential"
              : "✕ Signature Invalid — Payload Tampered"}
            {tampered && tamperCheck?.reason && (
              <div style={{ fontSize: 11, fontWeight: 400, marginTop: 4 }}>
                Server check (<code>POST /api/credentials/verify-raw</code>): <code>{tamperCheck.reason}</code>
              </div>
            )}
          </div>

          <div style={card}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
              <div style={{ fontSize: 13 }}>
                Blind Handle: <strong>{payload.handle}</strong> · Role: <strong>{payload.role_id}</strong>
              </div>
              <span style={badge}>
                {payload.data_origin === "demo_synthetic" ? "Demo data" : "Live session"}
              </span>
            </div>
            <div style={{ fontSize: 11, color: "#475569", wordBreak: "break-all", marginBottom: 10 }}>
              Credential ID: <code>{payload.cred_id}</code>
              <br />
              Evidence Digest (SHA-256): <code>{payload.evidence_digest}</code>
              <br />
              Zero PII included: no name, gender, college tier, or marks.
            </div>

            <div style={{ display: "grid", gap: 6 }}>
              {payload.verified_skills.map((s) => (
                <div
                  key={s.skill_id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: 4,
                    borderTop: "1px solid #f1f5f9",
                    paddingTop: 6,
                    fontSize: 13,
                  }}
                >
                  <span>
                    <strong>{s.skill_id}</strong> {s.name ?? ""}
                  </span>
                  <span style={{ fontSize: 12 }}>
                    <strong>{t.levels[String(s.level) as "0" | "1" | "2" | "3" | "4"]}</strong>{" "}
                    <span style={badge}>{s.evidence_type}</span>
                  </span>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                onClick={toggleTamper}
                disabled={loading}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: tampered ? "1px solid #16a34a" : "1px solid #dc2626",
                  background: tampered ? "#f0fdf4" : "#fef2f2",
                  color: tampered ? "#166534" : "#991b1b",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {tampered ? t.restore_valid : t.simulate_tamper}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

const card: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  padding: 12,
  background: "#fff",
};
const btnPrimary: React.CSSProperties = {
  padding: "6px 12px",
  borderRadius: 6,
  border: "none",
  background: "#0f172a",
  color: "#fff",
  fontSize: 13,
  cursor: "pointer",
};
const badge: React.CSSProperties = {
  fontSize: 11,
  padding: "2px 6px",
  borderRadius: 999,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  color: "#334155",
};
