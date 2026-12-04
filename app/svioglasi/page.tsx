"use client";

import Image from "next/image";
import { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import Header from "../Header";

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

  const getIkona = (tip: string) => {
    if (tip === "stan") return "fa-building";
    if (tip === "posao") return "fa-laptop-code";
    if (tip === "skripta") return "fa-file-code";
    return "fa-tag";
  };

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
              background: "var(--glass-bg)",
              backdropFilter: "var(--glass-blur)",
              border: "1px solid var(--glass-border)",
              borderRadius: "16px",
              padding: "5px",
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
              placeholder="Pretraži sve oglase..."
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
            <button
              style={{
                background: "var(--primary-orange)",
                color: "white",
                border: "none",
                padding: "12px 25px",
                borderRadius: "12px",
                fontWeight: "600",
                cursor: "pointer",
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
              Prikazano {oglasi.length} oglasa
            </span>
          </div>

          {oglasi.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "50px",
                color: "var(--text-gray)",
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
              <h3 style={{ fontSize: "20px", color: "white" }}>
                {aktivniFilter === "premium"
                  ? "Trenutno nema aktivnih premium oglasa."
                  : "Nema oglasa u ovoj kategoriji."}
              </h3>
              <p style={{ marginBottom: trenutnaKategorija ? "20px" : "0" }}>
                Budi prvi koji će nešto objaviti!
              </p>

              {trenutnaKategorija && (
                <Link
                  href={trenutnaKategorija.href}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 20px",
                    borderRadius: "12px",
                    background: "var(--primary-orange)",
                    color: "white",
                    fontSize: "14px",
                    fontWeight: "600",
                    textDecoration: "none",
                  }}
                >
                  <span>{trenutnaKategorija.label}</span>
                  <i className="fa-solid fa-arrow-right"></i>
                </Link>
              )}
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                gap: "25px",
              }}
            >
              {oglasi.map((oglas) => {
                const jePrem = premiumIds.has(oglas.id);
                const prvaSlika = oglas.oglasi_slike?.[0]?.slika_url;

                return (
                  <Link
                    key={oglas.id}
                    href={`/oglas/${oglas.id}`}
                    style={{
                      display: "block",
                      background: "var(--glass-bg)",
                      backdropFilter: "var(--glass-blur)",
                      borderRadius: "24px",
                      padding: "25px",
                      border: jePrem
                        ? "1px solid rgba(255, 215, 0, 0.5)"
                        : "1px solid var(--glass-border)",
                      boxShadow: jePrem
                        ? "0 10px 30px rgba(255, 215, 0, 0.15)"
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
                          top: "-10px",
                          right: "20px",
                          background:
                            "linear-gradient(135deg, #FFD700, #FFA500)",
                          color: "#1a1a1a",
                          padding: "4px 12px",
                          borderRadius: "20px",
                          fontSize: "11px",
                          fontWeight: "800",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          boxShadow: "0 4px 10px rgba(255, 215, 0, 0.4)",
                          zIndex: 10,
                        }}
                      >
                        <i className="fa-solid fa-crown"></i> PREMIUM
                      </div>
                    )}

                    {/* PRIKAZ SLIKE (ako postoji) ILI IKONE */}
                    <div
                      style={{
                        width: "100%",
                        height: "180px",
                        borderRadius: "16px",
                        marginBottom: "20px",
                        overflow: "hidden",
                        position: "relative",
                        background: jePrem
                          ? "rgba(255, 215, 0, 0.05)"
                          : "rgba(255, 87, 34, 0.05)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {prvaSlika ? (
                        <Image
                          src={prvaSlika}
                          alt={oglas.naslov}
                          fill
                          style={{ objectFit: "cover" }}
                          sizes="(max-width: 768px) 100vw, 300px"
                        />
                      ) : (
                        <div
                          style={{
                            width: "60px",
                            height: "60px",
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
                            fontSize: "24px",
                            color: jePrem ? "#FFD700" : "var(--primary-orange)",
                          }}
                        >
                          <i className={`fa-solid ${getIkona(oglas.tip)}`}></i>
                        </div>
                      )}
                    </div>

                    <div>
                      <h3
                        style={{
                          fontSize: "19px",
                          marginBottom: "10px",
                          color: jePrem ? "#FFD700" : "white",
                        }}
                      >
                        {oglas.naslov}
                      </h3>
                      <p
                        style={{
                          fontSize: "13px",
                          color: "var(--text-gray)",
                          marginBottom: "18px",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <i className="fa-solid fa-location-dot"></i>{" "}
                        {oglas.lokacija || "Nepoznato"}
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
