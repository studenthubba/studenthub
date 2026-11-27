"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Header from "../Header";

export default function PorukePage() {
  // Podaci o kontaktima
  const [kontakti] = useState([
    {
      id: 1,
      ime: "Džejla R.",
      inicijali: "DŽ",
      zadnjaPoruka: "Zdravo, da li je stan još slobodan?",
      vrijeme: "10:30",
      boja: "var(--primary-orange)",
      online: true,
      neprocitano: 2,
    },
    {
      id: 2,
      ime: "Amer T.",
      inicijali: "AM",
      zadnjaPoruka: "Super, vidimo se sutra!",
      vrijeme: "09:15",
      boja: "#2575fc",
      online: false,
      neprocitano: 0,
    },
    {
      id: 3,
      ime: "Emina D.",
      inicijali: "EM",
      zadnjaPoruka: "Hvala na informaciji.",
      vrijeme: "Juče",
      boja: "#6a11cb",
      online: false,
      neprocitano: 0,
    },
  ]);

  // Aktivni kontakt
  const [aktivniKontakt, setAktivniKontakt] = useState(kontakti[0]);

  // Poruke za aktivni chat
  const [poruke, setPoruke] = useState([
    {
      id: 1,
      tekst: "Zdravo! Vidjela sam tvoj oglas za cimera.",
      posiljalac: "primljena",
      vrijeme: "10:30",
      status: "procitano",
    },
    {
      id: 2,
      tekst: "Cao Džejla! Da, stan je još uvijek slobodan.",
      posiljalac: "poslana",
      vrijeme: "10:32",
      status: "procitano",
    },
    {
      id: 3,
      tekst: "Super! Da li je uračunata režija u cijenu?",
      posiljalac: "primljena",
      vrijeme: "10:33",
      status: "procitano",
    },
    {
      id: 4,
      tekst: "Režije se dijele na pola, ali internet je uključen u cijenu.",
      posiljalac: "poslana",
      vrijeme: "10:35",
      status: "dostavljeno",
    },
  ]);

  const [novaPoruka, setNovaPoruka] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Skroluj na dno kada se doda nova poruka
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [poruke]);

  const handlePosalji = () => {
    if (novaPoruka.trim() === "") return;

    const now = new Date();
    const vrijeme = `${now.getHours().toString().padStart(2, "0")}:${now
      .getMinutes()
      .toString()
      .padStart(2, "0")}`;

    setPoruke([
      ...poruke,
      {
        id: Date.now(),
        tekst: novaPoruka,
        posiljalac: "poslana",
        vrijeme: vrijeme,
        status: "poslano",
      },
    ]);

    setNovaPoruka("");
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handlePosalji();
  };

  const renderStatus = (status: string) => {
    if (status === "procitano") {
      return <i className="fa-solid fa-check-double" style={{ color: "#4FC3F7", marginLeft: "4px" }}></i>;
    }
    if (status === "dostavljeno") {
      return <i className="fa-solid fa-check-double" style={{ color: "rgba(255,255,255,0.6)", marginLeft: "4px" }}></i>;
    }
    return <i className="fa-solid fa-check" style={{ color: "rgba(255,255,255,0.6)", marginLeft: "4px" }}></i>;
  };

  return (
    <>
      <style jsx>{`
        @media (max-width: 768px) {
          .chat-sidebar {
            display: none !important;
          }
          .mobile-back-btn {
            display: flex !important;
          }
          main.main-content {
            padding-left: 10px !important;
            padding-right: 10px !important;
            padding-top: 80px !important;
            padding-bottom: 100px !important;
          }
        }
      `}</style>

      <div className="background-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      <Header />

      <main
        className="main-content"
        style={{
          padding: "20px",
          maxWidth: "1200px",
          margin: "0 auto",
          paddingBottom: "120px", 
          paddingTop: "100px",
        }}
      >
        <div
          style={{
            display: "flex",
            height: "calc(100dvh - 240px)", 
            minHeight: "500px",
            background: "var(--glass-bg)",
            backdropFilter: "var(--glass-blur)",
            borderRadius: "24px",
            border: "1px solid var(--glass-border)",
            overflow: "hidden",
            maxWidth: "1000px",
            margin: "0 auto",
            boxShadow: "var(--glass-shadow)",
          }}
        >
          {/* SIDEBAR (Lista kontakata) */}
          <div
            className="chat-sidebar"
            style={{
              width: "320px",
              borderRight: "1px solid var(--glass-border)",
              display: "flex",
              flexDirection: "column",
              background: "rgba(0,0,0,0.1)",
            }}
          >
            <div
              style={{
                padding: "20px",
                borderBottom: "1px solid var(--glass-border)",
              }}
            >
              <h3 style={{ fontSize: "18px", color: "white" }}>Poruke</h3>
            </div>
            <div style={{ overflowY: "auto", flex: 1 }}>
              {kontakti.map((kontakt) => (
                <div
                  key={kontakt.id}
                  onClick={() => setAktivniKontakt(kontakt)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "15px",
                    padding: "15px 20px",
                    cursor: "pointer",
                    background:
                      aktivniKontakt.id === kontakt.id
                        ? "rgba(255,87,34,0.12)"
                        : "transparent",
                    borderLeft:
                      aktivniKontakt.id === kontakt.id
                        ? "3px solid var(--primary-orange)"
                        : "3px solid transparent",
                    borderBottom: "1px solid rgba(255,255,255,0.02)",
                    transition: "all 0.2s",
                  }}
                >
                  <div
                    style={{
                      width: "45px",
                      height: "45px",
                      borderRadius: "50%",
                      background: kontakt.boja,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: "bold",
                      color: "white",
                      flexShrink: 0,
                      position: "relative",
                    }}
                  >
                    {kontakt.inicijali}
                    {kontakt.online && (
                      <span
                        style={{
                          position: "absolute",
                          bottom: 0,
                          right: 0,
                          width: "12px",
                          height: "12px",
                          borderRadius: "50%",
                          background: "#4CAF50",
                          border: "2px solid var(--bg-dark)",
                        }}
                      />
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "3px",
                      }}
                    >
                      <h4
                        style={{
                          fontSize: "14px",
                          color: "white",
                          margin: 0,
                        }}
                      >
                        {kontakt.ime}
                      </h4>
                      <span
                        style={{
                          fontSize: "11px",
                          color: "var(--text-gray)",
                        }}
                      >
                        {kontakt.vrijeme}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "var(--text-gray)",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          margin: 0,
                          flex: 1,
                        }}
                      >
                        {kontakt.zadnjaPoruka}
                      </p>
                      {kontakt.neprocitano > 0 && (
                        <span
                          style={{
                            background: "var(--primary-orange)",
                            color: "white",
                            borderRadius: "10px",
                            padding: "2px 6px",
                            fontSize: "10px",
                            fontWeight: "bold",
                            marginLeft: "8px",
                          }}
                        >
                          {kontakt.neprocitano}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CHAT MAIN */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {/* Chat Header */}
            <div
              style={{
                padding: "15px 20px",
                borderBottom: "1px solid var(--glass-border)",
                display: "flex",
                alignItems: "center",
                gap: "15px",
                background: "rgba(0,0,0,0.1)",
              }}
            >
              <Link
                href="/"
                className="mobile-back-btn"
                style={{
                  color: "white",
                  textDecoration: "none",
                  marginRight: "10px",
                  display: "none",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  background: "rgba(255,255,255,0.05)",
                }}
              >
                <i className="fa-solid fa-arrow-left"></i>
              </Link>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  background: aktivniKontakt.boja,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "bold",
                  color: "white",
                  fontSize: "14px",
                }}
              >
                {aktivniKontakt.inicijali}
              </div>
              <div>
                <h3 style={{ fontSize: "16px", color: "white", margin: 0 }}>
                  {aktivniKontakt.ime}
                </h3>
                <p
                  style={{
                    fontSize: "12px",
                    color: aktivniKontakt.online ? "#4CAF50" : "var(--text-gray)",
                    margin: 0,
                  }}
                >
                  {aktivniKontakt.online ? "Online" : "Offline"}
                </p>
              </div>
            </div>

            {/* Chat Messages */}
            <div
              style={{
                flex: 1,
                padding: "20px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "15px",
              }}
            >
              {/* Datum separator */}
              <div style={{ textAlign: "center", fontSize: "11px", color: "var(--text-gray)", margin: "5px 0" }}>
                Danas
              </div>

              {poruke.map((poruka) => (
                <div
                  key={poruka.id}
                  style={{
                    display: "flex",
                    flexDirection:
                      poruka.posiljalac === "poslana" ? "row-reverse" : "row",
                    alignItems: "flex-end",
                    gap: "10px",
                    alignSelf:
                      poruka.posiljalac === "poslana"
                        ? "flex-end"
                        : "flex-start",
                    maxWidth: "80%",
                  }}
                >
                  {poruka.posiljalac === "primljena" && (
                    <div
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "50%",
                        background: aktivniKontakt.boja,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "11px",
                        fontWeight: "bold",
                        color: "white",
                        flexShrink: 0,
                      }}
                    >
                      {aktivniKontakt.inicijali}
                    </div>
                  )}

                  <div
                    style={{
                      padding: "12px 18px",
                      borderRadius: "18px",
                      fontSize: "14px",
                      lineHeight: "1.4",
                      background:
                        poruka.posiljalac === "poslana"
                          ? "var(--primary-orange)"
                          : "rgba(255,255,255,0.08)",
                      color: "white",
                      borderBottomRightRadius:
                        poruka.posiljalac === "poslana" ? "4px" : "18px",
                      borderBottomLeftRadius:
                        poruka.posiljalac === "primljena" ? "4px" : "18px",
                      boxShadow:
                        poruka.posiljalac === "poslana"
                          ? "0 4px 15px rgba(255, 87, 34, 0.3)"
                          : "none",
                    }}
                  >
                    {poruka.tekst}
                    <span
                      style={{
                        fontSize: "10px",
                        opacity: 0.8,
                        marginTop: "5px",
                        display: "flex",
                        justifyContent: "flex-end",
                        alignItems: "center",
                        gap: "2px",
                      }}
                    >
                      {poruka.vrijeme}
                      {poruka.posiljalac === "poslana" && renderStatus(poruka.status)}
                    </span>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <div
              style={{
                padding: "15px 20px",
                borderTop: "1px solid var(--glass-border)",
                display: "flex",
                gap: "10px",
                alignItems: "center",
                background: "rgba(0,0,0,0.1)",
              }}
            >
              <input
                type="text"
                value={novaPoruka}
                onChange={(e) => setNovaPoruka(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="Napiši poruku..."
                style={{
                  flex: 1,
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "20px",
                  padding: "12px 20px",
                  color: "white",
                  outline: "none",
                  fontSize: "14px",
                }}
              />
              <button
                onClick={handlePosalji}
                style={{
                  width: "45px",
                  height: "45px",
                  borderRadius: "50%",
                  background: "var(--primary-orange)",
                  color: "white",
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                }}
              >
                <i className="fa-solid fa-paper-plane"></i>
              </button>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}