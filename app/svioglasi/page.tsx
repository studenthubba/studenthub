"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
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

export default function SviOglasiPage() {
  const [aktivniFilter, setAktivniFilter] = useState("svi");
  const [pretraga, setPretraga] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglasi, setOglasi] = useState<any[]>([]);
  const [premiumIds, setPremiumIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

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
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "var(--glass-bg)",
              backdropFilter: "var(--glass-blur)",
              border: "1px solid var(--glass-border)",
              borderRadius: "16px",
              padding: "5px 8px 5px 5px",
              maxWidth: "700px",
              boxShadow: "var(--glass-shadow)",
            }}
          >
            <i
              className="fa-solid fa-magnifying-glass"
              style={{
                position: "absolute",
                left: "20px",
                color: "var(--text-gray)",
              }}
            ></i>
            <input
              type="text"
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              placeholder="Pretraži oglase po nazivu, opisu ili lokaciji..."
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                padding: "15px 15px 15px 50px",
                color: "white",
                fontSize: "15px",
                outline: "none",
              }}
            />
            {pretraga.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setPretraga("")}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  color: "var(--text-gray)",
                  border: "1px solid rgba(255, 255, 255, 0.14)",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  fontWeight: "600",
                  fontSize: "13px",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                Očisti
              </button>
            )}
            <button
              type="button"
              style={{
                background: "var(--primary-orange)",
                color: "white",
                border: "none",
                padding: "12px 25px",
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
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                gap: "25px",
              }}
            >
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
