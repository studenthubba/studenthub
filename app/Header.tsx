"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "../lib/supabase";
import {
  dohvatiNotifikacije,
  brojNeprocitanih,
  oznaciNotifikacijuProcitanom,
  oznaciSveNotifikacijeProcitanim,
  pretplatiSeNaNoveNotifikacije,
  type Notifikacija,
} from "../lib/notifikacije";

type UserRole = "student" | "firma" | "admin";

const isValidRole = (role: unknown): role is UserRole =>
  role === "student" || role === "firma" || role === "admin";

export default function Header() {
  const pathname = usePathname();
  const [supabase] = useState(() => createClient());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [tipNaloga, setTipNaloga] = useState<"student" | "firma">("student");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [fakulteti, setFakulteti] = useState<any[]>([]);

  // --- STANJA ZA NOTIFIKACIJE ---
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifikacije, setNotifikacije] = useState<Notifikacija[]>([]);
  const [korisnikId, setKorisnikId] = useState<number | null>(null);
  const [neprocitane, setNeprocitane] = useState(0);
  const notifRef = useRef<HTMLDivElement>(null);

  // Zatvaranje dropdown-a klikom van njega
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        setKorisnikId(null);
        const metaRole = currentUser.user_metadata?.uloga;
        if (isValidRole(metaRole)) {
          setUserRole(metaRole);
        }

        const { data: korisnik } = await supabase
          .from("korisnici")
          .select("id, uloga")
          .eq("auth_user_id", currentUser.id)
          .single();

        if (isValidRole(korisnik?.uloga)) {
          setUserRole(korisnik.uloga);
        }

        if (korisnik?.id) {
          setKorisnikId(korisnik.id);
        }
      } else {
        setUserRole(null);
        setKorisnikId(null);
        setNotifikacije([]);
        setNeprocitane(0);
      }

      const { data: fakultetiData } = await supabase
        .from("fakulteti")
        .select("*")
        .order("naziv", { ascending: true });

      if (fakultetiData) setFakulteti(fakultetiData);
    };

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        setKorisnikId(null);
        const metaRole = currentUser.user_metadata?.uloga;
        if (isValidRole(metaRole)) {
          setUserRole(metaRole);
        }

        supabase
          .from("korisnici")
          .select("id, uloga")
          .eq("auth_user_id", currentUser.id)
          .single()
          .then(({ data }) => {
            if (isValidRole(data?.uloga)) {
              setUserRole(data.uloga);
            }
            if (data?.id) setKorisnikId(data.id);
          });
      } else {
        setUserRole(null);
        setKorisnikId(null);
        setNotifikacije([]);
        setNeprocitane(0);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Učitavanje notifikacija i Realtime pretplata
  useEffect(() => {
    if (korisnikId === null) return;

    let aktivan = true;

    const ucitajNotifikacije = async () => {
      const [lista, broj] = await Promise.all([
        dohvatiNotifikacije(korisnikId),
        brojNeprocitanih(korisnikId),
      ]);

      if (aktivan) {
        setNotifikacije(lista);
        setNeprocitane(broj);
      }
    };

    ucitajNotifikacije();

    const channel = pretplatiSeNaNoveNotifikacije(
      korisnikId,
      (novaNotifikacija) => {
        setNotifikacije((prev) =>
          [novaNotifikacija, ...prev]
            .filter(
              (notifikacija, index, lista) =>
                lista.findIndex((n) => n.id === notifikacija.id) === index,
            )
            .slice(0, 50),
        );

        if (!novaNotifikacija.procitano) {
          setNeprocitane((prev) => prev + 1);
        }
      },
      supabase,
    );

    return () => {
      aktivan = false;
      void supabase.removeChannel(channel);
    };
  }, [korisnikId, supabase]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem("login-email") as HTMLInputElement)
      .value;
    const password = (
      form.elements.namedItem("login-password") as HTMLInputElement
    ).value;

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) alert("Greška: " + error.message);
    else {
      alert("Uspješno ste prijavljeni!");
      setIsModalOpen(false);
      window.location.reload();
    }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem("reg-email") as HTMLInputElement)
      .value;
    const password = (
      form.elements.namedItem("reg-password") as HTMLInputElement
    ).value;
    const ime = (form.elements.namedItem("reg-ime") as HTMLInputElement).value;
    const grad = (form.elements.namedItem("reg-grad") as HTMLInputElement)
      .value;

    let prezime = null;
    let fakultet = null;
    let godina = null;
    let pib = null;
    let adresa = null;

    if (tipNaloga === "student") {
      prezime = (form.elements.namedItem("reg-prezime") as HTMLInputElement)
        .value;
      fakultet = (form.elements.namedItem("reg-fakultet") as HTMLSelectElement)
        .value;
      godina = (form.elements.namedItem("reg-godina") as HTMLSelectElement)
        .value;
    } else {
      pib = (form.elements.namedItem("reg-pib") as HTMLInputElement).value;
      adresa = (form.elements.namedItem("reg-adresa") as HTMLInputElement)
        .value;
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          ime: ime,
          prezime: prezime,
          fakultet_id: fakultet,
          godina_studija: godina,
          grad: grad,
          uloga: tipNaloga,
          pib: pib,
          adresa: adresa,
        },
      },
    });

    if (error) {
      alert("Greška: " + error.message);
    } else {
      alert(
        "Nalog uspješno napravljen! Provjerite email i kliknite na link za potvrdu, a zatim se prijavite.",
      );
      setAuthTab("login");
    }
  };

  // Označavanje pojedinačne notifikacije kao pročitane
  const oznaciKaoProcitano = async (id: number) => {
    const notifikacija = notifikacije.find((n) => n.id === id);

    if (!notifikacija || notifikacija.procitano) return;

    await oznaciNotifikacijuProcitanom(id);

    setNotifikacije((prev) =>
      prev.map((n) => (n.id === id ? { ...n, procitano: true } : n)),
    );
    setNeprocitane((prev) => Math.max(0, prev - 1));

    // NOVO: Preusmjeravanje na target_url
    if (notifikacija.target_url) {
      window.location.href = notifikacija.target_url;
    }
  };

  // Označavanje svih notifikacija kao pročitanih
  const oznaciSveProcitano = async () => {
    if (korisnikId === null || neprocitane === 0) return;

    await oznaciSveNotifikacijeProcitanim(korisnikId);

    setNotifikacije((prev) => prev.map((n) => ({ ...n, procitano: true })));
    setNeprocitane(0);
  };

  const formatirajVrijeme = (datum: string) => {
    const d = new Date(datum);
    return d.toLocaleDateString("bs-BA", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Pomoćna funkcija za određivanje ikonice na osnovu naslova
  const getIkonica = (naslov: string) => {
    const n = naslov.toLowerCase();
    if (n.includes("poruk")) return { ikona: "fa-comment", boja: "#2575fc" };
    if (n.includes("verifik")) return { ikona: "fa-check", boja: "#2ECC71" };
    if (n.includes("forum") || n.includes("tem"))
      return { ikona: "fa-comments", boja: "var(--primary-orange)" };
    if (n.includes("oglas") || n.includes("stan"))
      return { ikona: "fa-house", boja: "#6a11cb" };
    return { ikona: "fa-bell", boja: "#FFB020" };
  };

  return (
    <>
      <style jsx>{`
        @media (max-width: 768px) {
          .mobile-bottom-nav {
            display: flex !important;
            justify-content: space-around;
            align-items: center;
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            background: rgba(15, 15, 30, 0.95);
            backdrop-filter: blur(10px);
            border-top: 1px solid rgba(255, 255, 255, 0.1);
            padding: 10px 0;
            z-index: 9999;
          }
        }
        @media (min-width: 769px) {
          .mobile-bottom-nav {
            display: none !important;
          }
        }
      `}</style>

      <nav
        className="top-nav"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 1000,
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          background: "rgba(15, 15, 30, 0.75)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
        }}
      >
        <div className="nav-container">
          <div className="logo-area">
            <div className="logo-icon">
              <i className="fa-solid fa-graduation-cap"></i>
            </div>
            <div className="logo-text">
              <h1>StudentHub</h1>
            </div>
          </div>
          <div className="nav-links">
            <Link href="/" className={pathname === "/" ? "active" : ""}>
              Početna
            </Link>
            <Link
              href="/svioglasi"
              className={pathname === "/svioglasi" ? "active" : ""}
            >
              Svi oglasi
            </Link>
            {userRole !== "firma" && (
              <Link
                href="/cimeri"
                className={pathname === "/cimeri" ? "active" : ""}
              >
                Cimeri
              </Link>
            )}
            <Link
              href="/forum"
              className={pathname === "/forum" ? "active" : ""}
            >
              Forum
            </Link>
          </div>
          <div className="nav-actions">
            {!user ? (
              <>
                <button
                  className="btn-login"
                  onClick={() => {
                    setIsModalOpen(true);
                    setAuthTab("login");
                  }}
                >
                  Prijava
                </button>
                <button
                  className="btn-register"
                  onClick={() => {
                    setIsModalOpen(true);
                    setAuthTab("register");
                  }}
                >
                  Registracija
                </button>
              </>
            ) : (
              <>
                {userRole === "admin" && (
                  <Link
                    href="/admin"
                    title="Admin panel"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "10px",
                      background:
                        pathname === "/admin"
                          ? "linear-gradient(135deg, #FFD700, #FFA500)"
                          : "rgba(255, 215, 0, 0.14)",
                      border: "1px solid rgba(255, 215, 0, 0.55)",
                      color: pathname === "/admin" ? "#141428" : "#FFD700",
                      fontWeight: 700,
                      fontSize: "13px",
                      textDecoration: "none",
                      boxShadow: "0 4px 14px rgba(255, 215, 0, 0.18)",
                      transition: "var(--transition)",
                    }}
                  >
                    <i className="fa-solid fa-shield-halved"></i>
                    <span>Admin</span>
                  </Link>
                )}
                <Link href="/dodaj" className="btn-icon" title="Dodaj oglas">
                  <i className="fa-solid fa-plus"></i>
                </Link>
                <Link
                  href="/korpa"
                  className="btn-icon"
                  title="Korpa"
                  style={{ position: "relative" }}
                >
                  <i className="fa-solid fa-cart-shopping"></i>
                </Link>
                <Link href="/poruke" className="btn-icon" title="Poruke">
                  <i className="fa-solid fa-comment-dots"></i>
                </Link>
                <div ref={notifRef} style={{ position: "relative" }}>
                  <button
                    onClick={() => setNotifOpen(!notifOpen)}
                    className="btn-icon"
                    title="Notifikacije"
                    style={{ position: "relative" }}
                  >
                    <i className="fa-solid fa-bell"></i>
                    {neprocitane > 0 && (
                      <span
                        style={{
                          position: "absolute",
                          top: "-4px",
                          right: "-4px",
                          background: "#FF3B30",
                          color: "white",
                          fontSize: "10px",
                          fontWeight: "bold",
                          borderRadius: "50%",
                          width: "18px",
                          height: "18px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: "2px solid var(--bg-dark)",
                        }}
                      >
                        {neprocitane > 9 ? "9+" : neprocitane}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div
                      style={{
                        position: "absolute",
                        top: "50px",
                        right: "0",
                        width: "340px",
                        background: "rgba(20, 20, 40, 0.98)",
                        backdropFilter: "blur(20px)",
                        border: "1px solid var(--glass-border)",
                        borderRadius: "16px",
                        boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                        zIndex: 2000,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          padding: "15px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          borderBottom: "1px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        <h4
                          style={{
                            color: "white",
                            fontSize: "14px",
                            margin: 0,
                          }}
                        >
                          Notifikacije
                        </h4>
                        {neprocitane > 0 && (
                          <button
                            onClick={oznaciSveProcitano}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "var(--primary-orange)",
                              fontSize: "12px",
                              cursor: "pointer",
                            }}
                          >
                            Označi sve
                          </button>
                        )}
                      </div>

                      <div style={{ maxHeight: "350px", overflowY: "auto" }}>
                        {notifikacije.length === 0 ? (
                          <p
                            style={{
                              padding: "20px",
                              textAlign: "center",
                              color: "var(--text-gray)",
                              fontSize: "13px",
                            }}
                          >
                            Nema notifikacija.
                          </p>
                        ) : (
                          notifikacije.map((n) => (
                            <div
                              key={n.id}
                              onClick={() => oznaciKaoProcitano(n.id)}
                              style={{
                                padding: "12px 15px",
                                display: "flex",
                                gap: "12px",
                                alignItems: "flex-start",
                                cursor: "pointer",
                                background: n.procitano
                                  ? "transparent"
                                  : "rgba(255,87,34,0.08)",
                                borderBottom:
                                  "1px solid rgba(255,255,255,0.03)",
                                transition: "background 0.2s",
                              }}
                            >
                              <div
                                style={{
                                  width: "36px",
                                  height: "36px",
                                  borderRadius: "50%",
                                  background: getIkonica(n.naslov).boja,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  color: "white",
                                  fontSize: "14px",
                                  flexShrink: 0,
                                }}
                              >
                                <i
                                  className={`fa-solid ${getIkonica(n.naslov).ikona}`}
                                ></i>
                              </div>
                              <div style={{ flex: 1 }}>
                                <h5
                                  style={{
                                    color: "white",
                                    fontSize: "13px",
                                    fontWeight: "600",
                                    margin: "0 0 2px 0",
                                  }}
                                >
                                  {n.naslov}
                                </h5>
                                <p
                                  style={{
                                    color: "var(--text-gray)",
                                    fontSize: "12px",
                                    margin: "0 0 4px 0",
                                    lineHeight: 1.3,
                                  }}
                                >
                                  {n.sadrzaj}
                                </p>
                                <span
                                  style={{
                                    fontSize: "10px",
                                    color: "var(--text-gray)",
                                    opacity: 0.7,
                                  }}
                                >
                                  {n.kreirano_u
                                    ? formatirajVrijeme(n.kreirano_u)
                                    : ""}
                                </span>
                              </div>
                              {!n.procitano && (
                                <div
                                  style={{
                                    width: "8px",
                                    height: "8px",
                                    borderRadius: "50%",
                                    background: "var(--primary-orange)",
                                    marginTop: "6px",
                                    flexShrink: 0,
                                  }}
                                ></div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/profil"
                  className="btn-icon"
                  title="Profil"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--gradient-start), var(--gradient-end))",
                    color: "white",
                  }}
                >
                  {user.user_metadata?.ime?.charAt(0) || "K"}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* MOBILNA DONJA NAVIGACIJA */}
      <nav className="mobile-bottom-nav">
        <Link
          href="/"
          className={`nav-item ${pathname === "/" ? "active" : ""}`}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            color: pathname === "/" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "11px",
          }}
        >
          <i className="fa-solid fa-house" style={{ fontSize: "20px" }}></i>
          <span>Početna</span>
        </Link>

        <Link
          href="/svioglasi"
          className={`nav-item ${pathname === "/svioglasi" ? "active" : ""}`}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            color:
              pathname === "/svioglasi" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "11px",
          }}
        >
          <i className="fa-solid fa-list-ul" style={{ fontSize: "20px" }}></i>
          <span>Svi oglasi</span>
        </Link>

        {user ? (
          <Link
            href="/dodaj"
            className={`nav-item ${pathname === "/dodaj" ? "active" : ""}`}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textDecoration: "none",
              marginTop: "-20px",
            }}
          >
            <div
              style={{
                background: "var(--primary-orange)",
                width: "50px",
                height: "50px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 15px rgba(255, 87, 34, 0.4)",
                border: "4px solid #0a0a16",
              }}
            >
              <i
                className="fa-solid fa-plus"
                style={{ color: "white", fontSize: "20px" }}
              ></i>
            </div>
            <span
              style={{
                color:
                  pathname === "/dodaj" ? "var(--primary-orange)" : "#B0B0C0",
                fontSize: "11px",
                marginTop: "4px",
              }}
            >
              Dodaj
            </span>
          </Link>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              opacity: 0.3,
              marginTop: "-20px",
            }}
          >
            <div
              style={{
                background: "#B0B0C0",
                width: "50px",
                height: "50px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "4px solid #0a0a16",
              }}
            >
              <i
                className="fa-solid fa-plus"
                style={{ color: "white", fontSize: "20px" }}
              ></i>
            </div>
            <span style={{ fontSize: "11px", marginTop: "4px" }}>Dodaj</span>
          </div>
        )}

        <Link
          href="/poruke"
          className={`nav-item ${pathname === "/poruke" ? "active" : ""}`}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            color: pathname === "/poruke" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "11px",
          }}
        >
          <i
            className="fa-solid fa-comment-dots"
            style={{ fontSize: "20px" }}
          ></i>
          <span>Poruke</span>
        </Link>

        {user ? (
          <Link
            href="/profil"
            className={`nav-item ${pathname === "/profil" ? "active" : ""}`}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
              color:
                pathname === "/profil" ? "var(--primary-orange)" : "#B0B0C0",
              textDecoration: "none",
              fontSize: "11px",
            }}
          >
            <i className="fa-solid fa-user" style={{ fontSize: "20px" }}></i>
            <span>Profil</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              setIsModalOpen(true);
              setAuthTab("login");
            }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
              background: "transparent",
              border: "none",
              color: "#B0B0C0",
              fontSize: "11px",
            }}
          >
            <i
              className="fa-solid fa-right-to-bracket"
              style={{ fontSize: "20px" }}
            ></i>
            <span>Prijava</span>
          </button>
        )}
      </nav>

      {/* MODAL ZA PRIJAVU I REGISTRACIJU */}
      <div
        className={`modal-overlay ${isModalOpen ? "show" : ""}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setIsModalOpen(false);
        }}
      >
        <div className="modal-content">
          <button className="modal-close" onClick={() => setIsModalOpen(false)}>
            <i className="fa-solid fa-xmark"></i>
          </button>
          <div className="modal-header">
            <h2>Dobrodošli na StudentHub</h2>
            <p>Prijavi se ili napravi novi nalog.</p>
          </div>

          <div className="auth-tabs">
            <button
              className={`auth-tab ${authTab === "login" ? "active" : ""}`}
              onClick={() => setAuthTab("login")}
            >
              Prijava
            </button>
            <button
              className={`auth-tab ${authTab === "register" ? "active" : ""}`}
              onClick={() => setAuthTab("register")}
            >
              Registracija
            </button>
          </div>

          <form
            onSubmit={handleLogin}
            className={`auth-form ${authTab === "login" ? "active-form" : ""}`}
            style={{ display: authTab === "login" ? "block" : "none" }}
          >
            <div className="input-group">
              <label>Email adresa</label>
              <input
                type="email"
                name="login-email"
                placeholder="tvoj.email@student.ba"
                required
              />
            </div>
            <div className="input-group">
              <label>Lozinka</label>
              <input
                type="password"
                name="login-password"
                placeholder="••••••••"
                required
              />
            </div>
            <button type="submit" className="btn-submit">
              Prijavi se
            </button>
          </form>

          <form
            onSubmit={handleRegister}
            className={`auth-form ${authTab === "register" ? "active-form" : ""}`}
            style={{ display: authTab === "register" ? "block" : "none" }}
          >
            <div className="input-group">
              <label>Tip naloga</label>
              <select
                value={tipNaloga}
                onChange={(e) =>
                  setTipNaloga(e.target.value as "student" | "firma")
                }
                style={{
                  width: "100%",
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: "12px 15px",
                  borderRadius: "10px",
                  color: "white",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                <option value="student">Student</option>
                <option value="firma">Firma / Poslodavac</option>
              </select>
            </div>

            <div className="input-group">
              <label>{tipNaloga === "firma" ? "Naziv firme" : "Ime"}</label>
              <input
                type="text"
                name="reg-ime"
                placeholder={
                  tipNaloga === "firma" ? "npr. IT Firma d.o.o." : "Amina"
                }
                required
              />
            </div>

            {tipNaloga === "student" && (
              <>
                <div className="input-group">
                  <label>Prezime</label>
                  <input
                    type="text"
                    name="reg-prezime"
                    placeholder="Tadić"
                    required
                  />
                </div>
                <div className="input-group">
                  <label>Fakultet</label>
                  <select name="reg-fakultet" required defaultValue="">
                    <option value="" disabled>
                      Izaberi fakultet
                    </option>
                    {fakulteti.map((fakultet) => (
                      <option key={fakultet.id} value={fakultet.id}>
                        {fakultet.naziv}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="input-group">
                  <label>Godina studija</label>
                  <select name="reg-godina" required defaultValue="">
                    <option value="" disabled>
                      Izaberi godinu
                    </option>
                    <option value="1">1. godina</option>
                    <option value="2">2. godina</option>
                    <option value="3">3. godina</option>
                    <option value="4">4. godina</option>
                    <option value="5">Master</option>
                  </select>
                </div>
              </>
            )}

            {tipNaloga === "firma" && (
              <>
                <div className="input-group">
                  <label>PIB / ID broj</label>
                  <input
                    type="text"
                    name="reg-pib"
                    placeholder="npr. 123456789"
                    required
                  />
                </div>
                <div className="input-group">
                  <label>Adresa firme</label>
                  <input
                    type="text"
                    name="reg-adresa"
                    placeholder="npr. Zmaja od Bosne 5, Sarajevo"
                    required
                  />
                </div>
              </>
            )}

            <div className="input-group">
              <label>Email adresa</label>
              <input
                type="email"
                name="reg-email"
                placeholder="tvoj.email@student.ba"
                required
              />
            </div>
            <div className="input-group">
              <label>Grad</label>
              <input
                type="text"
                name="reg-grad"
                placeholder="npr. Sarajevo"
                required
              />
            </div>
            <div className="input-group">
              <label>Lozinka (min. 6 karaktera)</label>
              <input
                type="password"
                name="reg-password"
                placeholder="••••••••"
                minLength={6}
                required
              />
            </div>
            <button type="submit" className="btn-submit">
              Registruj se
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
