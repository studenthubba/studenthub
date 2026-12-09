"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import Header from "../Header";
import EmptyState from "../components/EmptyState";

export default function SkriptePage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglasi, setOglasi] = useState<any[]>([]);
  const [pretraga, setPretraga] = useState("");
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

      if (data) setOglasi(data);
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
      <style jsx>{`
        .skripte-search-box {
          position: relative;
          display: flex;
          align-items: center;
          gap: 6px;
          background: var(--glass-bg);
          backdrop-filter: var(--glass-blur);
          -webkit-backdrop-filter: var(--glass-blur);
          border: 1px solid var(--glass-border);
          border-radius: 16px;
          padding: 6px 8px 6px 16px;
          max-width: 700px;
          width: 100%;
          box-shadow: var(--glass-shadow);
        }

        .skripte-search-icon {
          color: var(--text-gray);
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
          color: var(--text-gray);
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
          background: var(--primary-orange);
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

        .skripte-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 22px;
        }

        .skripta-card {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-width: 0;
          width: 100%;
          background: var(--glass-bg);
          backdrop-filter: var(--glass-blur);
          -webkit-backdrop-filter: var(--glass-blur);
          border-radius: 22px;
          padding: 20px;
          border: 1px solid var(--glass-border);
          text-decoration: none;
          color: inherit;
          transition: var(--transition);
          box-shadow: var(--glass-shadow);
        }

        .skripta-card:hover {
          transform: translateY(-3px);
        }

        @media (max-width: 980px) {
          .skripte-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 18px;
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
            gap: 16px;
          }

          .skripta-card {
            padding: 16px;
            border-radius: 18px;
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
              Pronađi skripte i materijale
            </h2>
            <p style={{ color: "var(--text-gray)", fontSize: "16px" }}>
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
              Dostupne skripte
            </h2>
            <span
              style={{
                color: "var(--primary-orange)",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              Prikazano {filtriraniOglasi.length} od {oglasi.length} skripti
            </span>
          </div>

          {filtriraniOglasi.length === 0 ? (
            pretraga.trim() ? (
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
                  className="fa-solid fa-magnifying-glass"
                  style={{
                    fontSize: "44px",
                    marginBottom: "18px",
                    color: "var(--primary-orange)",
                  }}
                ></i>
                <h3
                  style={{
                    fontSize: "20px",
                    color: "white",
                    marginBottom: "8px",
                  }}
                >
                  Nema skripti za pretragu &ldquo;{pretraga.trim()}&rdquo;.
                </h3>
                <p style={{ marginBottom: "18px" }}>
                  Pokušaj sa drugim pojmom ili očisti pretragu.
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
              {filtriraniOglasi.map((oglas) => (
                <Link
                  key={oglas.id}
                  href={`/oglas/${oglas.id}`}
                  className="skripta-card"
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      style={{
                        width: "56px",
                        height: "56px",
                        background: "rgba(255, 87, 34, 0.15)",
                        border: "1px solid rgba(255, 87, 34, 0.3)",
                        borderRadius: "16px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "22px",
                        color: "var(--primary-orange)",
                      }}
                    >
                      <i className="fa-solid fa-file-code"></i>
                    </div>
                  </div>
                  <div>
                    <h3
                      style={{
                        fontSize: "18px",
                        marginBottom: "8px",
                        color: "white",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {oglas.naslov}
                    </h3>
                    <p
                      style={{
                        fontSize: "13px",
                        color: "var(--text-gray)",
                        marginBottom: "14px",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <i className="fa-solid fa-location-dot"></i>
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {oglas.lokacija || "Nepoznato"}
                      </span>
                    </p>
                    <div
                      style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
                    >
                      {oglas.cijena && (
                        <span
                          style={{
                            background: "rgba(255, 87, 34, 0.15)",
                            padding: "6px 13px",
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
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}