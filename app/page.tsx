"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../lib/supabase";
import { openAuthModal } from "./Header";

export default function Home() {
  const router = useRouter();
  const [pretraga, setPretraga] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);
  const [korisnikId, setKorisnikId] = useState<number | string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [najnovijiOglasi, setNajnovijiOglasi] = useState<any[]>([]);
  const [premiumIds, setPremiumIds] = useState<Set<number>>(new Set());
  const [sacuvaniIds, setSacuvaniIds] = useState<Set<number>>(new Set());
  const [supabase] = useState(() => createClient());

  useEffect(() => {
    const checkUserAndSaved = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (!currentUser) {
        setKorisnikId(null);
        setSacuvaniIds(new Set());
        return;
      }

      const { data: profil } = await supabase
        .from("korisnici")
        .select("id")
        .eq("auth_user_id", currentUser.id)
        .maybeSingle();

      if (!profil?.id) {
        setKorisnikId(null);
        setSacuvaniIds(new Set());
        return;
      }

      setKorisnikId(profil.id);

      const { data: sacuvaniData } = await supabase
        .from("sacuvani_oglasi")
        .select("oglas_id")
        .eq("korisnik_id", profil.id);

      if (sacuvaniData) {
        setSacuvaniIds(
          new Set<number>(
            sacuvaniData
              .map((row) => Number(row.oglas_id))
              .filter((val) => !Number.isNaN(val)),
          ),
        );
      }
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

    checkUserAndSaved();
    fetchOglasi();
  }, [supabase]);

  const handleToggleSacuvaj = async (
    e: React.MouseEvent<HTMLButtonElement>,
    oglasId: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    let aktivniKorisnikId = korisnikId;
    if (!aktivniKorisnikId) {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        openAuthModal({
          tab: "login",
          message: "Prijavi se ili napravi nalog da sačuvaš oglas.",
        });
        return;
      }

      setUser(authUser);

      const { data: profil } = await supabase
        .from("korisnici")
        .select("id")
        .eq("auth_user_id", authUser.id)
        .maybeSingle();

      if (!profil?.id) return;
      aktivniKorisnikId = profil.id;
      setKorisnikId(profil.id);
    }

    const vecSacuvan = sacuvaniIds.has(oglasId);
    const sljedeciSet = new Set(sacuvaniIds);

    if (vecSacuvan) {
      sljedeciSet.delete(oglasId);
      setSacuvaniIds(sljedeciSet);

      const { error } = await supabase
        .from("sacuvani_oglasi")
        .delete()
        .eq("korisnik_id", aktivniKorisnikId)
        .eq("oglas_id", oglasId);

      if (error) {
        setSacuvaniIds(sacuvaniIds);
        console.error("Greška pri uklanjanju sačuvanog oglasa:", error.message);
      }
    } else {
      sljedeciSet.add(oglasId);
      setSacuvaniIds(sljedeciSet);

      const { error } = await supabase
        .from("sacuvani_oglasi")
        .insert({ korisnik_id: aktivniKorisnikId, oglas_id: oglasId });

      if (error && error.code !== "23505") {
        setSacuvaniIds(sacuvaniIds);
        console.error("Greška pri čuvanju oglasa:", error.message);
      }
    }
  };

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
              const jeSacuvan = sacuvaniIds.has(oglas.id);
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
                   <button
  type="button"
  className="card-action"
  onClick={(e) => handleToggleSacuvaj(e, oglas.id)}
  aria-label={
    jeSacuvan ? "Ukloni iz sačuvanih" : "Sačuvaj oglas"
  }
  style={{
    background: "transparent",
    border: "none",
    boxShadow: "none",
    padding: 0,
    width: "auto",
    height: "auto",
    borderRadius: 0,
    cursor: "pointer",
    color: jeSacuvan ? "var(--primary-orange)" : "var(--text-gray)",
  }}
>
  <i
    className={
      jeSacuvan
        ? "fa-solid fa-heart"
        : "fa-regular fa-heart"
    }
    style={{
      fontSize: "18px",
      color: jeSacuvan ? "var(--primary-orange)" : "currentColor",
    }}
  ></i>
</button>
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