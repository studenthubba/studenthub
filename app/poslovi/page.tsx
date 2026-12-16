"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import Header from "../Header";
import EmptyState from "../components/EmptyState";

const POZNATE_LOKACIJE_POSLOVI = [
  "Sarajevo",
  "Remote / Online",
  "Centar",
  "Novo Sarajevo",
  "Novi Grad",
  "Stari Grad",
  "Ilidža",
];

function parsirajCijenu(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  return Number.isNaN(num) ? null : num;
}

export default function PosloviPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglasi, setOglasi] = useState<any[]>([]);
  const [slikePoOglasu, setSlikePoOglasu] = useState<Record<string, string[]>>(
    {},
  );
  const [premiumIds, setPremiumIds] = useState<Set<number>>(new Set());
  const [pretraga, setPretraga] = useState("");
  const [odabranaLokacija, setOdabranaLokacija] = useState("");
  const [minCijena, setMinCijena] = useState("");
  const [maxCijena, setMaxCijena] = useState("");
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

      const oglasIds = filtriraniPoslovi.map((o) => o.id).filter(Boolean);
      if (oglasIds.length > 0) {
        const { data: slikeData } = await supabase
          .from("oglasi_slike")
          .select("oglas_id, slika_url, redoslijed")
          .in("oglas_id", oglasIds)
          .order("redoslijed", { ascending: true });

        const mapa: Record<string, string[]> = {};
        if (slikeData) {
          for (const s of slikeData) {
            const key = String(s.oglas_id);
            if (!mapa[key]) mapa[key] = [];
            if (s.slika_url && !mapa[key].includes(s.slika_url)) {
              mapa[key].push(s.slika_url);
            }
          }
        }
        setSlikePoOglasu(mapa);
      }

      setLoading(false);
    };

    fetchOglasi();
  }, [supabase]);

  const dostupneLokacije = useMemo(() => {
    const set = new Set<string>(POZNATE_LOKACIJE_POSLOVI);
    for (const o of oglasi) {
      const lok = String(o.lokacija ?? "").trim();
      if (lok) set.add(lok);
    }
    return Array.from(set);
  }, [oglasi]);

  const filtriraniOglasi = useMemo(() => {
    const upit = pretraga.trim().toLowerCase();
    const donjaCijena = parsirajCijenu(minCijena.trim());
    const gornjaCijena = parsirajCijenu(maxCijena.trim());

    return oglasi.filter((oglas) => {
      const naslov = String(oglas.naslov ?? "").toLowerCase();
      const opis = String(oglas.opis ?? "").toLowerCase();
      const lokacija = String(oglas.lokacija ?? "").toLowerCase();

      const matchesSearch =
        !upit ||
        naslov.includes(upit) ||
        opis.includes(upit) ||
        lokacija.includes(upit);

      const matchesLokacija =
        !odabranaLokacija ||
        lokacija === odabranaLokacija.toLowerCase() ||
        lokacija.includes(odabranaLokacija.toLowerCase()) ||
        opis.includes(odabranaLokacija.toLowerCase());

      const cijenaNum = parsirajCijenu(oglas.cijena);

      const matchesMin =
        donjaCijena === null || (cijenaNum !== null && cijenaNum >= donjaCijena);

      const matchesMax =
        gornjaCijena === null || (cijenaNum !== null && cijenaNum <= gornjaCijena);

      return matchesSearch && matchesLokacija && matchesMin && matchesMax;
    });
  }, [oglasi, pretraga, odabranaLokacija, minCijena, maxCijena]);

  const imaAktivneFiltere =
    pretraga.trim().length > 0 ||
    odabranaLokacija !== "" ||
    minCijena.trim() !== "" ||
    maxCijena.trim() !== "";

  const ocistiSve = () => {
    setPretraga("");
    setOdabranaLokacija("");
    setMinCijena("");
    setMaxCijena("");
  };

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje...
      </div>
    );

  return (
    <>
      <style jsx global>{`
        a,
        a:hover,
        a:focus,
        a:active,
        a:visited {
          text-decoration: none !important;
        }
      `}</style>

      <style jsx>{`
        .poslovi-search-box {
          position: relative;
          display: flex;
          align-items: center;
          gap: 6px;
          background: var(--glass-bg, rgba(20, 20, 36, 0.72));
          backdrop-filter: var(--glass-blur, blur(16px));
          -webkit-backdrop-filter: var(--glass-blur, blur(16px));
          border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.12));
          border-radius: 16px;
          padding: 6px 8px 6px 16px;
          max-width: 700px;
          width: 100%;
          box-shadow: var(--glass-shadow, 0 8px 24px rgba(0, 0, 0, 0.35));
        }

        .poslovi-search-icon {
          color: var(--text-gray, #b0b0c0);
          font-size: 15px;
          flex-shrink: 0;
        }

        .poslovi-search-input {
          flex: 1;
          min-width: 0;
          background: transparent;
          border: none;
          padding: 10px 6px;
          color: #ffffff;
          font-size: 15px;
          outline: none;
        }

        .poslovi-search-input::placeholder {
          color: rgba(176, 176, 192, 0.7);
        }

        .poslovi-clear-btn {
          width: 30px;
          height: 30px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.08);
          color: var(--text-gray, #b0b0c0);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: all 0.15s ease;
        }

        .poslovi-clear-btn:hover {
          background: rgba(255, 87, 34, 0.18);
          border-color: rgba(255, 87, 34, 0.45);
          color: #ffffff;
        }

        .poslovi-search-btn {
          background: var(--primary-orange, #ff5722);
          color: #ffffff;
          border: none;
          padding: 11px 22px;
          border-radius: 12px;
          font-weight: 600;
          font-size: 14px;
          cursor: pointer;
          flex-shrink: 0;
          transition: opacity 0.15s ease;
        }

        .poslovi-search-btn:hover {
          opacity: 0.92;
        }

        .poslovi-layout {
          display: grid;
          grid-template-columns: 245px minmax(0, 1fr);
          gap: 24px;
          align-items: start;
        }

        .poslovi-sidebar {
          background: var(--glass-bg, rgba(20, 20, 36, 0.72));
          backdrop-filter: var(--glass-blur, blur(16px));
          -webkit-backdrop-filter: var(--glass-blur, blur(16px));
          border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.12));
          border-radius: 18px;
          padding: 18px;
          box-shadow: var(--glass-shadow, 0 8px 24px rgba(0, 0, 0, 0.35));
          display: flex;
          flex-direction: column;
          gap: 16px;
          position: sticky;
          top: 92px;
        }

        .poslovi-sidebar-title {
          font-size: 14px;
          font-weight: 700;
          color: #ffffff;
          margin: 0 0 8px 0;
        }

        .poslovi-price-inputs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }

        .poslovi-price-box {
          position: relative;
          display: flex;
          align-items: center;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 10px;
          padding: 0 8px;
        }

        .poslovi-price-input {
          width: 100%;
          min-width: 0;
          background: transparent;
          border: none;
          padding: 9px 4px;
          color: #ffffff;
          font-size: 13px;
          outline: none;
        }

        .poslovi-price-unit {
          font-size: 11px;
          color: var(--text-gray, #b0b0c0);
          font-weight: 600;
        }

        .poslovi-select-pill {
          width: 100%;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 10px;
          padding: 9px 12px;
          color: #ffffff;
          font-size: 12px;
          font-weight: 600;
          outline: none;
          cursor: pointer;
        }

        .poslovi-results-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .poslovi-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 24px;
          padding-top: 6px;
        }

        .posao-card {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 16px;
          min-width: 0;
          width: 100%;
          background: var(--glass-bg, rgba(20, 20, 36, 0.72));
          backdrop-filter: var(--glass-blur, blur(16px));
          -webkit-backdrop-filter: var(--glass-blur, blur(16px));
          border-radius: 22px;
          padding: 22px;
          border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.12));
          box-shadow: var(--glass-shadow, 0 8px 24px rgba(0, 0, 0, 0.35));
          text-decoration: none !important;
          color: inherit;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          position: relative;
        }

        .posao-card:hover {
          transform: translateY(-3px);
          text-decoration: none !important;
        }

        @media (max-width: 1024px) {
          .poslovi-layout {
            grid-template-columns: 1fr;
          }

          .poslovi-sidebar {
            position: static;
          }

          .poslovi-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 640px) {
          .poslovi-search-box {
            padding: 5px 6px 5px 12px;
            border-radius: 14px;
          }

          .poslovi-search-input {
            font-size: 14px;
            padding: 8px 4px;
          }

          .poslovi-search-btn {
            padding: 10px 14px;
            font-size: 13px;
            border-radius: 10px;
          }

          .poslovi-grid {
            grid-template-columns: 1fr;
            gap: 20px;
          }

          .posao-card {
            padding: 18px;
            border-radius: 20px;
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
          maxWidth: "1260px",
          margin: "0 auto",
          paddingBottom: "100px",
          paddingTop: "100px",
        }}
      >
        <section style={{ marginBottom: "32px" }}>
          <div style={{ marginBottom: "22px" }}>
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
            <p style={{ color: "var(--text-gray, #b0b0c0)", fontSize: "16px" }}>
              Aktuelni poslovi i prilike za studente koje objavljuju firme.
            </p>
          </div>

          <div className="poslovi-search-box">
            <i className="fa-solid fa-magnifying-glass poslovi-search-icon"></i>
            <input
              type="text"
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              placeholder="Pretraži poslove po nazivu, opisu ili lokaciji..."
              aria-label="Pretraži poslove"
              className="poslovi-search-input"
            />
            {pretraga.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setPretraga("")}
                aria-label="Obriši tekst pretrage"
                title="Obriši pretragu"
                className="poslovi-clear-btn"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
            <button type="button" className="poslovi-search-btn">
              Pretraži
            </button>
          </div>
        </section>

        <div className="poslovi-layout">
          <aside className="poslovi-sidebar" aria-label="Filteri">
            <div>
              <h3 className="poslovi-sidebar-title">Cijena / Plata</h3>
              <div className="poslovi-price-inputs">
                <div className="poslovi-price-box">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    autoComplete="off"
                    value={minCijena}
                    onChange={(e) => setMinCijena(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="Od"
                    className="poslovi-price-input"
                    aria-label="Minimalna cijena ili plata u KM"
                  />
                  <span className="poslovi-price-unit">KM</span>
                </div>

                <div className="poslovi-price-box">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    autoComplete="off"
                    value={maxCijena}
                    onChange={(e) => setMaxCijena(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="Do"
                    className="poslovi-price-input"
                    aria-label="Maksimalna cijena ili plata u KM"
                  />
                  <span className="poslovi-price-unit">KM</span>
                </div>
              </div>
            </div>

            <div
              style={{
                borderTop: "1px solid rgba(255,255,255,0.08)",
                paddingTop: "14px",
              }}
            >
              <h3 className="poslovi-sidebar-title">Lokacija</h3>
              <select
                value={odabranaLokacija}
                onChange={(e) => setOdabranaLokacija(e.target.value)}
                className="poslovi-select-pill"
                aria-label="Lokacija u bočnom filteru"
              >
                <option
                  value=""
                  style={{ background: "#141428", color: "white" }}
                >
                  Sve lokacije
                </option>
                {dostupneLokacije.map((lok) => (
                  <option
                    key={lok}
                    value={lok}
                    style={{ background: "#141428", color: "white" }}
                  >
                    {lok}
                  </option>
                ))}
              </select>
            </div>

            {imaAktivneFiltere && (
              <div
                style={{
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                  paddingTop: "12px",
                }}
              >
                <button
                  type="button"
                  onClick={ocistiSve}
                  style={{
                    width: "100%",
                    background: "rgba(255, 87, 34, 0.14)",
                    border: "1px solid rgba(255, 87, 34, 0.35)",
                    color: "#FF9E7D",
                    borderRadius: "10px",
                    padding: "8px 12px",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Očisti filtere
                </button>
              </div>
            )}
          </aside>

          <section style={{ minWidth: 0 }}>
            <div className="poslovi-results-header">
              <div
                style={{
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "white",
                }}
              >
                {imaAktivneFiltere ? "Rezultati" : "Dostupni poslovi"}
              </div>
              <span
                style={{
                  color: "var(--primary-orange, #ff5722)",
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                Prikazano {filtriraniOglasi.length} od {oglasi.length} poslova
              </span>
            </div>

            {filtriraniOglasi.length === 0 ? (
              imaAktivneFiltere ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "50px",
                    color: "var(--text-gray, #b0b0c0)",
                    background: "var(--glass-bg, rgba(20, 20, 36, 0.72))",
                    borderRadius: "20px",
                    border:
                      "1px solid var(--glass-border, rgba(255, 255, 255, 0.12))",
                  }}
                >
                  <i
                    className="fa-solid fa-magnifying-glass"
                    style={{
                      fontSize: "40px",
                      marginBottom: "14px",
                      color: "var(--primary-orange, #ff5722)",
                    }}
                  ></i>
                  <h3
                    style={{
                      fontSize: "18px",
                      color: "white",
                      marginBottom: "8px",
                    }}
                  >
                    Nema poslova za odabrane filtere.
                  </h3>
                  <p style={{ marginBottom: "16px", fontSize: "14px" }}>
                    Promijeni lokaciju, raspon cijene ili očisti filtere.
                  </p>
                  <button
                    type="button"
                    onClick={ocistiSve}
                    style={{
                      background: "var(--primary-orange, #ff5722)",
                      color: "white",
                      border: "none",
                      padding: "10px 18px",
                      borderRadius: "10px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Očisti filtere
                  </button>
                </div>
              ) : (
                <EmptyState
                  icon="fa-laptop-code"
                  title="Nema dostupnih poslova."
                  description="Oglase za posao objavljuju firme — uskoro stižu nove prilike."
                />
              )
            ) : (
              <div className="poslovi-grid">
                {filtriraniOglasi.map((oglas) => {
                  const jePrem = premiumIds.has(Number(oglas.id));
                  const galerija = slikePoOglasu[String(oglas.id)] || [];
                  const naslovnaSlika =
                    galerija[0] || oglas.slika_url || oglas.slika || null;
                  const cijenaNum = parsirajCijenu(oglas.cijena);
                  const cijenaTekst =
                    cijenaNum === null
                      ? oglas.cijena
                        ? `${oglas.cijena} KM`
                        : null
                      : cijenaNum === 0
                        ? "Besplatno"
                        : `${cijenaNum} KM`;

                  return (
                    <Link
                      key={oglas.id}
                      href={`/oglas/${oglas.id}`}
                      style={{
                        textDecoration: "none",
                        borderRadius: "22px",
                        padding: "22px",
                        background:
                          "var(--glass-bg, rgba(20, 20, 36, 0.72))",
                        border:
                          "1px solid var(--glass-border, rgba(255, 255, 255, 0.12))",
                      }}
                      className="posao-card"
                    >
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "14px",
                        }}
                      >
                        <div
                          style={{
                            position: "relative",
                            width: "100%",
                            height: "160px",
                            borderRadius: "15px",
                            overflow: "hidden",
                            background: "rgba(255, 87, 34, 0.08)",
                            border: "1px solid rgba(255, 255, 255, 0.07)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {naslovnaSlika ? (
                            <img
                              src={naslovnaSlika}
                              alt={oglas.naslov || "Posao"}
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                display: "block",
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: "58px",
                                height: "58px",
                                background: "rgba(255, 87, 34, 0.15)",
                                border: "1px solid rgba(255, 87, 34, 0.3)",
                                borderRadius: "16px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "23px",
                                color: "var(--primary-orange, #ff5722)",
                              }}
                            >
                              <i className="fa-solid fa-laptop-code"></i>
                            </div>
                          )}

                          {jePrem && (
                            <span
                              style={{
                                position: "absolute",
                                top: "10px",
                                right: "10px",
                                background:
                                  "linear-gradient(135deg, #ffd700, #ffa500)",
                                color: "#1a1a1a",
                                fontSize: "10px",
                                fontWeight: 800,
                                letterSpacing: "0.04em",
                                padding: "4px 10px",
                                borderRadius: "999px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                boxShadow: "0 4px 12px rgba(255, 215, 0, 0.35)",
                              }}
                            >
                              <i className="fa-solid fa-crown"></i>
                              <span>PREMIUM</span>
                            </span>
                          )}

                          {!jePrem && galerija.length > 1 && (
                            <span
                              style={{
                                position: "absolute",
                                top: "8px",
                                right: "8px",
                                background: "rgba(15, 16, 28, 0.82)",
                                color: "white",
                                fontSize: "10px",
                                fontWeight: 600,
                                padding: "3px 7px",
                                borderRadius: "6px",
                                border: "1px solid rgba(255,255,255,0.14)",
                              }}
                            >
                              {galerija.length} slika
                            </span>
                          )}
                        </div>

                        <h3
                          style={{
                            fontSize: "18.5px",
                            fontWeight: 700,
                            margin: 0,
                            color: jePrem ? "#ffd700" : "#ffffff",
                            overflowWrap: "anywhere",
                            lineHeight: 1.35,
                          }}
                        >
                          {oglas.naslov}
                        </h3>

                        <div
                          style={{
                            fontSize: "13px",
                            color: "var(--text-gray, #b0b0c0)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <i
                            className="fa-solid fa-location-dot"
                            style={{ marginRight: "7px" }}
                          ></i>
                          {oglas.lokacija || "Nepoznato"}
                        </div>
                      </div>

                      {cijenaTekst && (
                        <div
                          style={{
                            paddingTop: "4px",
                            paddingBottom: "2px",
                            display: "flex",
                            justifyContent: "flex-start",
                            alignItems: "center",
                          }}
                        >
                          <span
                            style={{
                              background: jePrem
                                ? "rgba(255, 215, 0, 0.15)"
                                : "rgba(255, 87, 34, 0.15)",
                              color: jePrem
                                ? "#ffd700"
                                : "var(--primary-orange, #ff5722)",
                              border: jePrem
                                ? "1px solid rgba(255, 215, 0, 0.4)"
                                : "1px solid rgba(255, 87, 34, 0.3)",
                              padding: "7px 14px",
                              borderRadius: "10px",
                              fontSize: "12px",
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {cijenaTekst}
                          </span>
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}