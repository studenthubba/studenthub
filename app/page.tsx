"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../lib/supabase";

export default function Home() {
  const router = useRouter();
  const [pretraga, setPretraga] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [najnovijiOglasi, setNajnovijiOglasi] = useState<any[]>([]);
  const [premiumIds, setPremiumIds] = useState<Set<number>>(new Set());
  const [supabase] = useState(() => createClient());

  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setUser(session?.user || null);
    };

    const fetchOglasi = async () => {
      const [{ data: oglasiData }, { data: premiumData }] = await Promise.all([
        supabase
          .from("oglas")
          .select("*")
          .eq("status", "aktivan")
          .order("datum_objave", { ascending: false })
          .limit(12),
        supabase.from("premium_oglasi").select("id").eq("is_premium", true),
      ]);

      const ids = new Set<number>(premiumData?.map((p) => p.id) || []);
      setPremiumIds(ids);

      if (oglasiData) {
        const sortirani = [...oglasiData].sort((a, b) => {
          const aPrem = ids.has(a.id) ? 1 : 0;
          const bPrem = ids.has(b.id) ? 1 : 0;
          if (aPrem !== bPrem) return bPrem - aPrem;
          return (
            new Date(b.datum_objave).getTime() -
            new Date(a.datum_objave).getTime()
          );
        });

        setNajnovijiOglasi(sortirani.slice(0, 3));
      }
    };

    checkUser();
    fetchOglasi();
  }, [supabase]);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cistUpit = pretraga.trim();
    if (!cistUpit) {
      router.push("/svioglasi");
      return;
    }
    router.push(`/svioglasi?q=${encodeURIComponent(cistUpit)}`);
  };

  return (
    <>
      <style jsx>{`
        @media (max-width: 640px) {
          .main-content {
            padding-bottom: 96px;
          }

          .search-container input {
            min-width: 0;
            font-size: 14px;
          }

          .search-container .search-btn {
            flex-shrink: 0;
          }
        }
      `}</style>

      <div className="background-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      <main className="main-content">
        <section className="hero-section">
          <div className="hero-text">
            <h2>Pronađi sve na jednom mjestu</h2>
            <p>
              Stanovi, poslovi, skripte i cimeri za studente
              {user?.user_metadata?.ime ? `, ${user.user_metadata.ime}` : ""}.
            </p>
          </div>
          <form className="search-container" onSubmit={handleSearch}>
            <i className="fa-solid fa-magnifying-glass"></i>
            <input
              type="text"
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              placeholder="Šta tražiš danas? (npr. Stan na Koševu...)"
            />
            <button type="submit" className="search-btn">
              Pretraži
            </button>
          </form>
        </section>

        <section className="categories-section">
          <Link href="/stanovi" className="cat-card">
            <div className="cat-icon">
              <i className="fa-solid fa-house"></i>
            </div>
            <span>Stanovi</span>
          </Link>
          <Link href="/poslovi" className="cat-card">
            <div className="cat-icon">
              <i className="fa-solid fa-briefcase"></i>
            </div>
            <span>Poslovi</span>
          </Link>
          <Link href="/skripte" className="cat-card">
            <div className="cat-icon">
              <i className="fa-solid fa-book"></i>
            </div>
            <span>Skripte</span>
          </Link>
          <Link href="/cimeri" className="cat-card">
            <div className="cat-icon">
              <i className="fa-solid fa-user-group"></i>
            </div>
            <span>Cimeri</span>
          </Link>
        </section>

        <section className="listings-section">
          <div className="section-header">
            <h2>Istaknuti oglasi</h2>
            <Link href="/svioglasi" className="see-all">
              Vidi sve <i className="fa-solid fa-arrow-right"></i>
            </Link>
          </div>

          <div className="listings-grid">
            {najnovijiOglasi.map((oglas) => {
              const jePrem = premiumIds.has(oglas.id);
              return (
                <Link
                  key={oglas.id}
                  href={`/oglas/${oglas.id}`}
                  className="listing-card"
                  style={{
                    position: "relative",
                    border: jePrem
                      ? "1px solid rgba(255, 215, 0, 0.5)"
                      : undefined,
                    boxShadow: jePrem
                      ? "0 10px 30px rgba(255, 215, 0, 0.15)"
                      : undefined,
                  }}
                >
                  {jePrem && (
                    <div
                      style={{
                        position: "absolute",
                        top: "-10px",
                        right: "20px",
                        background: "linear-gradient(135deg, #FFD700, #FFA500)",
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

                  <div className="card-header">
                    <div
                      className="card-img"
                      style={
                        jePrem
                          ? {
                              background: "rgba(255, 215, 0, 0.15)",
                              border: "1px solid rgba(255, 215, 0, 0.4)",
                              color: "#FFD700",
                            }
                          : undefined
                      }
                    >
                      <i
                        className={`fa-solid ${
                          oglas.tip === "stan"
                            ? "fa-building"
                            : oglas.tip === "posao"
                              ? "fa-laptop-code"
                              : "fa-file-code"
                        }`}
                      ></i>
                    </div>
                    <div className="card-action">
                      <i className="fa-regular fa-heart"></i>
                    </div>
                  </div>
                  <div className="card-body">
                    <h3 style={jePrem ? { color: "#FFD700" } : undefined}>
                      {oglas.naslov}
                    </h3>
                    <p className="location">
                      <i className="fa-solid fa-location-dot"></i>{" "}
                      {oglas.lokacija || "Nepoznato"}
                    </p>
                    <div className="tags">
                      {oglas.cijena && (
                        <span className="tag price-tag">{oglas.cijena} KM</span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}

            {najnovijiOglasi.length === 0 && (
              <p style={{ color: "var(--text-gray)" }}>
                Trenutno nema aktivnih oglasa.
              </p>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
