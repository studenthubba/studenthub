"use client";

import React, { useState, useRef, useEffect } from "react";

interface Poruka {
  id: string;
  uloga: "user" | "assistant";
  tekst: string;
  vrijeme: string;
}

const BRZI_PRIJEDLOZI = [
  "Kako da pronađem stan ili cimera na platformi?",
  "Gdje mogu podijeliti ili pronaći skripte i oglase?",
  "Koji su najbolji savjeti za organizaciju učenja tokom ispitnog roka?",
];

function generisiOdgovor(pitanje: string): string {
  const q = pitanje.toLowerCase();

  if (q.includes("cimer") || q.includes("stan")) {
    return "Za pronalaženje stana ili cimera možeš pogledati sekciju **Svi oglasi** (kategorija stanova) ili otići na **Cimeri**, gdje popuniš svoj budžet, navike i preferencije te pretražuješ studente po filterima.";
  }

  if (q.includes("skript") || q.includes("oglas") || q.includes("dodaj")) {
    return "Nove oglase, skripte ili ponude možeš objaviti klikom na **Dodaj** u navigaciji, a postojeće ponude i materijale možeš pretraživati kroz **Svi oglasi** i **Forum**.";
  }

  if (q.includes("učenj") || q.includes("ispit") || q.includes("savjet")) {
    return "Podijeli gradivo na manje cjeline po danima, napravi kratke teze za svaku oblast i redovno provjeravaj razumijevanje na primjerima — kratke pauze između blokova učenja čuvaju fokus.";
  }

  return "Tu sam da ti pomognem oko snalaženja na StudentHub-u (oglasi, cimeri, kolege, poruke) i studentskih savjeta. Postavi konkretno pitanje ili klikni jedan od prijedloga iznad.";
}

function trenutnoVrijeme(): string {
  return new Date().toLocaleTimeString("bs-BA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AiAsistent() {
  const [otvoreno, setOtvoreno] = useState(false);
  const [unos, setUnos] = useState("");
  const [kucaOdgovor, setKucaOdgovor] = useState(false);
  const [poruke, setPoruke] = useState<Poruka[]>([
    {
      id: "welcome-1",
      uloga: "assistant",
      tekst:
        "Zdravo! Ja sam tvoj StudentHub AI asistent. Kako ti mogu pomoći danas?",
      vrijeme: trenutnoVrijeme(),
    },
  ]);

  const krajListeRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (otvoreno) {
      krajListeRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [poruke, kucaOdgovor, otvoreno]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const posaljiPitanje = (tekstPitanja: string) => {
    const cistTekst = tekstPitanja.trim();
    if (!cistTekst || kucaOdgovor) return;

    const korisnickaPoruka: Poruka = {
      id: `u-${Date.now()}`,
      uloga: "user",
      tekst: cistTekst,
      vrijeme: trenutnoVrijeme(),
    };

    setPoruke((prev) => [...prev, korisnickaPoruka]);
    setUnos("");
    setKucaOdgovor(true);

    const odgovorTekst = generisiOdgovor(cistTekst);

    timeoutRef.current = setTimeout(() => {
      const botPoruka: Poruka = {
        id: `a-${Date.now()}`,
        uloga: "assistant",
        tekst: odgovorTekst,
        vrijeme: trenutnoVrijeme(),
      };
      setPoruke((prev) => [...prev, botPoruka]);
      setKucaOdgovor(false);
    }, 450);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    posaljiPitanje(unos);
  };

  return (
    <>
      <style jsx>{`
        @keyframes aiWidgetFadeIn {
          from {
            opacity: 0;
            transform: translateY(12px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .ai-fab-btn {
          position: fixed;
          bottom: 24px;
          right: 24px;
          width: 56px;
          height: 56px;
          border-radius: 50%;
          border: 1px solid rgba(255, 138, 80, 0.45);
          background: linear-gradient(
            135deg,
            var(--primary-orange, #ff5722),
            #ff8547
          );
          color: #ffffff;
          font-size: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          z-index: 9995;
          box-shadow:
            0 12px 28px rgba(0, 0, 0, 0.45),
            0 0 22px rgba(255, 87, 34, 0.45);
          transition:
            transform 0.2s ease,
            box-shadow 0.2s ease,
            filter 0.2s ease;
        }

        .ai-fab-btn:hover {
          transform: translateY(-2px) scale(1.04);
          box-shadow:
            0 16px 34px rgba(0, 0, 0, 0.55),
            0 0 28px rgba(255, 87, 34, 0.65);
        }

        .ai-chat-panel {
          position: fixed;
          bottom: 92px;
          right: 24px;
          width: 370px;
          max-width: calc(100vw - 32px);
          height: 490px;
          max-height: calc(100vh - 130px);
          border-radius: 22px;
          background: rgba(14, 16, 34, 0.92);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow:
            0 24px 60px rgba(0, 0, 0, 0.65),
            0 0 0 1px rgba(255, 87, 34, 0.14);
          z-index: 9996;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          animation: aiWidgetFadeIn 0.2s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .ai-chat-header {
          padding: 14px 16px;
          background: linear-gradient(
            135deg,
            rgba(255, 87, 34, 0.18),
            rgba(26, 32, 66, 0.75)
          );
          border-bottom: 1px solid rgba(255, 255, 255, 0.09);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .ai-header-info {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .ai-avatar-badge {
          width: 36px;
          height: 36px;
          border-radius: 12px;
          background: linear-gradient(
            135deg,
            var(--primary-orange, #ff5722),
            #ff8547
          );
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 16px;
          box-shadow: 0 4px 14px rgba(255, 87, 34, 0.35);
        }

        .ai-header-title {
          color: #ffffff;
          font-size: 14.5px;
          font-weight: 700;
          margin: 0;
          line-height: 1.2;
        }

        .ai-header-sub {
          color: #b0b0c0;
          font-size: 11.5px;
          margin: 2px 0 0 0;
        }

        .ai-close-btn {
          width: 32px;
          height: 32px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.05);
          color: #d0d0e0;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          transition: all 0.15s ease;
        }

        .ai-close-btn:hover {
          background: rgba(255, 87, 34, 0.2);
          border-color: rgba(255, 87, 34, 0.45);
          color: #ffffff;
        }

        .ai-messages {
          flex: 1;
          padding: 14px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 10px;
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
        }

        .ai-msg-row {
          display: flex;
          flex-direction: column;
          max-width: 85%;
          gap: 3px;
        }

        .ai-msg-row.user {
          align-self: flex-end;
          align-items: flex-end;
        }

        .ai-msg-row.assistant {
          align-self: flex-start;
          align-items: flex-start;
        }

        .ai-msg-bubble {
          padding: 10px 13px;
          border-radius: 15px;
          font-size: 13px;
          line-height: 1.45;
          word-break: break-word;
        }

        .ai-msg-row.user .ai-msg-bubble {
          background: linear-gradient(
            135deg,
            var(--primary-orange, #ff5722),
            #ff7847
          );
          color: #ffffff;
          border-bottom-right-radius: 4px;
          box-shadow: 0 6px 16px rgba(255, 87, 34, 0.28);
        }

        .ai-msg-row.assistant .ai-msg-bubble {
          background: rgba(26, 30, 58, 0.85);
          border: 1px solid rgba(255, 255, 255, 0.09);
          color: #f0f0f8;
          border-bottom-left-radius: 4px;
        }

        .ai-msg-time {
          font-size: 10px;
          color: rgba(176, 176, 192, 0.7);
          padding: 0 4px;
        }

        .ai-suggestions {
          padding: 8px 14px 10px 14px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(10, 12, 26, 0.45);
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .ai-suggestions-label {
          font-size: 11px;
          color: #b0b0c0;
          font-weight: 600;
        }

        .ai-suggestions-list {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .ai-chip-btn {
          border: 1px solid rgba(255, 87, 34, 0.32);
          background: rgba(255, 87, 34, 0.1);
          color: #ffd0be;
          font-size: 11.5px;
          padding: 6px 10px;
          border-radius: 12px;
          cursor: pointer;
          text-align: left;
          line-height: 1.25;
          transition: all 0.15s ease;
        }

        .ai-chip-btn:hover:not(:disabled) {
          background: rgba(255, 87, 34, 0.22);
          border-color: var(--primary-orange, #ff5722);
          color: #ffffff;
        }

        .ai-chip-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .ai-input-form {
          padding: 10px 12px;
          border-top: 1px solid rgba(255, 255, 255, 0.09);
          background: rgba(12, 14, 30, 0.85);
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .ai-input {
          flex: 1;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.05);
          color: #ffffff;
          font-size: 13px;
          outline: none;
          transition: border-color 0.15s ease;
        }

        .ai-input:focus {
          border-color: var(--primary-orange, #ff5722);
        }

        .ai-input::placeholder {
          color: rgba(176, 176, 192, 0.65);
        }

        .ai-send-btn {
          width: 38px;
          height: 38px;
          border-radius: 12px;
          border: none;
          background: linear-gradient(
            135deg,
            var(--primary-orange, #ff5722),
            #ff7b4a
          );
          color: #ffffff;
          font-size: 14px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: opacity 0.15s ease, transform 0.15s ease;
        }

        .ai-send-btn:hover:not(:disabled) {
          transform: translateY(-1px);
        }

        .ai-send-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        @media (max-width: 768px) {
          .ai-fab-btn {
            bottom: 76px;
            right: 16px;
            width: 50px;
            height: 50px;
            font-size: 20px;
          }

          .ai-chat-panel {
            bottom: 136px;
            right: 16px;
            width: calc(100vw - 32px);
            height: 440px;
            max-height: calc(100vh - 160px);
          }
        }
      `}</style>

      {otvoreno && (
        <section
          className="ai-chat-panel"
          aria-label="StudentHub AI asistent"
          role="dialog"
        >
          <div className="ai-chat-header">
            <div className="ai-header-info">
              <div className="ai-avatar-badge">
                <i className="fa-solid fa-robot"></i>
              </div>
              <div>
                <h3 className="ai-header-title">StudentHub AI</h3>
                <p className="ai-header-sub">Pomoć za studente</p>
              </div>
            </div>
            <button
              type="button"
              className="ai-close-btn"
              onClick={() => setOtvoreno(false)}
              aria-label="Zatvori AI asistenta"
              title="Zatvori"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div className="ai-messages">
            {poruke.map((msg) => (
              <div key={msg.id} className={`ai-msg-row ${msg.uloga}`}>
                <div className="ai-msg-bubble">{msg.tekst}</div>
                <span className="ai-msg-time">{msg.vrijeme}</span>
              </div>
            ))}

            {kucaOdgovor && (
              <div className="ai-msg-row assistant">
                <div className="ai-msg-bubble">
                  <i
                    className="fa-solid fa-circle-notch fa-spin"
                    style={{ marginRight: "6px", color: "#ff8547" }}
                  ></i>
                  Pišem odgovor...
                </div>
              </div>
            )}

            <div ref={krajListeRef} />
          </div>

          <div className="ai-suggestions">
            <span className="ai-suggestions-label">Brzi prijedlozi:</span>
            <div className="ai-suggestions-list">
              {BRZI_PRIJEDLOZI.map((prijedlog) => (
                <button
                  key={prijedlog}
                  type="button"
                  className="ai-chip-btn"
                  disabled={kucaOdgovor}
                  onClick={() => posaljiPitanje(prijedlog)}
                >
                  {prijedlog}
                </button>
              ))}
            </div>
          </div>

          <form className="ai-input-form" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="ai-input"
              placeholder="Postavi pitanje..."
              value={unos}
              onChange={(e) => setUnos(e.target.value)}
              disabled={kucaOdgovor}
            />
            <button
              type="submit"
              className="ai-send-btn"
              disabled={!unos.trim() || kucaOdgovor}
              aria-label="Pošalji pitanje"
              title="Pošalji"
            >
              <i className="fa-solid fa-paper-plane"></i>
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-fab-btn"
        onClick={() => setOtvoreno((prev) => !prev)}
        aria-label={
          otvoreno ? "Sakrij AI asistenta" : "Otvori AI asistenta"
        }
        title={otvoreno ? "Zatvori AI asistenta" : "Pitaj AI asistenta"}
      >
        <i
          className={`fa-solid ${otvoreno ? "fa-xmark" : "fa-wand-magic-sparkles"}`}
        ></i>
      </button>
    </>
  );
}