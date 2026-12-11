"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "../../lib/supabase";
import Header from "../Header";
import ListingCard from "../components/ListingCard";
import EmptyState from "../components/EmptyState";

const KATEGORIJA_RUTE: Record<
  string,
  { href: string; label: string; ikona: string }
> = {
  stanovi: {
    href: "/stanovi",
    label: "Prikaži sve stanove",
    ikona: "fa-building",
  },
  poslovi: {
    href: "/poslovi",
    label: "Prikaži sve poslove",
    ikona: "fa-laptop-code",
  },
  skripte: {
    href: "/skripte",
    label: "Prikaži sve skripte",
    ikona: "fa-file-code",
  },
};

function SviOglasiContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [aktivniFilter, setAktivniFilter] = useState("svi");
  const [pretraga, setPretraga] = useState(initialQuery);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglasi, setOglasi] = useState<any[]>([]);
  const [premiumIds, setPremiumIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  const [supabase] = useState(() => createClient());

  useEffect(() => {
    setPretraga(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const fetchOglasi = async () => {
      setLoading(true);

      let query = supabase
        .from("oglas")
        .select(
          `
          *,
          oglasi_slike (slika_url)
        `,
        )
        .eq("status", "aktivan");

      if (aktivniFilter === "stanovi") query = query.eq("tip", "stan");
      if (aktivniFilter === "poslovi") query = query.eq("tip", "posao");
      if (aktivniFilter === "skripte") query = query.eq("tip", "skripta");
      if (aktivniFilter === "cimeri")
        query = query.eq("tip", "nepostojeci_tip");

      const { data: oglasiData } = await query.order("datum_objave", {
        ascending: false,
      });

      const { data: premiumData } = await supabase
        .from("premium_oglasi")
        .select("id")
        .eq("is_premium", true);

      const ids = new Set<number>(premiumData?.map((p) => p.id) || []);
      setPremiumIds(ids);

      if (oglasiData) {
        const filtrirani =
          aktivniFilter === "premium"
            ? oglasiData.filter((oglas) => ids.has(oglas.id))
            : oglasiData;

        const sortirani = [...filtrirani].sort((a, b) => {
          const aPrem = ids.has(a.id) ? 1 : 0;
          const bPrem = ids.has(b.id) ? 1 : 0;
          if (aPrem !== bPrem) return bPrem - aPrem;
          return (
            new Date(b.datum_objave).getTime() -
            new Date(a.datum_objave).getTime()
          );
        });
        setOglasi(sortirani);
      }
      setLoading(false);
    };

    fetchOglasi();
  }, [supabase, aktivniFilter]);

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

  const trenutnaKategorija = KATEGORIJA_RUTE[aktivniFilter] || null;

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje oglasa...
      </div>
    );

  return (
    <>
      <style jsx>{`
        .listings-search-box {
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

        .listings-search-icon {
          color: var(--text-gray);
          font-size: 15px;
          flex-shrink: 0;
        }

        .listings-search-input {
          flex: 1;
          min-width: 0;
          background: transparent;
          border: none;
          padding: 10px 6px;
          color: #ffffff;
          font-size: 15px;
          outline: none;
        }

        .listings-search-input::placeholder {
          color: rgba(176, 176, 192, 0.7);
        }

        .listings-clear-btn {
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

        .listings-clear-btn:hover {
          background: rgba(255, 87, 34, 0.18);
          border-color: rgba(255, 87, 34, 0.45);
          color: #ffffff;
        }

        .listings-search-btn {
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

        .listings-search-btn:hover {
          opacity: 0.92;
        }

        .listings-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 22px;
        }

        @media (max-width: 980px) {
          .listings-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 18px;
          }
        }

        @media (max-width: 640px) {
          .listings-search-box {
            padding: 5px 6px 5px 12px;
            border-radius: 14px;
          }

          .listings-search-input {
            font-size: 14px;
            padding: 8px 4px;
          }

          .listings-search-btn {
            padding: 10px 14px;
            font-size: 13px;
            border-radius: 10px;
          }

          .listings-grid {
            grid-template-columns: 1fr;
            gap: 16px;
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
        }}
      >
        <section style={{ marginTop: "30px", marginBottom: "40px" }}>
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
              Svi oglasi
            </h2>
            <p style={{ color: "var(--text-gray)", fontSize: "16px" }}>
              Pronađi sve što ti treba na jednom mjestu.
            </p>
          </div>

          <div className="listings-search-box">
            <i className="fa-solid fa-magnifying-glass listings-search-icon"></i>
            <input
              type="text"
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              placeholder="Pretraži oglase po nazivu, opisu ili lokaciji..."
              className="listings-search-input"
              aria-label="Pretraži oglase"
            />
            {pretraga.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setPretraga("")}
                className="listings-clear-btn"
                aria-label="Obriši tekst pretrage"
                title="Obriši pretragu"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
            <button type="button" className="listings-search-btn">
              Pretraži
            </button>
          </div>
        </section>

        <section
          style={{
            display: "flex",
            flexDirection: "row",
            gap: "12px",
            overflowX: "auto",
            paddingBottom: "15px",
            marginBottom: "30px",
          }}
        >
          {[
            { id: "svi", label: "Svi oglasi" },
            { id: "premium", label: "Premium" },
            { id: "stanovi", label: "Stanovi" },
            { id: "poslovi", label: "Poslovi" },
            { id: "skripte", label: "Skripte" },
          ].map((filter) => {
            const isSelected = aktivniFilter === filter.id;
            const isPremiumFilter = filter.id === "premium";

            return (
              <div
                key={filter.id}
                onClick={() => setAktivniFilter(filter.id)}
                style={{
                  background: isSelected
                    ? isPremiumFilter
                      ? "linear-gradient(135deg, #FFD700, #FFA500)"
                      : "var(--primary-orange)"
                    : "var(--glass-bg)",
                  border: `1px solid ${
                    isSelected
                      ? isPremiumFilter
                        ? "#FFD700"
                        : "var(--primary-orange)"
                      : isPremiumFilter
                        ? "rgba(255, 215, 0, 0.35)"
                        : "var(--glass-border)"
                  }`,
                  color: isSelected
                    ? isPremiumFilter
                      ? "#1a1a1a"
                      : "white"
                    : isPremiumFilter
                      ? "#FFD700"
                      : "var(--text-gray)",
                  padding: "10px 22px",
                  borderRadius: "50px",
                  fontSize: "14px",
                  fontWeight: isPremiumFilter || isSelected ? "700" : "500",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                  transition: "var(--transition)",
                  boxShadow: isSelected
                    ? isPremiumFilter
                      ? "0 4px 15px rgba(255, 215, 0, 0.35)"
                      : "0 4px 15px rgba(255, 87, 34, 0.4)"
                    : "none",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {isPremiumFilter && <i className="fa-solid fa-crown"></i>}
                {filter.label}
              </div>
            );
          })}
        </section>

        <section>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginBottom: "25px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                flexWrap: "wrap",
              }}
            >
              <h2
                style={{
                  fontSize: "24px",
                  fontWeight: "600",
                  color: "white",
                  margin: 0,
                }}
              >
                {aktivniFilter === "premium"
                  ? "Premium oglasi"
                  : "Najnoviji oglasi"}
              </h2>

              {trenutnaKategorija && (
                <Link
                  href={trenutnaKategorija.href}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "8px 16px",
                    borderRadius: "999px",
                    background: "rgba(255, 87, 34, 0.14)",
                    border: "1px solid rgba(255, 87, 34, 0.4)",
                    color: "#ffb088",
                    fontSize: "13px",
                    fontWeight: "600",
                    textDecoration: "none",
                    transition: "var(--transition)",
                  }}
                >
                  <i className={`fa-solid ${trenutnaKategorija.ikona}`}></i>
                  <span>{trenutnaKategorija.label}</span>
                  <i
                    className="fa-solid fa-arrow-right"
                    style={{ fontSize: "12px" }}
                  ></i>
                </Link>
              )}
            </div>

            <span
              style={{
                color: "var(--primary-orange)",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              Prikazano {filtriraniOglasi.length} od {oglasi.length} oglasa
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
                  Nema oglasa za pretragu &ldquo;{pretraga.trim()}&rdquo;.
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
                icon={
                  aktivniFilter === "premium" ? "fa-crown" : "fa-folder-open"
                }
                accentColor={
                  aktivniFilter === "premium" ? "#FFD700" : "#ff5722"
                }
                title={
                  aktivniFilter === "premium"
                    ? "Trenutno nema aktivnih premium oglasa"
                    : "Nema oglasa u ovoj kategoriji"
                }
                description={
                  aktivniFilter === "premium"
                    ? "Trenutno nijedan oglas nije označen kao premium. Pregledaj ostale oglase ili istakni svoj oglas."
                    : "Budi prvi koji će nešto objaviti u ovoj kategoriji ili pogledaj ostale dostupne oglase."
                }
                actionLabel={
                  trenutnaKategorija ? trenutnaKategorija.label : "Objavi oglas"
                }
                actionHref={
                  trenutnaKategorija ? trenutnaKategorija.href : "/dodaj"
                }
              />
            )
          ) : (
            <div className="listings-grid">
              {filtriraniOglasi.map((oglas) => {
                const jePrem = premiumIds.has(oglas.id);
                return (
                  <ListingCard
                    key={oglas.id}
                    oglas={oglas}
                    jePremium={jePrem}
                  />
                );
              })}
            </div>
          )}
        </section>
      </main>
      <nav className="mobile-bottom-nav">
        <Link href="/" className="nav-item">
          <i className="fa-solid fa-house"></i>
          <span>Početna</span>
        </Link>
        <Link href="/svioglasi" className="nav-item active">
          <i className="fa-solid fa-magnifying-glass"></i>
          <span>Istraži</span>
        </Link>
        <Link href="/dodaj" className="nav-item">
          <i className="fa-solid fa-plus-circle"></i>
          <span>Dodaj</span>
        </Link>
        <Link href="/poruke" className="nav-item">
          <i className="fa-solid fa-comments"></i>
          <span>Poruke</span>
        </Link>
        <Link href="/profil" className="nav-item">
          <i className="fa-regular fa-user"></i>
          <span>Profil</span>
        </Link>
      </nav>
    </>
  );
}

export default function SviOglasiPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{ color: "white", textAlign: "center", marginTop: "100px" }}
        >
          Učitavanje oglasa...
        </div>
      }
    >
      <SviOglasiContent />
    </Suspense>
  );
}
