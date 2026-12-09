"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import Header from "../Header";

export default function PosloviPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglasi, setOglasi] = useState<any[]>([]);
  const [premiumIds, setPremiumIds] = useState<Set<number>>(new Set());
  const [pretraga, setPretraga] = useState("");
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    const fetchOglasi = async () => {
      setLoading(true);

      const { data, error } = await supabase.from("oglas").select("*");

      if (error) {
        console.error(
          "Greška pri učitavanju poslova:",
          JSON.stringify(error, null, 2),
          error.message,
          error.code,
          error.details,
        );
        setOglasi([]);
        setLoading(false);
        return;
      }

      const { data: premiumData, error: premiumError } = await supabase
        .from("premium_oglasi")
        .select("id")
        .eq("is_premium", true);

      if (premiumError) {
        console.error("Greška pri učitavanju premium oglasa:", premiumError);
      }

      const ids = new Set<number>(premiumData?.map((p) => Number(p.id)) || []);
      setPremiumIds(ids);

      const filtriraniPoslovi = (data || []).filter((oglas) => {
        const tip = String(oglas.tip_oglasa ?? oglas.tip ?? "").toLowerCase();
        const status = String(
          oglas.status_oglasa ?? oglas.status ?? "",
        ).toLowerCase();

        return tip === "posao" && (!status || status === "aktivan");
      });

      filtriraniPoslovi.sort((a, b) => {
        const aPrem = ids.has(Number(a.id)) ? 1 : 0;
        const bPrem = ids.has(Number(b.id)) ? 1 : 0;
        if (aPrem !== bPrem) return bPrem - aPrem;

        const datumA = a.datum_objave ? new Date(a.datum_objave).getTime() : 0;
        const datumB = b.datum_objave ? new Date(b.datum_objave).getTime() : 0;
        return datumB - datumA;
      });

      setOglasi(filtriraniPoslovi);
      setLoading(false);
    };

    fetchOglasi();
  }, [supabase]);

  const filtriraniOglasi = useMemo(() => {
    const upit = pretraga.trim().toLowerCase();
    if (!upit) return oglasi;

    return oglasi.filter((oglas) => {
      const naslov = String(oglas.naslov ?? "").toLowerCase();
      const opis = String(oglas.opis ?? "").toLowerCase();
      const lokacija = String(oglas.lokacija ?? "").toLowerCase();

      return (
        naslov.includes(upit) || opis.includes(upit) || lokacija.includes(upit)
      );
    });
  }, [oglasi, pretraga]);

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje...
      </div>
    );

  return (
    <>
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
          paddingBottom: "100px",
          paddingTop: "100px",
        }}
      >
        <section style={{ marginBottom: "40px" }}>
          <div style={{ marginBottom: "25px" }}>
            <h2
              style={{
                fontSize: "32px",
                marginBottom: "10px",
                background: "linear-gradient(to right, #fff, #B0B0C0)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Pronađi svoj posao
            </h2>
            <p style={{ color: "var(--text-gray)", fontSize: "16px" }}>
              Aktuelni poslovi i prilike za tebe.
            </p>
          </div>

          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "var(--glass-bg)",
              backdropFilter: "var(--glass-blur)",
              WebkitBackdropFilter: "var(--glass-blur)",
              border: "1px solid var(--glass-border)",
              borderRadius: "16px",
              padding: "6px 8px 6px 16px",
              maxWidth: "700px",
              boxShadow: "var(--glass-shadow)",
            }}
          >
            <i
              className="fa-solid fa-magnifying-glass"
              style={{ color: "var(--text-gray)", fontSize: "15px" }}
            ></i>
            <input
              type="text"
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              placeholder="Pretraži poslove po nazivu, opisu ili lokaciji..."
              aria-label="Pretraži poslove"
              style={{
                flex: 1,
                minWidth: 0,
                background: "transparent",
                border: "none",
                padding: "10px 6px",
                color: "white",
                fontSize: "15px",
                outline: "none",
              }}
            />
            {pretraga.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setPretraga("")}
                aria-label="Obriši tekst pretrage"
                title="Obriši pretragu"
                style={{
                  width: "30px",
                  height: "30px",
                  borderRadius: "999px",
                  background: "rgba(255, 255, 255, 0.08)",
                  color: "var(--text-gray)",
                  border: "1px solid rgba(255, 255, 255, 0.14)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
            <button
              type="button"
              style={{
                background: "var(--primary-orange)",
                color: "white",
                border: "none",
                padding: "11px 22px",
                borderRadius: "12px",
                fontWeight: "600",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              Pretraži
            </button>
          </div>
        </section>

        <section>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "25px",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <h2 style={{ fontSize: "24px", fontWeight: "600", color: "white" }}>
              Dostupni poslovi
            </h2>
            <span
              style={{
                color: "var(--primary-orange)",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              Prikazano {filtriraniOglasi.length} od {oglasi.length} poslova
            </span>
          </div>

          {filtriraniOglasi.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "50px",
                color: "var(--text-gray)",
                background: "var(--glass-bg)",
                borderRadius: "24px",
                border: "1px solid var(--glass-border)",
              }}
            >
              <i
                className="fa-solid fa-folder-open"
                style={{
                  fontSize: "50px",
                  marginBottom: "20px",
                  color: "var(--primary-orange)",
                }}
              ></i>
              {pretraga.trim() ? (
                <>
                  <h3 style={{ fontSize: "20px", color: "white" }}>
                    Nema poslova koji odgovaraju pretrazi &ldquo;
                    {pretraga.trim()}&rdquo;.
                  </h3>
                  <p style={{ marginBottom: "18px" }}>
                    Pokušaj sa drugim ključnim riječima ili očisti filter
                    pretrage.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPretraga("")}
                    style={{
                      background: "var(--primary-orange)",
                      color: "white",
                      border: "none",
                      padding: "10px 20px",
                      borderRadius: "10px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    Resetuj pretragu
                  </button>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "20px", color: "white" }}>
                    Nema dostupnih poslova.
                  </h3>
                  <p>Budi prvi koji će objaviti posao!</p>
                </>
              )}
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                gap: "24px",
              }}
            >
              {filtriraniOglasi.map((oglas) => {
                const jePrem = premiumIds.has(Number(oglas.id));
                return (
                  <Link
                    key={oglas.id}
                    href={`/oglas/${oglas.id}`}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      background: "var(--glass-bg)",
                      backdropFilter: "var(--glass-blur)",
                      WebkitBackdropFilter: "var(--glass-blur)",
                      borderRadius: "22px",
                      padding: "22px",
                      border: jePrem
                        ? "1px solid rgba(255, 215, 0, 0.52)"
                        : "1px solid var(--glass-border)",
                      boxShadow: jePrem
                        ? "0 10px 30px rgba(255, 215, 0, 0.14)"
                        : "var(--glass-shadow)",
                      textDecoration: "none",
                      color: "inherit",
                      transition: "var(--transition)",
                      position: "relative",
                    }}
                  >
                    {jePrem && (
                      <div
                        style={{
                          position: "absolute",
                          top: "14px",
                          right: "14px",
                          background:
                            "linear-gradient(135deg, #FFD700, #FFA500)",
                          color: "#1a1a1a",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          fontSize: "10.5px",
                          fontWeight: "800",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.35)",
                          zIndex: 10,
                          whiteSpace: "nowrap",
                        }}
                      >
                        <i className="fa-solid fa-crown"></i>
                        <span>PREMIUM</span>
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: "18px",
                      }}
                    >
                      <div
                        style={{
                          width: "58px",
                          height: "58px",
                          background: jePrem
                            ? "rgba(255, 215, 0, 0.15)"
                            : "rgba(255, 87, 34, 0.15)",
                          border: jePrem
                            ? "1px solid rgba(255, 215, 0, 0.4)"
                            : "1px solid rgba(255, 87, 34, 0.3)",
                          borderRadius: "16px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "23px",
                          color: jePrem ? "#FFD700" : "var(--primary-orange)",
                        }}
                      >
                        <i className="fa-solid fa-laptop-code"></i>
                      </div>
                    </div>

                    <div>
                      <h3
                        style={{
                          fontSize: "18.5px",
                          marginBottom: "8px",
                          color: jePrem ? "#FFD700" : "white",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {oglas.naslov}
                      </h3>
                      <p
                        style={{
                          fontSize: "13px",
                          color: "var(--text-gray)",
                          marginBottom: "16px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <i className="fa-solid fa-location-dot"></i>
                        <span>{oglas.lokacija || "Nepoznato"}</span>
                      </p>
                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >
                        {oglas.cijena && (
                          <span
                            style={{
                              background: "rgba(255, 87, 34, 0.15)",
                              padding: "6px 14px",
                              borderRadius: "10px",
                              fontSize: "12px",
                              color: "var(--primary-orange)",
                              border: "1px solid rgba(255, 87, 34, 0.3)",
                              fontWeight: "700",
                            }}
                          >
                            {oglas.cijena} KM
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </>
  );
}