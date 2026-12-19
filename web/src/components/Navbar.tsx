import React from "react";
import translations from "../i18n/translations.json";

export type Lang = "en" | "kn" | "hi";
export type Tab = "learner" | "verify" | "recruiter" | "fairness";
export type LearnerSection = "assess" | "roadmap";

interface NavbarProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  learnerSection: LearnerSection;
  onLearnerSectionChange: (section: LearnerSection) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  engineLabel: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  learnerSection,
  onLearnerSectionChange,
  lang,
  onLangChange,
  engineLabel,
}) => {
  const t = translations[lang];
  const tabs: Tab[] = ["learner", "verify", "recruiter", "fairness"];

  return (
    <header style={{ marginBottom: 12 }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 8,
          marginBottom: 8,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 20, color: "#0f172a", letterSpacing: -0.3 }}>
            SkillProof
          </h1>
          <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>{t.tagline}</div>
          <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: "2px 8px",
                borderRadius: 999,
                background: engineLabel.includes("Live") ? "#dcfce7" : "#e0f2fe",
                color: engineLabel.includes("Live") ? "#166534" : "#075985",
                border: engineLabel.includes("Live") ? "1px solid #86efac" : "1px solid #7dd3fc",
              }}
            >
              {engineLabel}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 4, flexShrink: 0 }} role="group" aria-label="Language">
          {(["en", "kn", "hi"] as Lang[]).map((code) => (
            <button
              key={code}
              onClick={() => onLangChange(code)}
              style={{
                padding: "4px 8px",
                fontSize: 12,
                fontWeight: lang === code ? 600 : 400,
                borderRadius: 6,
                border: lang === code ? "1px solid #0f172a" : "1px solid #cbd5e1",
                background: lang === code ? "#0f172a" : "#fff",
                color: lang === code ? "#fff" : "#334155",
                cursor: "pointer",
              }}
            >
              {code === "en" ? "EN" : code === "kn" ? "ಕನ್ನಡ" : "हिन्दी"}
            </button>
          ))}
        </div>
      </div>

      <nav
        aria-label="Main navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          paddingBottom: 6,
          borderBottom: "1px solid #cbd5e1",
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => onTabChange(tab)}
            style={{
              padding: "6px 10px",
              fontSize: 12,
              fontWeight: activeTab === tab ? 600 : 500,
              borderRadius: 6,
              border: "none",
              background: activeTab === tab ? "#0f172a" : "#e2e8f0",
              color: activeTab === tab ? "#fff" : "#0f172a",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {t.tabs[tab]}
          </button>
        ))}
      </nav>

      {activeTab === "learner" && (
        <nav
          aria-label="Learner views"
          style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingTop: 8 }}
        >
          {(["assess", "roadmap"] as LearnerSection[]).map((section) => (
            <button
              key={section}
              type="button"
              onClick={() => onLearnerSectionChange(section)}
              aria-current={learnerSection === section ? "page" : undefined}
              style={{
                padding: "5px 9px",
                fontSize: 12,
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                background: learnerSection === section ? "#fff" : "transparent",
                color: "#334155",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {t.learnerSections[section]}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
};
