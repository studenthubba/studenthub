"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import Header from "../Header";
import Toast from "../Toast";

export default function AdminPage() {
  const supabase = createClient();
  const router = useRouter();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [adminKorisnik, setAdminKorisnik] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [verifikacije, setVerifikacije] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  // Statistika platforme
  const [ukupnoStudenata, setUkupnoStudenata] = useState(0);
  const [verifikovanihStudenata, setVerifikovanihStudenata] = useState(0);
  const [ukupnoFirmi, setUkupnoFirmi] = useState(0);

  useEffect(() => {
    const provjeriIPovuciPodatke = async () => {
      // 1. Provjera sesije
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push("/");
        return;
      }

      // 2. Provjera uloge u bazi
      const { data: korisnik } = await supabase
        .from("korisnici")
        .select("*")
        .eq("auth_user_id", session.user.id)
        .single();

      if (!korisnik || korisnik.uloga !== "admin") {
        router.push("/");
        return;
      }

      setAdminKorisnik(korisnik);

      // 3. Učitavanje zahtjeva na čekanju
      const { data: zahtjevi, error: zahtjeviError } = await supabase
        .from("verifikacije_studenata")
        .select(
          `
          id,
          korisnik_id,
          tip,
          status,
          dokaz_url,
          napomena,
          kreirano_u,
          korisnici (id, ime, prezime, email, grad, is_verifikovan)
        `,
        )
        .eq("status", "na_cekanju")
        .order("kreirano_u", { ascending: true });

      if (!zahtjeviError && zahtjevi) {
        setVerifikacije(zahtjevi);
      }

      // 4. Osnovna statistika korisnika
      const { data: sviKorisnici } = await supabase
        .from("korisnici")
        .select("uloga, is_verifikovan");

      if (sviKorisnici) {
        const studenti = sviKorisnici.filter((k) => k.uloga === "student");
        setUkupnoStudenata(studenti.length);
        setVerifikovanihStudenata(
          studenti.filter((s) => s.is_verifikovan).length,
        );
        setUkupnoFirmi(sviKorisnici.filter((k) => k.uloga === "firma").length);
      }

      setLoading(false);
    };

    provjeriIPovuciPodatke();
  }, [supabase, router]);

  const handleOdluka = async (
    verifikacijaId: number,
    korisnikId: number,
    odluka: "odobreno" | "odbijeno",
  ) => {
    const { error: verError } = await supabase
      .from("verifikacije_studenata")
      .update({ status: odluka })
      .eq("id", verifikacijaId);

    if (verError) {
      setToast({ message: "Greška: " + verError.message, type: "error" });
      return;
    }

    if (odluka === "odobreno") {
      const { error: korError } = await supabase
        .from("korisnici")
        .update({ is_verifikovan: true })
        .eq("id", korisnikId);

      if (korError) {
        setToast({
          message: "Greška pri ažuriranju studenta: " + korError.message,
          type: "error",
        });
        return;
      }

      setVerifikovanihStudenata((prev) => prev + 1);
      setVerifikacije((prev) =>
        prev.map((v) =>
          v.korisnik_id === korisnikId && v.korisnici
            ? { ...v, korisnici: { ...v.korisnici, is_verifikovan: true } }
            : v,
        ),
      );
    }

    setToast({
      message: `Zahtjev je ${odluka === "odobreno" ? "odobren" : "odbijen"}!`,
      type: "success",
    });

    setVerifikacije((prev) => prev.filter((v) => v.id !== verifikacijaId));
  };

  if (loading) {
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Provjera pristupa...
      </div>
    );
  }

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
          maxWidth: "1200px",
          margin: "0 auto",
          paddingBottom: "100px",
          paddingTop: "100px",
        }}
      >
        <div style={{ marginBottom: "40px" }}>
          <h2
            style={{
              fontSize: "32px",
              marginBottom: "10px",
              background: "linear-gradient(to right, #fff, #B0B0C0)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Admin Panel
          </h2>
          <p style={{ color: "var(--text-gray)", fontSize: "16px" }}>
            Prijavljeni ste kao administrator (
            <strong>{adminKorisnik?.ime}</strong>).
          </p>
        </div>

        {/* STATISTIKA */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "20px",
            marginBottom: "40px",
          }}
        >
          <div
            style={{
              background: "var(--glass-bg)",
              border: "1px solid var(--glass-border)",
              borderRadius: "20px",
              padding: "25px",
              display: "flex",
              alignItems: "center",
              gap: "20px",
            }}
          >
            <div
              style={{
                width: "55px",
                height: "55px",
                borderRadius: "16px",
                background: "rgba(255, 176, 32, 0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                color: "#FFB020",
              }}
            >
              <i className="fa-solid fa-clock"></i>
            </div>
            <div>
              <p
                style={{
                  fontSize: "13px",
                  color: "var(--text-gray)",
                  marginBottom: "4px",
                }}
              >
                Na čekanju
              </p>
              <h3 style={{ fontSize: "26px", color: "white", margin: 0 }}>
                {verifikacije.length}
              </h3>
            </div>
          </div>

          <div
            style={{
              background: "var(--glass-bg)",
              border: "1px solid var(--glass-border)",
              borderRadius: "20px",
              padding: "25px",
              display: "flex",
              alignItems: "center",
              gap: "20px",
            }}
          >
            <div
              style={{
                width: "55px",
                height: "55px",
                borderRadius: "16px",
                background: "rgba(46, 204, 113, 0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                color: "#2ECC71",
              }}
            >
              <i className="fa-solid fa-user-check"></i>
            </div>
            <div>
              <p
                style={{
                  fontSize: "13px",
                  color: "var(--text-gray)",
                  marginBottom: "4px",
                }}
              >
                Verifikovani studenti
              </p>
              <h3 style={{ fontSize: "26px", color: "white", margin: 0 }}>
                {verifikovanihStudenata} / {ukupnoStudenata}
              </h3>
            </div>
          </div>

          <div
            style={{
              background: "var(--glass-bg)",
              border: "1px solid var(--glass-border)",
              borderRadius: "20px",
              padding: "25px",
              display: "flex",
              alignItems: "center",
              gap: "20px",
            }}
          >
            <div
              style={{
                width: "55px",
                height: "55px",
                borderRadius: "16px",
                background: "rgba(255, 87, 34, 0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                color: "var(--primary-orange)",
              }}
            >
              <i className="fa-solid fa-building"></i>
            </div>
            <div>
              <p
                style={{
                  fontSize: "13px",
                  color: "var(--text-gray)",
                  marginBottom: "4px",
                }}
              >
                Registrovane firme
              </p>
              <h3 style={{ fontSize: "26px", color: "white", margin: 0 }}>
                {ukupnoFirmi}
              </h3>
            </div>
          </div>
        </div>

        {/* ZAHTJEVI ZA VERIFIKACIJU */}
        <div>
          <h3
            style={{ fontSize: "22px", color: "white", marginBottom: "20px" }}
          >
            Zahtjevi za verifikaciju studenata
          </h3>

          {verifikacije.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "40px",
                background: "var(--glass-bg)",
                borderRadius: "20px",
                border: "1px solid var(--glass-border)",
              }}
            >
              <i
                className="fa-solid fa-check-double"
                style={{
                  fontSize: "40px",
                  color: "#2ECC71",
                  marginBottom: "15px",
                }}
              ></i>
              <p style={{ color: "var(--text-gray)", margin: 0 }}>
                Trenutno nema novih zahtjeva na čekanju.
              </p>
            </div>
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "15px" }}
            >
              {verifikacije.map((v) => {
                const punoIme =
                  `${v.korisnici?.ime || ""} ${v.korisnici?.prezime || ""}`.trim() ||
                  v.korisnici?.email ||
                  "Nepoznat korisnik";
                const cistaNapomena =
                  typeof v.napomena === "string" &&
                  v.napomena.trim() !== "" &&
                  v.napomena.trim() !== "."
                    ? v.napomena.trim()
                    : null;

                return (
                  <div
                    key={v.id}
                    style={{
                      background: "var(--glass-bg)",
                      border: "1px solid var(--glass-border)",
                      borderRadius: "16px",
                      padding: "20px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "15px",
                    }}
                  >
                    <div>
                      <h4
                        style={{
                          fontSize: "18px",
                          color: "white",
                          marginBottom: "5px",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <span>{punoIme}</span>
                        {v.korisnici?.is_verifikovan && (
                          <i
                            className="fa-solid fa-circle-check"
                            style={{ color: "#2ECC71", fontSize: "16px" }}
                            title="Verifikovan student"
                          ></i>
                        )}
                      </h4>
                      <p
                        style={{
                          fontSize: "13px",
                          color: "var(--text-gray)",
                          marginBottom: cistaNapomena ? "8px" : "10px",
                        }}
                      >
                        {v.korisnici?.email} • Grad:{" "}
                        {v.korisnici?.grad || "Nije naveden"} • Poslano:{" "}
                        {new Date(v.kreirano_u).toLocaleDateString("bs-BA")}
                      </p>
                      {cistaNapomena && (
                        <p
                          style={{
                            fontSize: "13px",
                            color: "#E2E2F0",
                            background: "rgba(255,255,255,0.04)",
                            border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: "10px",
                            padding: "8px 12px",
                            marginBottom: "10px",
                          }}
                        >
                          <strong>Napomena:</strong> {cistaNapomena}
                        </p>
                      )}
                      <a
                        href={v.dokaz_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: "var(--primary-orange)",
                          textDecoration: "underline",
                          fontSize: "14px",
                          fontWeight: "600",
                        }}
                      >
                        <i
                          className="fa-solid fa-file-image"
                          style={{ marginRight: "6px" }}
                        ></i>
                        Otvori priloženi dokument (
                        {v.tip === "potvrda_o_upisu"
                          ? "Potvrda o upisu"
                          : "Indeks"}
                        )
                      </a>
                    </div>

                    <div style={{ display: "flex", gap: "10px" }}>
                      <button
                        type="button"
                        onClick={() =>
                          handleOdluka(
                            v.id,
                            v.korisnici?.id ?? v.korisnik_id,
                            "odobreno",
                          )
                        }
                        style={{
                          background: "#2ECC71",
                          color: "white",
                          border: "none",
                          padding: "10px 20px",
                          borderRadius: "10px",
                          cursor: "pointer",
                          fontWeight: "600",
                        }}
                      >
                        <i className="fa-solid fa-check"></i> Odobri
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleOdluka(
                            v.id,
                            v.korisnici?.id ?? v.korisnik_id,
                            "odbijeno",
                          )
                        }
                        style={{
                          background: "rgba(255, 59, 48, 0.15)",
                          color: "#FF3B30",
                          border: "1px solid rgba(255, 59, 48, 0.3)",
                          padding: "10px 20px",
                          borderRadius: "10px",
                          cursor: "pointer",
                          fontWeight: "600",
                        }}
                      >
                        <i className="fa-solid fa-xmark"></i> Odbij
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <nav className="mobile-bottom-nav">
        <Link href="/" className="nav-item">
          <i className="fa-solid fa-house"></i>
          <span>Početna</span>
        </Link>
        <Link href="/svioglasi" className="nav-item">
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