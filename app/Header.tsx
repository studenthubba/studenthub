"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "../lib/supabase";

export default function Header() {
  const pathname = usePathname();
  const supabase = createClient();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [tipNaloga, setTipNaloga] = useState<"student" | "firma">("student");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user || null);
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem("login-email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("login-password") as HTMLInputElement).value;

    const { error } = await supabase.auth.signInWithPassword({ email, password });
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
    const email = (form.elements.namedItem("reg-email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("reg-password") as HTMLInputElement).value;
    const ime = (form.elements.namedItem("reg-ime") as HTMLInputElement).value;
    const grad = (form.elements.namedItem("reg-grad") as HTMLInputElement).value;

    let prezime = null;
    let fakultet = null;
    let godina = null;
    let pib = null;
    let adresa = null;

    if (tipNaloga === "student") {
      prezime = (form.elements.namedItem("reg-prezime") as HTMLInputElement).value;
      fakultet = (form.elements.namedItem("reg-fakultet") as HTMLSelectElement).value;
      godina = (form.elements.namedItem("reg-godina") as HTMLSelectElement).value;
    } else {
      pib = (form.elements.namedItem("reg-pib") as HTMLInputElement).value;
      adresa = (form.elements.namedItem("reg-adresa") as HTMLInputElement).value;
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
        }
      }
    });

    if (error) {
      alert("Greška: " + error.message);
    } else {
      alert("Nalog uspješno napravljen! Provjerite email i kliknite na link za potvrdu, a zatim se prijavite.");
      setAuthTab("login");
    }
  };

  return (
    <>
      <nav className="top-nav">
        <div className="nav-container">
          <div className="logo-area">
            <div className="logo-icon"><i className="fa-solid fa-graduation-cap"></i></div>
            <div className="logo-text"><h1>StudentHub</h1></div>
          </div>
          <div className="nav-links">
            <Link href="/" className={pathname === "/" ? "active" : ""}>Početna</Link>
            <Link href="/stanovi" className={pathname === "/stanovi" ? "active" : ""}>Stanovi</Link>
            <Link href="/poslovi" className={pathname === "/poslovi" ? "active" : ""}>Poslovi</Link>
            <Link href="/skripte" className={pathname === "/skripte" ? "active" : ""}>Skripte</Link>
            <Link href="/cimeri" className={pathname === "/cimeri" ? "active" : ""}>Cimeri</Link>
            <Link href="/forum" className={pathname === "/forum" ? "active" : ""}>Forum</Link>
          </div>
          <div className="nav-actions">
            {!user ? (
              <>
                <button className="btn-login" onClick={() => { setIsModalOpen(true); setAuthTab("login"); }}>Prijava</button>
                <button className="btn-register" onClick={() => { setIsModalOpen(true); setAuthTab("register"); }}>Registracija</button>
              </>
            ) : (
              <>
                <Link href="/dodaj" className="btn-icon" title="Dodaj oglas">
                  <i className="fa-solid fa-plus"></i>
                </Link>
                <Link href="/korpa" className="btn-icon" title="Korpa" style={{ position: "relative" }}>
                  <i className="fa-solid fa-cart-shopping"></i>
                </Link>
                <Link href="/poruke" className="btn-icon" title="Poruke">
                  <i className="fa-solid fa-comment-dots"></i>
                </Link>
                <Link
                  href="/profil"
                  className="btn-icon"
                  title="Profil"
                  style={{ background: "linear-gradient(135deg, var(--gradient-start), var(--gradient-end))", color: "white" }}
                >
                  {user.user_metadata?.ime?.charAt(0) || "K"}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* MOBILNA DONJA NAVIGACIJA */}
      <nav className="mobile-bottom-nav" style={{ zIndex: 9999 }}>
        <Link href="/" className={`nav-item ${pathname === "/" ? "active" : ""}`}>
          <i className="fa-solid fa-house"></i>
          <span>Početna</span>
        </Link>
        <Link href="/stanovi" className={`nav-item ${pathname === "/stanovi" ? "active" : ""}`}>
          <i className="fa-solid fa-building"></i>
          <span>Stanovi</span>
        </Link>
        <Link href="/poslovi" className={`nav-item ${pathname === "/poslovi" ? "active" : ""}`}>
          <i className="fa-solid fa-briefcase"></i>
          <span>Poslovi</span>
        </Link>
        <Link href="/skripte" className={`nav-item ${pathname === "/skripte" ? "active" : ""}`}>
          <i className="fa-solid fa-book"></i>
          <span>Skripte</span>
        </Link>
        <Link href="/cimeri" className={`nav-item ${pathname === "/cimeri" ? "active" : ""}`}>
          <i className="fa-solid fa-users"></i>
          <span>Cimeri</span>
        </Link>
        <Link href="/forum" className={`nav-item ${pathname === "/forum" ? "active" : ""}`}>
          <i className="fa-solid fa-comments"></i>
          <span>Forum</span>
        </Link>

        {user ? (
          <>
            <Link href="/dodaj" className={`nav-item ${pathname === "/dodaj" ? "active" : ""}`}>
              <i className="fa-solid fa-plus"></i>
              <span>Dodaj</span>
            </Link>
            <Link href="/korpa" className={`nav-item ${pathname === "/korpa" ? "active" : ""}`}>
              <i className="fa-solid fa-cart-shopping"></i>
              <span>Korpa</span>
            </Link>
            <Link href="/poruke" className={`nav-item ${pathname === "/poruke" ? "active" : ""}`}>
              <i className="fa-solid fa-comment-dots"></i>
              <span>Poruke</span>
            </Link>
            <Link href="/profil" className={`nav-item ${pathname === "/profil" ? "active" : ""}`}>
              <i className="fa-solid fa-user"></i>
              <span>{user.user_metadata?.ime?.charAt(0) || "Profil"}</span>
            </Link>
          </>
        ) : (
          <button
            type="button"
            className="nav-item"
            style={{ background: "transparent", border: "none" }}
            onClick={() => {
              setIsModalOpen(true);
              setAuthTab("login");
            }}
          >
            <i className="fa-solid fa-right-to-bracket"></i>
            <span>Prijava</span>
          </button>
        )}
      </nav>

      {/* MODAL ZA PRIJAVU I REGISTRACIJU */}
      <div className={`modal-overlay ${isModalOpen ? "show" : ""}`} onClick={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}>
        <div className="modal-content">
          <button className="modal-close" onClick={() => setIsModalOpen(false)}><i className="fa-solid fa-xmark"></i></button>
          <div className="modal-header">
            <h2>Dobrodošli na StudentHub</h2>
            <p>Prijavi se ili napravi novi nalog.</p>
          </div>
          
          <div className="auth-tabs">
            <button className={`auth-tab ${authTab === "login" ? "active" : ""}`} onClick={() => setAuthTab("login")}>Prijava</button>
            <button className={`auth-tab ${authTab === "register" ? "active" : ""}`} onClick={() => setAuthTab("register")}>Registracija</button>
          </div>

          <form onSubmit={handleLogin} className={`auth-form ${authTab === "login" ? "active-form" : ""}`} style={{ display: authTab === "login" ? "block" : "none" }}>
            <div className="input-group">
              <label>Email adresa</label>
              <input type="email" name="login-email" placeholder="tvoj.email@student.ba" required />
            </div>
            <div className="input-group">
              <label>Lozinka</label>
              <input type="password" name="login-password" placeholder="••••••••" required />
            </div>
            <button type="submit" className="btn-submit">Prijavi se</button>
          </form>

          <form onSubmit={handleRegister} className={`auth-form ${authTab === "register" ? "active-form" : ""}`} style={{ display: authTab === "register" ? "block" : "none" }}>
            <div className="input-group">
              <label>Tip naloga</label>
              <select 
                value={tipNaloga} 
                onChange={(e) => setTipNaloga(e.target.value as "student" | "firma")}
                style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "12px 15px", borderRadius: "10px", color: "white", outline: "none", cursor: "pointer" }}
              >
                <option value="student">Student</option>
                <option value="firma">Firma / Poslodavac</option>
              </select>
            </div>

            <div className="input-group">
              <label>{tipNaloga === "firma" ? "Naziv firme" : "Ime"}</label>
              <input type="text" name="reg-ime" placeholder={tipNaloga === "firma" ? "npr. IT Firma d.o.o." : "Amina"} required />
            </div>

            {tipNaloga === "student" && (
              <>
                <div className="input-group">
                  <label>Prezime</label>
                  <input type="text" name="reg-prezime" placeholder="Tadić" required />
                </div>
                <div className="input-group">
                  <label>Fakultet</label>
                  <select name="reg-fakultet" required defaultValue="">
                    <option value="" disabled>Izaberi fakultet</option>
                    <option value="1">Elektrotehnički fakultet (ETF)</option>
                    <option value="2">Ekonomski fakultet</option>
                    <option value="3">Pravni fakultet</option>
                    <option value="4">Medicinski fakultet</option>
                  </select>
                </div>
                <div className="input-group">
                  <label>Godina studija</label>
                  <select name="reg-godina" required defaultValue="">
                    <option value="" disabled>Izaberi godinu</option>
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
                  <input type="text" name="reg-pib" placeholder="npr. 123456789" required />
                </div>
                <div className="input-group">
                  <label>Adresa firme</label>
                  <input type="text" name="reg-adresa" placeholder="npr. Zmaja od Bosne 5, Sarajevo" required />
                </div>
              </>
            )}

            <div className="input-group">
              <label>Email adresa</label>
              <input type="email" name="reg-email" placeholder="tvoj.email@student.ba" required />
            </div>
            <div className="input-group">
              <label>Lozinka (min. 6 karaktera)</label>
              <input type="password" name="reg-password" placeholder="••••••••" required minLength={6} />
            </div>
            <div className="input-group">
              <label>Grad</label>
              <input type="text" name="reg-grad" placeholder="Sarajevo" required />
            </div>
            <button type="submit" className="btn-submit">Napravi nalog</button>
          </form>
        </div>
      </div>
    </>
  );
}