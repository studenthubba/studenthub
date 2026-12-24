"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";

interface Poruka {
  id: string;
  uloga: "user" | "assistant";
  tekst: string;
  vrijeme: string;
}

const BRZI_PRIJEDLOZI = [
  "Napravi kratak oglas za cimera sa budžetom do 300 KM.",
  "Koji su najbolji savjeti za organizaciju učenja tokom ispitnog roka?",
  "Preporuči mi aktuelne oglase ili skripte na platformi.",
];

const BUBBLE_CLOSE_MS = 210;

function trenutnoVrijeme(): string {
  return new Date().toLocaleTimeString("bs-BA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g).filter(Boolean);

  return tokens.map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return <strong key={index}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return <em key={index}>{token.slice(1, -1)}</em>;
    }
    return <React.Fragment key={index}>{token}</React.Fragment>;
  });
}

function renderFormattedMessage(rawText: string): React.ReactNode {
  const lines = rawText.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul
        key={`${keyPrefix}-ul`}
        style={{
          margin: "4px 0 6px 0",
          paddingLeft: "18px",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        {listItems.map((item, idx) => (
          <li key={idx} style={{ lineHeight: 1.4 }}>
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    const bulletMatch = trimmed.match(/^(?:[-•]|\*)\s+(.*)$/);

    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(`line-${idx}`);

    if (!trimmed) {
      blocks.push(<div key={`sp-${idx}`} style={{ height: "6px" }} />);
      return;
    }

    blocks.push(
      <div key={`p-${idx}`} style={{ lineHeight: 1.45 }}>
        {renderInlineFormatting(line)}
      </div>,
    );
  });

  flushList("end");

  return <>{blocks}</>;
}

export default function AiAsistent() {
  const [otvoreno, setOtvoreno] = useState(false);
  const [prikazanPanel, setPrikazanPanel] = useState(false);
  const [zatvaraSe, setZatvaraSe] = useState(false);
  const [bubblePulse, setBubblePulse] = useState(false);
  const [unos, setUnos] = useState("");
  const [kucaOdgovor, setKucaOdgovor] = useState(false);
  const [poslatPrviPrompt, setPoslatPrviPrompt] = useState(false);
  const [panelSize, setPanelSize] = useState({ width: 390, height: 520 });

  const [poruke, setPoruke] = useState<Poruka[]>([
    {
      id: "welcome-1",
      uloga: "assistant",
      tekst:
        "Zdravo! Ja sam tvoj StudentHub AI asistent. Mogu ti pomoći oko pisanja oglasa, preporuka oglasa i studentskih savjeta. Kako ti mogu pomoći danas?",
      vrijeme: trenutnoVrijeme(),
    },
  ]);

  const krajListeRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const pulseTimeoutRef = useRef<number | null>(null);
  const porukeRef = useRef<Poruka[]>(poruke);
  porukeRef.current = poruke;

  const resizeStateRef = useRef<{
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
  } | null>(null);

  const trigerujBubblePulse = useCallback(() => {
    setBubblePulse(false);
    if (pulseTimeoutRef.current !== null) {
      window.clearTimeout(pulseTimeoutRef.current);
    }
    requestAnimationFrame(() => {
      setBubblePulse(true);
      pulseTimeoutRef.current = window.setTimeout(() => {
        setBubblePulse(false);
      }, 480);
    });
  }, []);

  const otvoriPanel = useCallback(() => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setZatvaraSe(false);
    setPrikazanPanel(true);
    setOtvoreno(true);
    trigerujBubblePulse();
  }, [trigerujBubblePulse]);

  const zatvoriPanel = useCallback(() => {
    if (!prikazanPanel) return;
    setOtvoreno(false);
    setZatvaraSe(true);
    trigerujBubblePulse();

    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = window.setTimeout(() => {
      setPrikazanPanel(false);
      setZatvaraSe(false);
      closeTimeoutRef.current = null;
    }, BUBBLE_CLOSE_MS);
  }, [prikazanPanel, trigerujBubblePulse]);

  const togglePanel = useCallback(() => {
    if (otvoreno) {
      zatvoriPanel();
    } else {
      otvoriPanel();
    }
  }, [otvoreno, otvoriPanel, zatvoriPanel]);

  useEffect(() => {
    if (otvoreno && prikazanPanel && !zatvaraSe) {
      krajListeRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [poruke, kucaOdgovor, otvoreno, prikazanPanel, zatvaraSe]);

  const handleResizeMove = useCallback((e: PointerEvent) => {
    const state = resizeStateRef.current;
    if (!state) return;

    const deltaX = state.startX - e.clientX;
    const deltaY = state.startY - e.clientY;

    const maxWidth = Math.max(320, Math.round(window.innerWidth * 0.65));
    const maxHeight = Math.max(360, Math.round(window.innerHeight * 0.78));

    const nextWidth = Math.min(
      maxWidth,
      Math.max(340, state.startWidth + deltaX),
    );
    const nextHeight = Math.min(
      maxHeight,
      Math.max(380, state.startHeight + deltaY),
    );

    setPanelSize({ width: nextWidth, height: nextHeight });
  }, []);

  const stopResize = useCallback(() => {
    resizeStateRef.current = null;
    window.removeEventListener("pointermove", handleResizeMove);
    window.removeEventListener("pointerup", stopResize);
  }, [handleResizeMove]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current);
      }
      if (pulseTimeoutRef.current !== null) {
        window.clearTimeout(pulseTimeoutRef.current);
      }
      window.removeEventListener("pointermove", handleResizeMove);
      window.removeEventListener("pointerup", stopResize);
    };
  }, [handleResizeMove, stopResize]);

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    resizeStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startWidth: panelSize.width,
      startHeight: panelSize.height,
    };
    window.addEventListener("pointermove", handleResizeMove);
    window.addEventListener("pointerup", stopResize);
  };

  const posaljiPitanje = async (tekstPitanja: string) => {
    const cistTekst = tekstPitanja.trim();
    if (!cistTekst || kucaOdgovor) return;

    setPoslatPrviPrompt(true);

    const korisnickaPoruka: Poruka = {
      id: `u-${Date.now()}`,
      uloga: "user",
      tekst: cistTekst,
      vrijeme: trenutnoVrijeme(),
    };

    const istorijaZaSlanje = porukeRef.current
      .filter((m) => m.id !== "welcome-1")
      .slice(-8)
      .map((m) => ({
        role: m.uloga,
        content: m.tekst,
      }));

    setPoruke((prev) => [...prev, korisnickaPoruka]);
    setUnos("");
    setKucaOdgovor(true);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          poruka: cistTekst,
          istorija: istorijaZaSlanje,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.odgovor) {
        const porukaGreske =
          data?.error ||
          "Došlo je do greške pri dobijanju odgovora od AI asistenta. Pokušaj ponovo.";
        setPoruke((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            uloga: "assistant",
            tekst: porukaGreske,
            vrijeme: trenutnoVrijeme(),
          },
        ]);
      } else {
        setPoruke((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            uloga: "assistant",
            tekst: String(data.odgovor),
            vrijeme: trenutnoVrijeme(),
          },
        ]);
      }
    } catch {
      setPoruke((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          uloga: "assistant",
          tekst:
            "Mrežna greška pri povezivanju sa AI asistentom. Provjeri vezu i pokušaj ponovo.",
          vrijeme: trenutnoVrijeme(),
        },
      ]);
    } finally {
      setKucaOdgovor(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    posaljiPitanje(unos);
  };

  return (
    <>
      <style jsx>{`
        @keyframes aiBubblePopIn {
          0% {
            opacity: 0;
            transform: translate3d(16px, 22px, 0) scale(0.28);
            border-radius: 44px;
          }
          65% {
            opacity: 1;
            transform: translate3d(-2px, -3px, 0) scale(1.035);
            border-radius: 24px;
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
            border-radius: 22px;
          }
        }

        @keyframes aiBubblePopOut {
          0% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
            border-radius: 22px;
          }
          100% {
            opacity: 0;
            transform: translate3d(18px, 24px, 0) scale(0.26);
            border-radius: 48px;
          }
        }

        @keyframes aiFabRipple {
          0% {
            opacity: 0.72;
            transform: scale(0.95);
          }
          100% {
            opacity: 0;
            transform: scale(1.75);
          }
        }

        @keyframes aiMsgBubbleIn {
          0% {
            opacity: 0;
            transform: translateY(8px) scale(0.92);
          }
          100% {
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
            transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1),
            box-shadow 0.2s ease,
            filter 0.2s ease;
        }

        .ai-fab-btn::after {
          content: "";
          position: absolute;
          inset: -2px;
          border-radius: 50%;
          border: 2px solid rgba(255, 133, 71, 0.75);
          opacity: 0;
          pointer-events: none;
        }

        .ai-fab-btn.pulse::after {
          animation: aiFabRipple 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .ai-fab-btn:hover {
          transform: translateY(-2px) scale(1.05);
          box-shadow:
            0 16px 34px rgba(0, 0, 0, 0.55),
            0 0 28px rgba(255, 87, 34, 0.65);
        }

        .ai-fab-btn:active {
          transform: scale(0.9);
        }

        .ai-chat-panel {
          position: fixed;
          bottom: 92px;
          right: 24px;
          max-width: calc(100vw - 32px);
          max-height: calc(100vh - 120px);
          border-radius: 22px;
          background: rgba(14, 16, 34, 0.94);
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
          transform-origin: 100% 100%;
          will-change: transform, opacity, border-radius;
          animation: aiBubblePopIn 0.34s cubic-bezier(0.34, 1.48, 0.64, 1) both;
        }

        .ai-chat-panel.closing {
          pointer-events: none;
          animation: aiBubblePopOut 0.21s cubic-bezier(0.4, 0, 0.8, 0.4) both;
        }

        .ai-resize-handle {
          position: absolute;
          top: 0;
          left: 0;
          width: 22px;
          height: 22px;
          cursor: nwse-resize;
          z-index: 10;
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(255, 255, 255, 0.45);
          font-size: 10px;
          border-bottom-right-radius: 10px;
          background: rgba(255, 255, 255, 0.03);
          transition:
            color 0.15s ease,
            background 0.15s ease;
        }

        .ai-resize-handle:hover {
          color: #ff8547;
          background: rgba(255, 87, 34, 0.18);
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
          max-width: 88%;
          gap: 3px;
          animation: aiMsgBubbleIn 0.24s cubic-bezier(0.34, 1.35, 0.64, 1) both;
        }

        .ai-msg-row.user {
          align-self: flex-end;
          align-items: flex-end;
          transform-origin: 100% 100%;
        }

        .ai-msg-row.assistant {
          align-self: flex-start;
          align-items: flex-start;
          transform-origin: 0% 100%;
        }

        .ai-msg-bubble {
          padding: 10px 13px;
          border-radius: 15px;
          font-size: 13px;
          line-height: 1.45;
          word-break: break-word;
        }

        .ai-msg-bubble strong {
          font-weight: 700;
          color: #ffffff;
        }

        .ai-msg-bubble em {
          font-style: italic;
          color: #d8d8ea;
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
          transition:
            opacity 0.15s ease,
            transform 0.15s ease;
        }

        .ai-send-btn:hover:not(:disabled) {
          transform: translateY(-1px);
        }

        .ai-send-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        @media (prefers-reduced-motion: reduce) {
          .ai-chat-panel,
          .ai-chat-panel.closing,
          .ai-fab-btn.pulse::after,
          .ai-msg-row {
            animation: none !important;
          }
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
            width: calc(100vw - 32px) !important;
            height: 440px !important;
            max-height: calc(100vh - 160px);
          }

          .ai-resize-handle {
            display: none;
          }
        }
      `}</style>

      {prikazanPanel && (
        <section
          className={`ai-chat-panel ${zatvaraSe ? "closing" : ""}`}
          style={{
            width: `${panelSize.width}px`,
            height: `${panelSize.height}px`,
          }}
          aria-label="StudentHub AI asistent"
          role="dialog"
        >
          <div
            className="ai-resize-handle"
            onPointerDown={startResize}
            title="Povuci za promjenu veličine"
            aria-label="Promijeni veličinu chat prozora"
          >
            <i className="fa-solid fa-up-right-and-down-left-from-center"></i>
          </div>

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
              onClick={zatvoriPanel}
              aria-label="Zatvori AI asistenta"
              title="Zatvori"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div className="ai-messages">
            {poruke.map((msg) => (
              <div key={msg.id} className={`ai-msg-row ${msg.uloga}`}>
                <div className="ai-msg-bubble">
                  {msg.uloga === "assistant"
                    ? renderFormattedMessage(msg.tekst)
                    : msg.tekst}
                </div>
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

          {!poslatPrviPrompt && (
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
          )}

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
        className={`ai-fab-btn ${bubblePulse ? "pulse" : ""}`}
        onClick={togglePanel}
        aria-label={otvoreno ? "Sakrij AI asistenta" : "Otvori AI asistenta"}
        title={otvoreno ? "Zatvori AI asistenta" : "Pitaj AI asistenta"}
      >
        <i
          className={`fa-solid ${otvoreno ? "fa-xmark" : "fa-wand-magic-sparkles"}`}
        ></i>
      </button>
    </>
  );
}