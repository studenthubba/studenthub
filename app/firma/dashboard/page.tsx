"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase"; // Putanja do supabase klijenta
import Header from "../../Header";

export default function FirmaDashboardPage() {
  const supabase = createClient();
  const router = useRouter();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [firma, setFirma] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglasi, setOglasi] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Statistika
  const [ukupnoOglasa, setUkupnoOglasa] = useState(0);
  const [aktivnihOglasa, setAktivnihOglasa] = useState(0);
  const [ukupnoPregleda, setUkupnoPregleda] = useState(0);

  useEffect(() => {
    const fetchDashboard = async () => {
      // 1. Provjeravamo ko je ulogovan
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push("/");
        return;
      }

      // 2. Uzimamo podatke o korisniku iz tabele 'korisnici'
      const { data: korisnik } = await supabase
        .from("korisnici")
        .select("*")
        .eq("auth_user_id", session.user.id)
        .single();

      if (!korisnik) {
        router.push("/");
        return;
      }

      // 3. Provjeravamo da li je uloga 'firma'
      if (korisnik.uloga !== "firma") {
        alert("Ova stranica je samo za firme.");
        router.push("/");
        return;
      }

      setFirma(korisnik);

      // 4. Uzimamo sve oglase te firme
      const { data: sviOglasi } = await supabase
        .from("oglas")
        .select("*")
        .eq("korisnik_id", korisnik.id)
        .order("datum_objave", { ascending: false });

      if (sviOglasi) {
        setOglasi(sviOglasi);
        setUkupnoOglasa(sviOglasi.length);
        setAktivnihOglasa(
          sviOglasi.filter((o) => o.status === "aktivan").length,
        );

        // Računamo ukupno pregleda
        const pregledi = sviOglasi.reduce(
          (sum, o) => sum + (o.broj_pregleda || 0),
          0,
        );
        setUkupnoPregleda(pregledi);
      }

      setLoading(false);
    };

    fetchDashboard();
  }, [supabase, router]);

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje dashboarda...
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
          paddingTop: "100px",
        }}
      >
        {/* ZAGLAVLJE */}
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
            Dashboard za firme
          </h2>
          <p style={{ color: "var(--text-gray)", fontSize: "16px" }}>
            Dobrodošli, <strong>{firma?.ime}</strong>! Ovdje možete pratiti
            statistiku svojih oglasa.
          </p>
        </div>

        {/* STATISTIKA (Kartice) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: "20px",
            marginBottom: "40px",
          }}
        >
          {/* Kartica 1 */}
          <div
            style={{
              background: "var(--glass-bg)",
              backdropFilter: "var(--glass-blur)",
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
                width: "60px",
                height: "60px",
                borderRadius: "16px",
                background: "rgba(255, 87, 34, 0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                color: "var(--primary-orange)",
              }}
            >
              <i className="fa-solid fa-briefcase"></i>
            </div>
            <div>
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  marginBottom: "5px",
                }}
              >
                Ukupno oglasa
              </p>
              <h3 style={{ fontSize: "28px", color: "white", margin: 0 }}>
                {ukupnoOglasa}
              </h3>
            </div>
          </div>

          {/* Kartica 2 */}
          <div
            style={{
              background: "var(--glass-bg)",
              backdropFilter: "var(--glass-blur)",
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
                width: "60px",
                height: "60px",
                borderRadius: "16px",
                background: "rgba(76, 175, 80, 0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                color: "#4CAF50",
              }}
            >
              <i className="fa-solid fa-check-circle"></i>
            </div>
            <div>
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  marginBottom: "5px",
                }}
              >
                Aktivnih oglasa
              </p>
              <h3 style={{ fontSize: "28px", color: "white", margin: 0 }}>
                {aktivnihOglasa}
              </h3>
            </div>
          </div>

          {/* Kartica 3 */}
          <div
            style={{
              background: "var(--glass-bg)",
              backdropFilter: "var(--glass-blur)",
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
                width: "60px",
                height: "60px",
                borderRadius: "16px",
                background: "rgba(33, 150, 243, 0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                color: "#2196F3",
              }}
            >
              <i className="fa-solid fa-eye"></i>
            </div>
            <div>
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  marginBottom: "5px",
                }}
              >
                Ukupno pregleda
              </p>
              <h3 style={{ fontSize: "28px", color: "white", margin: 0 }}>
                {ukupnoPregleda}
              </h3>
            </div>
          </div>
        </div>

        {/* LISTA OGLASA */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <h3 style={{ fontSize: "22px", color: "white" }}>Vaši oglasi</h3>
          <Link
            href="/dodaj"
            style={{
              background: "var(--primary-orange)",
              color: "white",
              textDecoration: "none",
              padding: "10px 20px",
              borderRadius: "10px",
              fontWeight: "600",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <i className="fa-solid fa-plus"></i> Novi oglas
          </Link>
        </div>

        {oglasi.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "50px",
              background: "var(--glass-bg)",
              borderRadius: "20px",
              border: "1px solid var(--glass-border)",
            }}
          >
            <i
              className="fa-solid fa-folder-open"
              style={{
                fontSize: "50px",
                color: "var(--primary-orange)",
                marginBottom: "20px",
              }}
            ></i>
            <h3
              style={{ fontSize: "20px", color: "white", marginBottom: "10px" }}
            >
              Nemate još uvijek nijedan oglas.
            </h3>
            <p style={{ color: "var(--text-gray)", marginBottom: "20px" }}>
              Kreirajte svoj prvi oglas i privucite studente.
            </p>
            <Link
              href="/dodaj"
              style={{
                display: "inline-block",
                background: "var(--primary-orange)",
                color: "white",
                textDecoration: "none",
                padding: "12px 25px",
                borderRadius: "12px",
                fontWeight: "600",
              }}
            >
              Objavi oglas
            </Link>
          </div>
        ) : (
          <div
            style={{ display: "flex", flexDirection: "column", gap: "15px" }}
          >
            {oglasi.map((oglas) => (
              <div
                key={oglas.id}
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
                    }}
                  >
                    {oglas.naslov}
                  </h4>
                  <p
                    style={{
                      fontSize: "13px",
                      color: "var(--text-gray)",
                      display: "flex",
                      gap: "15px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span>
                      <i className="fa-solid fa-tag"></i> {oglas.tip}
                    </span>
                    <span>
                      <i className="fa-solid fa-location-dot"></i>{" "}
                      {oglas.lokacija || "Nepoznato"}
                    </span>
                    <span>
                      <i className="fa-solid fa-eye"></i>{" "}
                      {oglas.broj_pregleda || 0} pregleda
                    </span>
                  </p>
                </div>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "15px" }}
                >
                  <span
                    style={{
                      background:
                        oglas.status === "aktivan"
                          ? "rgba(76, 175, 80, 0.15)"
                          : "rgba(255, 87, 34, 0.15)",
                      color:
                        oglas.status === "aktivan"
                          ? "#4CAF50"
                          : "var(--primary-orange)",
                      padding: "6px 14px",
                      borderRadius: "20px",
                      fontSize: "12px",
                      fontWeight: "600",
                      border: `1px solid ${oglas.status === "aktivan" ? "rgba(76, 175, 80, 0.3)" : "rgba(255, 87, 34, 0.3)"}`,
                    }}
                  >
                    {oglas.status === "aktivan" ? "Aktivan" : "Neaktivan"}
                  </span>
                  <Link
                    href={`/oglas/${oglas.id}`}
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "white",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      textDecoration: "none",
                      fontSize: "14px",
                    }}
                  >
                    Pogledaj
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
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
