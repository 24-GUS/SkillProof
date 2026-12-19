import { useEffect, useState } from "react";
import { Navbar, type Lang, type LearnerSection, type Tab } from "./components/Navbar";
import { AssessmentPage } from "./pages/AssessmentPage";
import { RoadmapPage } from "./pages/RoadmapPage";
import { VerifyPage } from "./pages/VerifyPage";
import { RecruiterPage } from "./pages/RecruiterPage";
import { FairnessPage } from "./pages/FairnessPage";

export default function App() {
  const [tab, setTab] = useState<Tab>("learner");
  const [learnerSection, setLearnerSection] = useState<LearnerSection>("assess");
  const [lang, setLang] = useState<Lang>(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("sp_lang") : null;
    return saved === "kn" || saved === "hi" ? saved : "en";
  });
  const [learnerId, setLearnerId] = useState("L001");
  const [roleId, setRoleId] = useState("J01");
  const [engineLabel, setEngineLabel] = useState("Rubric Engine: Checking…");
  const [issuedCredId, setIssuedCredId] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem("sp_lang", lang);
  }, [lang]);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) =>
        setEngineLabel(
          d.llmConfigured
            ? "Rubric Engine: Live LLM"
            : "Rubric Engine: Deterministic"
        )
      )
      .catch(() => setEngineLabel("API Offline"));
  }, []);

  return (
    <main
      style={{
        fontFamily: "system-ui, -apple-system, sans-serif",
        maxWidth: 720,
        margin: "0 auto",
        padding: 12,
        background: "#f1f5f9",
        minHeight: "100vh",
        boxSizing: "border-box",
        overflowX: "hidden",
      }}
    >
      <Navbar
        activeTab={tab}
        onTabChange={setTab}
        learnerSection={learnerSection}
        onLearnerSectionChange={setLearnerSection}
        lang={lang}
        onLangChange={setLang}
        engineLabel={engineLabel}
      />

      {tab === "learner" && learnerSection === "assess" && (
        <AssessmentPage
          learnerId={learnerId}
          setLearnerId={setLearnerId}
          roleId={roleId}
          setRoleId={setRoleId}
          lang={lang}
          onLangChange={setLang}
          onIssued={(cred) => {
            setIssuedCredId(cred.id);
            setTab("verify");
          }}
        />
      )}

      {tab === "learner" && learnerSection === "roadmap" && (
        <RoadmapPage learnerId={learnerId} roleId={roleId} lang={lang} />
      )}

      {tab === "verify" && (
        <VerifyPage credentialId={issuedCredId} lang={lang} />
      )}

      {tab === "recruiter" && <RecruiterPage />}

      {tab === "fairness" && <FairnessPage lang={lang} />}
    </main>
  );
}
