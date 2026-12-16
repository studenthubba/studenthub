"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import Header from "../Header";
import EmptyState from "../components/EmptyState";

const POZNATI_FAKULTETI = [
  "Elektrotehnički fakultet (ETF)",
  "Prirodno-matematički fakultet (PMF)",
  "Ekonomski fakultet (EFSA)",
  "Pravni fakultet",
  "Medicinski fakultet",
  "Filozofski fakultet",
  "Arhitektonski fakultet",
  "Građevinski fakultet",
  "Mašinski fakultet",
  "International Burch University (IBU)",
  "International University of Sarajevo (IUS)",
  "SSST",
];

function jeAktivanPremium(oglas: Record<string, unknown>): boolean {
  const rawPremium = oglas?.is_premium;
  const jePremium =
    rawPremium === true ||
    rawPremium === 1 ||
    String(rawPremium ?? "").toLowerCase() === "true";

  if (!jePremium) return false;
  if (!oglas?.premium_do) return true;

  const doDatum = new Date(String(oglas.premium_do)).getTime();
  return Number.isNaN(doDatum) ? true : doDatum > Date.now();
}

function izvadiMetaIzOpisa(opisRaw: unknown): {
  fakultet: string | null;
  tagovi: string[];
} {
  const opis = String(opisRaw ?? "");
  if (!opis) return { fakultet: null, tagovi: [] };

  let fakultet: string | null = null;
  let tagovi: string[] = [];

  for (const linija of opis.split("\n")) {
    const trimmed = linija.trim();
    if (trimmed.startsWith("Fakultet:")) {
      const f = trimmed.replace("Fakultet:", "").trim();
      if (f) fakultet = f;
    } else if (trimmed.startsWith("Tagovi:")) {
      const raw = trimmed.replace("Tagovi:", "").trim();
      if (raw) {
        tagovi = raw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
      }
    }
  }

  if (!fakultet) {
    const lower = opis.toLowerCase();
    for (const f of POZNATI_FAKULTETI) {
      const kratki = f.split(" (")[0].toLowerCase();
      const akronim = f.match(/\(([^)]+)\)/)?.[1]?.toLowerCase();
      if (
        lower.includes(kratki) ||
        (akronim && new RegExp(`\\b${akronim}\\b`, "i").test(opis))
      ) {
        fakultet = f;
        break;
      }
    }
  }

  return { fakultet, tagovi };
}

function parsirajCijenu(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  return Number.isNaN(num) ? null : num;
}

export default function SkriptePage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglasi, setOglasi] = useState<any[]>([]);
  const [slikePoOglasu, setSlikePoOglasu] = useState<Record<string, string[]>>(
    {},
  );
  const [pretraga, setPretraga] = useState("");
  const [odabraniFakultet, setOdabraniFakultet] = useState("");
  const [minCijena, setMinCijena] = useState("");
  const [maxCijena, setMaxCijena] = useState("");
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    const fetchOglasi = async () => {
      const { data } = await supabase
        .from("oglas")
        .select("*")
        .eq("status", "aktivan")
        .eq("tip", "skripta")
        .order("datum_objave", { ascending: false });

      if (data) {
        setOglasi(data);

        const ids = data.map((o) => o.id).filter(Boolean);
        if (ids.length > 0) {
          const { data: slikeData } = await supabase
            .from("oglasi_slike")
            .select("oglas_id, slika_url, redoslijed")
            .in("oglas_id", ids)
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
      }
      setLoading(false);
    };
    fetchOglasi();
  }, [supabase]);

  const dostupniFakulteti = useMemo(() => {
    const set = new Set<string>(POZNATI_FAKULTETI);
    for (const o of oglasi) {
      const meta = izvadiMetaIzOpisa(o.opis);
      if (meta.fakultet) set.add(meta.fakultet);
    }
    return Array.from(set);
  }, [oglasi]);

  const filtriraniOglasi = useMemo(() => {
    const upit = pretraga.trim().toLowerCase();
    const donjaCijena = parsirajCijenu(minCijena.trim());
    const gornjaCijena = parsirajCijenu(maxCijena.trim());

    const filtrirani = oglasi.filter((oglas) => {
      const naslov = String(oglas.naslov ?? "").toLowerCase();
      const opis = String(oglas.opis ?? "").toLowerCase();
      const lokacija = String(oglas.lokacija ?? "").toLowerCase();
      const meta = izvadiMetaIzOpisa(oglas.opis);

      const matchesSearch =
        !upit ||
        naslov.includes(upit) ||
        opis.includes(upit) ||
        lokacija.includes(upit) ||
        (meta.fakultet && meta.fakultet.toLowerCase().includes(upit)) ||
        meta.tagovi.some((t) => t.toLowerCase().includes(upit));

      const matchesFakultet =
        !odabraniFakultet ||
        (meta.fakultet &&
          meta.fakultet.toLowerCase() === odabraniFakultet.toLowerCase()) ||
        opis.includes(odabraniFakultet.split(" (")[0].toLowerCase());

      const cijenaNum = parsirajCijenu(oglas.cijena);

      const matchesMin =
        donjaCijena === null || (cijenaNum !== null && cijenaNum >= donjaCijena);

      const matchesMax =
        gornjaCijena === null || (cijenaNum !== null && cijenaNum <= gornjaCijena);

      return matchesSearch && matchesFakultet && matchesMin && matchesMax;
    });

    return [...filtrirani].sort((a, b) => {
      const aPrem = jeAktivanPremium(a) ? 1 : 0;
      const bPrem = jeAktivanPremium(b) ? 1 : 0;
      if (aPrem !== bPrem) return bPrem - aPrem;
      const aDate = new Date(String(a.datum_objave ?? 0)).getTime();
      const bDate = new Date(String(b.datum_objave ?? 0)).getTime();
      return bDate - aDate;
    });
  }, [oglasi, pretraga, odabraniFakultet, minCijena, maxCijena]);

  const imaAktivneFiltere =
    pretraga.trim().length > 0 ||
    odabraniFakultet !== "" ||
    minCijena.trim() !== "" ||
    maxCijena.trim() !== "";

  const ocistiSve = () => {
    setPretraga("");
    setOdabraniFakultet("");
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
        .skripte-search-box {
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

        .skripte-search-icon {
          color: var(--text-gray, #b0b0c0);
          font-size: 15px;
          flex-shrink: 0;
        }

        .skripte-search-input {
          flex: 1;
          min-width: 0;
          background: transparent;
          border: none;
          padding: 10px 6px;
          color: #ffffff;
          font-size: 15px;
          outline: none;
        }

        .skripte-search-input::placeholder {
          color: rgba(176, 176, 192, 0.7);
        }

        .skripte-clear-btn {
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

        .skripte-clear-btn:hover {
          background: rgba(255, 87, 34, 0.18);
          border-color: rgba(255, 87, 34, 0.45);
          color: #ffffff;
        }

        .skripte-search-btn {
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

        .skripte-search-btn:hover {
          opacity: 0.92;
        }

        .skripte-layout {
          display: grid;
          grid-template-columns: 245px minmax(0, 1fr);
          gap: 24px;
          align-items: start;
        }

        .skripte-sidebar {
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

        .skripte-sidebar-title {
          font-size: 14px;
          font-weight: 700;
          color: #ffffff;
          margin: 0 0 8px 0;
        }

        .skripte-price-inputs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }

        .skripte-price-box {
          position: relative;
          display: flex;
          align-items: center;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 10px;
          padding: 0 8px;
        }

        .skripte-price-input {
          width: 100%;
          min-width: 0;
          background: transparent;
          border: none;
          padding: 9px 4px;
          color: #ffffff;
          font-size: 13px;
          outline: none;
        }

        .skripte-price-unit {
          font-size: 11px;
          color: var(--text-gray, #b0b0c0);
          font-weight: 600;
        }

        .skripte-select-pill {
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

        .skripte-results-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .skripte-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 24px;
          padding-top: 6px;
        }

        .skripta-card {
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
          text-decoration: none !important;
          color: inherit;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          box-shadow: var(--glass-shadow, 0 8px 24px rgba(0, 0, 0, 0.35));
          position: relative;
        }

        .skripta-card:hover {
          transform: translateY(-3px);
          text-decoration: none !important;
        }

        @media (max-width: 1024px) {
          .skripte-layout {
            grid-template-columns: 1fr;
          }

          .skripte-sidebar {
            position: static;
          }

          .skripte-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 640px) {
          .skripte-search-box {
            padding: 5px 6px 5px 12px;
            border-radius: 14px;
          }

          .skripte-search-input {
            font-size: 14px;
            padding: 8px 4px;
          }

          .skripte-search-btn {
            padding: 10px 14px;
            font-size: 13px;
            border-radius: 10px;
          }

          .skripte-grid {
            grid-template-columns: 1fr;
            gap: 20px;
          }

          .skripta-card {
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
                textDecoration: "none",
              }}
            >
              Pronađi skripte i materijale
            </h2>
            <p style={{ color: "var(--text-gray, #b0b0c0)", fontSize: "16px" }}>
              Sve što ti treba za polaganje ispita na jednom mjestu.
            </p>
          </div>

          <div className="skripte-search-box">
            <i className="fa-solid fa-magnifying-glass skripte-search-icon"></i>
            <input
              type="text"
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              placeholder="Pretraži po nazivu, opisu ili lokaciji..."
              className="skripte-search-input"
              aria-label="Pretraži skripte"
            />
            {pretraga.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setPretraga("")}
                className="skripte-clear-btn"
                aria-label="Obriši tekst pretrage"
                title="Obriši pretragu"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
            <button type="button" className="skripte-search-btn">
              Pretraži
            </button>
          </div>
        </section>

        <div className="skripte-layout">
          <aside className="skripte-sidebar" aria-label="Filteri">
            <div>
              <h3 className="skripte-sidebar-title">Cijena</h3>
              <div className="skripte-price-inputs">
                <div className="skripte-price-box">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    autoComplete="off"
                    value={minCijena}
                    onChange={(e) => setMinCijena(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="Od"
                    className="skripte-price-input"
                    aria-label="Minimalna cijena u KM"
                  />
                  <span className="skripte-price-unit">KM</span>
                </div>

                <div className="skripte-price-box">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    autoComplete="off"
                    value={maxCijena}
                    onChange={(e) => setMaxCijena(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="Do"
                    className="skripte-price-input"
                    aria-label="Maksimalna cijena u KM"
                  />
                  <span className="skripte-price-unit">KM</span>
                </div>
              </div>
            </div>

            <div
              style={{
                borderTop: "1px solid rgba(255,255,255,0.08)",
                paddingTop: "14px",
              }}
            >
              <h3 className="skripte-sidebar-title">Fakultet</h3>
              <select
                value={odabraniFakultet}
                onChange={(e) => setOdabraniFakultet(e.target.value)}
                className="skripte-select-pill"
                aria-label="Fakultet u bočnom filteru"
              >
                <option
                  value=""
                  style={{ background: "#141428", color: "white" }}
                >
                  Svi fakulteti
                </option>
                {dostupniFakulteti.map((fak) => (
                  <option
                    key={fak}
                    value={fak}
                    style={{ background: "#141428", color: "white" }}
                  >
                    {fak}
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
            <div className="skripte-results-header">
              <div
                style={{
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "white",
                }}
              >
                {imaAktivneFiltere ? "Rezultati" : "Sve skripte"}
              </div>
              <span
                style={{
                  color: "var(--primary-orange, #ff5722)",
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                Prikazano {filtriraniOglasi.length} od {oglasi.length} skripti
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
                    Nema skripti za odabrane filtere.
                  </h3>
                  <p style={{ marginBottom: "16px", fontSize: "14px" }}>
                    Promijeni fakultet, raspon cijene ili očisti filtere.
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
                  icon="fa-folder-open"
                  title="Nema dostupnih skripti."
                  description="Budi prvi koji će objaviti skriptu!"
                  actionLabel="Objavi skriptu"
                  actionHref="/dodaj"
                />
              )
            ) : (
              <div className="skripte-grid">
                {filtriraniOglasi.map((oglas) => {
                  const isPrem = jeAktivanPremium(oglas);
                  const galerija = slikePoOglasu[String(oglas.id)] || [];
                  const naslovnaSlika =
                    galerija[0] || oglas.slika_url || oglas.slika || null;
                  const { fakultet, tagovi } = izvadiMetaIzOpisa(oglas.opis);
                  const cijenaNum = parsirajCijenu(oglas.cijena);
                  const cijenaTekst =
                    cijenaNum === null
                      ? null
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
                      className="skripta-card"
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
                              alt={oglas.naslov || "Skripta"}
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
                                width: "54px",
                                height: "54px",
                                background: "rgba(255, 87, 34, 0.15)",
                                border: "1px solid rgba(255, 87, 34, 0.3)",
                                borderRadius: "14px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "22px",
                                color: "var(--primary-orange, #ff5722)",
                              }}
                            >
                              <i className="fa-solid fa-file-code"></i>
                            </div>
                          )}

                          {isPrem && (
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

                          {!isPrem && galerija.length > 1 && (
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
                            fontSize: "17px",
                            fontWeight: 700,
                            margin: 0,
                            color: isPrem ? "#ffd700" : "#ffffff",
                            overflowWrap: "anywhere",
                            lineHeight: 1.35,
                          }}
                        >
                          {oglas.naslov}
                        </h3>

                        {(fakultet || tagovi.length > 0) && (
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "6px",
                            }}
                          >
                            {fakultet && (
                              <span
                                style={{
                                  background: "rgba(255, 255, 255, 0.06)",
                                  border:
                                    "1px solid rgba(255, 255, 255, 0.12)",
                                  color: "#D6D6E8",
                                  padding: "4px 10px",
                                  borderRadius: "8px",
                                  fontSize: "11px",
                                  fontWeight: 600,
                                }}
                              >
                                {fakultet.split(" (")[0]}
                              </span>
                            )}
                            {tagovi.slice(0, 2).map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setPretraga(tag);
                                }}
                                style={{
                                  background: "rgba(255, 87, 34, 0.14)",
                                  border:
                                    "1px solid rgba(255, 87, 34, 0.32)",
                                  color: "#FF9E7D",
                                  padding: "4px 10px",
                                  borderRadius: "8px",
                                  fontSize: "11px",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        )}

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
                          {oglas.lokacija || "Sarajevo"}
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
                              background: isPrem
                                ? "rgba(255, 215, 0, 0.15)"
                                : "rgba(255, 87, 34, 0.15)",
                              color: isPrem
                                ? "#ffd700"
                                : "var(--primary-orange, #ff5722)",
                              border: isPrem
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