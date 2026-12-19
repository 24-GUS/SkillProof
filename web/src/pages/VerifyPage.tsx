import { useEffect, useState } from "react";
import QRCode from "qrcode";
import translations from "../i18n/translations.json";
import type { Lang } from "../components/Navbar";

type VerifiedSkill = {
  skill_id: string;
  name?: string;
  level: number;
  evidence_type: string;
  data_origin?: string;
  evidence_quotes?: string[];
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

/** Real scannable QR code rendered via `qrcode` as a data URL. */
function ScannableQr({ value, size = 104 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl("");
      return;
    }
    QRCode.toDataURL(value, { width: size * 2, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) return null;
  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={`Scannable QR code for ${value}`}
      style={{ border: "1px solid #e2e8f0", borderRadius: 6, background: "#fff", flexShrink: 0 }}
    />
  );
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
  const [showExternal, setShowExternal] = useState(false);
  const [externalJws, setExternalJws] = useState("");
  const [externalResult, setExternalResult] = useState<{
    valid: boolean;
    reason?: string;
    payload?: Record<string, unknown>;
  } | null>(null);

  async function verifyId(id: string) {
    if (!id.trim()) return;
    setLoading(true);
    setError(null);
    setRecord(null);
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

  function downloadProof() {
    if (!record || !payload) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            id: record.id,
            jws: record.jws,
            payload,
            evidenceDigest: record.evidenceDigest,
            issuedAt: record.issuedAt,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${payload.cred_id}.jws.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function verifyExternal() {
    if (!externalJws.trim()) return;
    setLoading(true);
    setExternalResult(null);
    try {
      const res = await fetch("/api/credentials/verify-raw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jws: externalJws.trim() }),
      });
      setExternalResult(await res.json());
    } finally {
      setLoading(false);
    }
  }

  const isCurrentlyValid = tampered ? Boolean(tamperCheck?.valid) : Boolean(record?.valid);
  const payload = record?.payload;
  const verifyUrl =
    payload && typeof window !== "undefined"
      ? `${window.location.origin}/verify/${payload.cred_id}`
      : payload
        ? `/verify/${payload.cred_id}`
        : "";

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div style={card}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <input
            id="verify-credential-id"
            name="credentialId"
            aria-label="Credential ID"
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
              borderLeft: isCurrentlyValid ? "5px solid #16a34a" : "5px solid #dc2626",
              background: isCurrentlyValid ? "#f0fdf4" : "#fef2f2",
              color: isCurrentlyValid ? "#166534" : "#991b1b",
              fontWeight: 700,
              fontSize: 14,
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{ flexShrink: 0, marginTop: 1 }}
            >
              {isCurrentlyValid ? (
                <>
                  <path d="M20 6 9 17l-5-5" />
                </>
              ) : (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <path d="m15 9-6 6" />
                  <path d="m9 9 6 6" />
                </>
              )}
            </svg>
            <div>
              {isCurrentlyValid
                ? "Ed25519 Signature Valid — Tamper-Free Credential"
                : "Signature Invalid — Payload Tampered"}
              {tampered && tamperCheck?.reason && (
                <div style={{ fontSize: 11, fontWeight: 500, marginTop: 4 }}>
                  Server check (<code>POST /api/credentials/verify-raw</code>): <code>{tamperCheck.reason}</code>
                </div>
              )}
            </div>
          </div>

          <div style={card}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10, marginBottom: 10, alignItems: "flex-start" }}>
              <div style={{ flex: 1, minWidth: 190 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <span style={{ fontSize: 13 }}>
                    Blind Handle: <strong>{payload.handle}</strong> · Role: <strong>{payload.role_id}</strong>
                  </span>
                  <span style={badge}>
                    {payload.data_origin === "demo_synthetic" ? "Demo data" : "Live session"}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: "#475569", wordBreak: "break-all" }}>
                  Credential ID: <code>{payload.cred_id}</code>
                  <br />
                  Evidence Digest (SHA-256): <code>{payload.evidence_digest}</code>
                  <br />
                  Issued: {new Date(payload.issued_at).toLocaleString()}
                  <br />
                  Zero PII included: no name, gender, college tier, or marks.
                </div>
              </div>
              <div style={{ display: "grid", justifyItems: "center", gap: 4 }}>
                <ScannableQr value={verifyUrl} size={96} />
                <span style={{ fontSize: 10, color: "#64748b" }}>/verify/{payload.cred_id}</span>
              </div>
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
                  {s.evidence_quotes && s.evidence_quotes.length > 0 && (
                    <div style={{ flexBasis: "100%", color: "#475569", fontSize: 12 }}>
                      {s.evidence_quotes.map((quote, index) => (
                        <blockquote
                          key={`${s.skill_id}-${index}`}
                          style={{
                            margin: "4px 0 0",
                            paddingLeft: 8,
                            borderLeft: "2px solid #cbd5e1",
                          }}
                        >
                          “{quote}”
                        </blockquote>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
              <a
                href={verifyUrl}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#0f172a",
                  fontSize: 12,
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                Open public verification page
              </a>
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
              <button
                type="button"
                onClick={downloadProof}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#0f172a",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Download Signed Proof (.jws.json)
              </button>
            </div>
          </div>
        </>
      )}

      <div style={card}>
        <button
          type="button"
          onClick={() => setShowExternal((v) => !v)}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            color: "#0f172a",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {showExternal ? "▾" : "▸"} Verify External JWS (Stateless)
        </button>
        {showExternal && (
          <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
            <textarea
              id="external-jws-input"
              name="externalJws"
              aria-label="External JWS token"
              rows={3}
              value={externalJws}
              onChange={(e) => setExternalJws(e.target.value)}
              placeholder="Paste any compact EdDSA JWS string (eyJhbGciOiJFZERTQSIs...) to verify without database lookup"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: 8,
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                fontSize: 12,
                fontFamily: "ui-monospace, monospace",
              }}
            />
            <div>
              <button
                type="button"
                onClick={() => void verifyExternal()}
                disabled={loading || !externalJws.trim()}
                style={btnPrimary}
              >
                Verify Raw JWS
              </button>
            </div>
            {externalResult && (
              <div
                style={{
                  padding: 8,
                  borderRadius: 6,
                  fontSize: 12,
                  border: externalResult.valid ? "1px solid #16a34a" : "1px solid #dc2626",
                  background: externalResult.valid ? "#f0fdf4" : "#fef2f2",
                  color: externalResult.valid ? "#166534" : "#991b1b",
                }}
              >
                {externalResult.valid ? (
                  <>
                    <strong>✓ Valid Ed25519 JWS</strong>
                    <pre style={{ margin: "6px 0 0", whiteSpace: "pre-wrap", fontSize: 11 }}>
                      {JSON.stringify(externalResult.payload, null, 2)}
                    </pre>
                  </>
                ) : (
                  <>
                    <strong>✕ Invalid JWS</strong> — <code>{externalResult.reason ?? "signature_mismatch"}</code>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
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
