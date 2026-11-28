"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";
import Header from "../../Header";
import Toast from "../../Toast";

export default function OglasDetaljiPage() {
  const { id } = useParams();
  const router = useRouter();
  const supabase = createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglas, setOglas] = useState<Record<string, any> | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [slike, setSlike] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [trenutnaSlika, setTrenutnaSlika] = useState(0);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  useEffect(() => {
    if (!id) return;

    const fetchOglas = async () => {
      const { data: oglasData, error: oglasError } = await supabase
        .from("oglas")
        .select("*")
        .eq("id", id)
        .single();

      if (oglasError) {
        console.error("Greška pri učitavanju oglasa:", oglasError);
      }

      if (oglasData) {
        setOglas(oglasData);

        const { data: slikeData } = await supabase
          .from("oglasi_slike")
          .select("*")
          .eq("oglas_id", id)
          .order("redoslijed", { ascending: true });

        if (slikeData && slikeData.length > 0) {
          setSlike(slikeData);
        }
      }
      setLoading(false);

      const sessionKey = `pregledano_${id}`;
      if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, "true");
        await supabase.rpc("inkrementiraj_preglede", { p_oglas: Number(id) });
      }
    };

    fetchOglas();
  }, [id, supabase]);

  const handleDodajUKorpu = async () => {
    if (!oglas) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setToast({
        message: "Morate biti prijavljeni da biste dodali oglas u korpu.",
        type: "error",
      });
      return;
    }

    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();

    if (!korisnik) {
      setToast({ message: "Greška: Korisnik nije pronađen.", type: "error" });
      return;
    }

    const { data: postojecaStavka, error: provjeraError } = await supabase
      .from("korpa_stavke")
      .select("id")
      .eq("korisnik_id", korisnik.id)
      .eq("oglas_id", oglas.id)
      .maybeSingle();

    if (provjeraError) {
      setToast({
        message: "Greška pri provjeri korpe: " + provjeraError.message,
        type: "error",
      });
      return;
    }

    if (postojecaStavka) {
      setToast({ message: "Ovaj oglas je već u vašoj korpi!", type: "info" });
      return;
    }

    const { error } = await supabase.from("korpa_stavke").insert({
      korisnik_id: korisnik.id,
      oglas_id: oglas.id,
      kolicina: 1,
    });

    if (error) {
      if (error.code === "23505") {
        setToast({ message: "Ovaj oglas je već u vašoj korpi!", type: "info" });
      } else {
        setToast({ message: "Greška: " + error.message, type: "error" });
      }
    } else {
      setToast({
        message: "Oglas je uspješno dodan u korpu!",
        type: "success",
      });
    }
  };

  const handleSacuvaj = async () => {
    if (!oglas) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setToast({
        message: "Morate biti prijavljeni da biste sačuvali oglas.",
        type: "error",
      });
      return;
    }
    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();

    if (!korisnik) return;

    const { error } = await supabase.from("sacuvani_oglasi").insert({
      korisnik_id: korisnik.id,
      oglas_id: oglas.id,
    });

    if (error) {
      if (error.code === "23505")
        setToast({
          message: "Oglas je već sačuvan na vašem profilu.",
          type: "info",
        });
      else setToast({ message: "Greška: " + error.message, type: "error" });
    } else {
      setToast({
        message: "Oglas je uspješno sačuvan! Možete ga pronaći na profilu.",
        type: "success",
      });
    }
  };

  // --- NOVA LOGIKA ZA CHAT ---
  const handlePoruka = async () => {
    if (!oglas) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setToast({
        message: "Morate biti prijavljeni da biste poslali poruku.",
        type: "error",
      });
      return;
    }

    const { data: mojProfil } = await supabase
      .from("korisnici")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();

    if (!mojProfil) return;

    // Ne dozvoljavamo da pošalješ poruku sam sebi
    if (mojProfil.id === oglas.korisnik_id) {
      setToast({
        message: "Ne možete poslati poruku sami sebi.",
        type: "info",
      });
      return;
    }

    // 1. Provjeravamo da li već postoji soba za ovaj oglas između ova dva korisnika
    const { data: postojeceSobe, error: sobeError } = await supabase
      .from("chat_sobe")
      .select(
        `
        id,
        chat_ucesnici!inner(korisnik_id)
      `,
      )
      .eq("oglas_id", oglas.id);

    if (sobeError) {
      setToast({ message: "Greška: " + sobeError.message, type: "error" });
      return;
    }

    let pronadjenaSobaId = null;
    if (postojeceSobe) {
      for (const soba of postojeceSobe) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ucesnici = soba.chat_ucesnici.map((u: any) => u.korisnik_id);
        if (ucesnici.includes(mojProfil.id)) {
          pronadjenaSobaId = soba.id;
          break;
        }
      }
    }

    if (pronadjenaSobaId) {
      router.push(`/poruke?soba=${pronadjenaSobaId}`);
      return;
    }

    // 2. Ako ne postoji, kreiramo novu sobu
    const { data: novaSoba, error: kreirajError } = await supabase
      .from("chat_sobe")
      .insert({
        oglas_id: oglas.id,
        korisnik_id: mojProfil.id,
      })
      .select()
      .single();

    if (kreirajError) {
      setToast({
        message: "Greška pri kreiranju sobe: " + kreirajError.message,
        type: "error",
      });
      return;
    }

    // 3. Dodajemo učesnike (ja i prodavac)
    const { error: ucesniciError } = await supabase
      .from("chat_ucesnici")
      .insert([
        { chat_soba_id: novaSoba.id, korisnik_id: mojProfil.id },
        { chat_soba_id: novaSoba.id, korisnik_id: oglas.korisnik_id },
      ]);

    if (ucesniciError) {
      setToast({
        message: "Greška pri dodavanju učesnika: " + ucesniciError.message,
        type: "error",
      });
      return;
    }

    // 4. Preusmjeravamo na tu sobu
    router.push(`/poruke?soba=${novaSoba.id}`);
  };

  const handleShare = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    setToast({
      message: "Link oglasa je kopiran! Možete ga zalijepiti gdje god želite.",
      type: "success",
    });
  };

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje oglasa...
      </div>
    );
  if (!oglas)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Oglas nije pronađen.
      </div>
    );

  const ikona =
    oglas.tip === "stan"
      ? "fa-building"
      : oglas.tip === "posao"
        ? "fa-laptop-code"
        : "fa-file-code";

  return (
    <>
      <div className="background-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <Header />

      <main
        className="main-content"
        style={{
          padding: "20px",
          maxWidth: "1000px",
          margin: "0 auto",
          paddingTop: "100px",
          paddingBottom: "100px",
        }}
      >
        <Link
          href="/svioglasi"
          className="see-all"
          style={{ marginBottom: "20px", display: "inline-flex" }}
        >
          <i className="fa-solid fa-arrow-left"></i> Nazad na oglase
        </Link>

        <div
          className="listing-card"
          style={{
            cursor: "default",
            background: "var(--glass-bg)",
            padding: "30px",
            borderRadius: "24px",
            border: "1px solid var(--glass-border)",
          }}
        >
          {/* SLIKE */}
          {slike.length > 0 && (
            <div style={{ marginBottom: "30px" }}>
              <div
                style={{
                  width: "100%",
                  height: "400px",
                  borderRadius: "16px",
                  overflow: "hidden",
                  position: "relative",
                  background: "#111",
                }}
              >
                <img
                  src={slike[trenutnaSlika].slika_url}
                  alt="Slika oglasa"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                  }}
                />
              </div>
              {slike.length > 1 && (
                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    marginTop: "15px",
                    overflowX: "auto",
                  }}
                >
                  {slike.map((slika, index) => (
                    <div
                      key={slika.id}
                      onClick={() => setTrenutnaSlika(index)}
                      style={{
                        width: "80px",
                        height: "80px",
                        borderRadius: "10px",
                        overflow: "hidden",
                        cursor: "pointer",
                        border:
                          trenutnaSlika === index
                            ? "2px solid var(--primary-orange)"
                            : "2px solid transparent",
                        opacity: trenutnaSlika === index ? 1 : 0.6,
                      }}
                    >
                      <img
                        src={slika.slika_url}
                        alt={`Slika ${index + 1}`}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ZAGLAVLJE */}
          <div
            style={{
              display: "flex",
              gap: "15px",
              alignItems: "center",
              marginBottom: "20px",
            }}
          >
            <div
              style={{
                width: "80px",
                height: "80px",
                background: "rgba(255, 87, 34, 0.15)",
                border: "1px solid rgba(255, 87, 34, 0.3)",
                borderRadius: "16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "32px",
                color: "var(--primary-orange)",
                flexShrink: 0,
              }}
            >
              <i className={`fa-solid ${ikona}`}></i>
            </div>
            <div>
              <h3
                style={{
                  fontSize: "28px",
                  marginBottom: "5px",
                  color: "white",
                }}
              >
                {oglas.naslov}
              </h3>
              <p
                style={{
                  fontSize: "15px",
                  marginBottom: 0,
                  color: "var(--text-gray)",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <i className="fa-solid fa-location-dot"></i>{" "}
                {oglas.lokacija || "Nepoznato"}
              </p>
            </div>
          </div>

          {/* OPIS I SPECIFIČNA POLJA */}
          <div
            style={{
              marginTop: "20px",
              borderTop: "1px solid rgba(255,255,255,0.1)",
              paddingTop: "20px",
            }}
          >
            <h4
              style={{ color: "var(--primary-orange)", marginBottom: "10px" }}
            >
              O oglasu
            </h4>
            <p
              style={{
                color: "#ddd",
                fontSize: "16px",
                lineHeight: "1.7",
                marginBottom: "25px",
                whiteSpace: "pre-wrap",
              }}
            >
              {oglas.opis || "Nema opisa."}
            </p>

            {/* SPECIFIČNA POLJA */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: "15px",
                marginBottom: "30px",
              }}
            >
              {/* ZA STAN */}
              {oglas.tip === "stan" && (
                <>
                  <div
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.05)",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        width: "35px",
                        height: "35px",
                        borderRadius: "8px",
                        background: "rgba(255, 87, 34, 0.1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--primary-orange)",
                      }}
                    >
                      <i className="fa-solid fa-ruler-combined"></i>
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "var(--text-gray)",
                          marginBottom: "2px",
                        }}
                      >
                        Kvadratura
                      </div>
                      <div style={{ fontSize: "14px", fontWeight: "600" }}>
                        45 m²
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.05)",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        width: "35px",
                        height: "35px",
                        borderRadius: "8px",
                        background: "rgba(255, 87, 34, 0.1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--primary-orange)",
                      }}
                    >
                      <i className="fa-solid fa-bed"></i>
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "var(--text-gray)",
                          marginBottom: "2px",
                        }}
                      >
                        Sobe
                      </div>
                      <div style={{ fontSize: "14px", fontWeight: "600" }}>
                        2 sobe
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* ZA POSAO */}
              {oglas.tip === "posao" && (
                <>
                  <div
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.05)",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        width: "35px",
                        height: "35px",
                        borderRadius: "8px",
                        background: "rgba(255, 87, 34, 0.1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--primary-orange)",
                      }}
                    >
                      <i className="fa-solid fa-building"></i>
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "var(--text-gray)",
                          marginBottom: "2px",
                        }}
                      >
                        Firma
                      </div>
                      <div style={{ fontSize: "14px", fontWeight: "600" }}>
                        IT Firma d.o.o.
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.05)",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        width: "35px",
                        height: "35px",
                        borderRadius: "8px",
                        background: "rgba(255, 87, 34, 0.1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--primary-orange)",
                      }}
                    >
                      <i className="fa-solid fa-clock"></i>
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "var(--text-gray)",
                          marginBottom: "2px",
                        }}
                      >
                        Satnica
                      </div>
                      <div style={{ fontSize: "14px", fontWeight: "600" }}>
                        15 KM/h
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* TAGOVI */}
            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                marginBottom: "30px",
              }}
            >
              <span
                className="tag"
                style={{ background: "rgba(255,255,255,0.05)" }}
              >
                <i className="fa-solid fa-tag"></i> {oglas.tip}
              </span>
              {oglas.cijena && (
                <span
                  className="tag price-tag"
                  style={{
                    background: "rgba(255, 87, 34, 0.15)",
                    color: "var(--primary-orange)",
                    borderColor: "rgba(255, 87, 34, 0.3)",
                    fontWeight: "700",
                    fontSize: "15px",
                    padding: "8px 18px",
                  }}
                >
                  {oglas.cijena} KM
                </span>
              )}
              <span
                className="tag"
                style={{ background: "rgba(255,255,255,0.05)" }}
              >
                <i className="fa-solid fa-eye"></i> {oglas.broj_pregleda || 0}{" "}
                pregleda
              </span>
            </div>
          </div>

          {/* DUGMIĆI */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              marginTop: "20px",
              borderTop: "1px solid rgba(255,255,255,0.1)",
              paddingTop: "25px",
            }}
          >
            <div style={{ display: "flex", gap: "15px", flexWrap: "wrap" }}>
              {oglas.tip === "skripta" && (
                <button
                  onClick={handleDodajUKorpu}
                  style={{
                    flex: "1 1 200px",
                    background: "transparent",
                    border: "2px solid var(--primary-orange)",
                    color: "var(--primary-orange)",
                    padding: "15px",
                    borderRadius: "12px",
                    fontWeight: "700",
                    fontSize: "16px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                    transition: "var(--transition)",
                  }}
                >
                  <i className="fa-solid fa-cart-plus"></i> Dodaj u korpu
                </button>
              )}
              <button
                onClick={handleSacuvaj}
                style={{
                  flex: "1 1 200px",
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "white",
                  padding: "15px",
                  borderRadius: "12px",
                  fontWeight: "600",
                  fontSize: "16px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  transition: "var(--transition)",
                }}
              >
                <i className="fa-regular fa-heart"></i> Sačuvaj oglas
              </button>
              <button
                onClick={handleShare}
                style={{
                  flex: "1 1 200px",
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "white",
                  padding: "15px",
                  borderRadius: "12px",
                  fontWeight: "600",
                  fontSize: "16px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  transition: "var(--transition)",
                }}
              >
                <i className="fa-solid fa-share-nodes"></i> Podijeli
              </button>
            </div>
            <div style={{ display: "flex", gap: "15px", flexWrap: "wrap" }}>
              <button
                onClick={handlePoruka}
                style={{
                  flex: "1 1 200px",
                  background: "var(--primary-orange)",
                  color: "white",
                  border: "none",
                  padding: "15px",
                  borderRadius: "12px",
                  fontWeight: "700",
                  fontSize: "16px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                }}
              >
                <i className="fa-solid fa-comment-dots"></i> Pošalji poruku
              </button>
              <button
                style={{
                  flex: "0.5 1 120px",
                  background: "var(--glass-bg)",
                  border: "1px solid var(--glass-border)",
                  color: "white",
                  padding: "15px",
                  borderRadius: "12px",
                  fontWeight: "600",
                  fontSize: "16px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                }}
              >
                <i className="fa-solid fa-phone"></i> Pozovi
              </button>
            </div>
          </div>
        </div>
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
