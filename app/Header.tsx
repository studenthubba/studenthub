"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "../lib/supabase";
import {
  dohvatiNotifikacije,
  brojNeprocitanih,
  oznaciNotifikacijuProcitanom,
  oznaciSveNotifikacijeProcitanim,
  pretplatiSeNaNoveNotifikacije,
  type Notifikacija,
} from "../lib/notifikacije";
import EmptyState from "./components/EmptyState";
import Toast from "./components/Toast";

type UserRole = "student" | "firma" | "admin";

interface CartDropdownItem {
  id: string;
  oglas_id: number;
  naslov: string;
  opis: string;
  cijena: number;
  tip?: string;
}

export interface OpenAuthModalDetail {
  tab?: "login" | "register";
  message?: string;
  onClose?: () => void;
}

export const AUTH_MODAL_EVENT = "studenthub:open-auth-modal";

export function openAuthModal(detail?: OpenAuthModalDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<OpenAuthModalDetail>(AUTH_MODAL_EVENT, {
      detail: detail ?? {},
    }),
  );
}

const isValidRole = (role: unknown): role is UserRole =>
  role === "student" || role === "firma" || role === "admin";

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(null);
  const [tipNaloga, setTipNaloga] = useState<"student" | "firma">("student");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [punoIme, setPunoIme] = useState<string>("Korisnik");
  const [inicijal, setInicijal] = useState<string>("K");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [fakulteti, setFakulteti] = useState<any[]>([]);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartItems, setCartItems] = useState<CartDropdownItem[]>([]);
  const [notifikacije, setNotifikacije] = useState<Notifikacija[]>([]);
  const [korisnikId, setKorisnikId] = useState<number | null>(null);
  const [neprocitane, setNeprocitane] = useState(0);
  const [brojUKorpi, setBrojUKorpi] = useState(0);

  const cartRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const modalOnCloseRef = useRef<(() => void) | null>(null);
  const isModalOpenRef = useRef(false);
  const lastAuthEventRef = useRef<{ signature: string; at: number } | null>(null);

  const osvjeziBrojUKorpi = useCallback(
    async (ciljniKorisnikId?: number | null) => {
      const idZaUpit = ciljniKorisnikId !== undefined ? ciljniKorisnikId : korisnikId;
      if (idZaUpit === null) {
        setBrojUKorpi(0);
        return;
      }
      const { count, error } = await supabase
        .from("korpa_stavke")
        .select("id", { count: "exact", head: true })
        .eq("korisnik_id", idZaUpit);
      if (!error) setBrojUKorpi(count ?? 0);
    },
    [korisnikId, supabase],
  );

  const ucitajStavkeUKorpi = useCallback(async () => {
    if (korisnikId === null) {
      setCartItems([]);
      return;
    }
    setCartLoading(true);
    const { data, error } = await supabase
      .from("korpa_stavke")
      .select(`id, oglas_id, oglas:oglas_id (naslov, opis, cijena, tip)`)
      .eq("korisnik_id", korisnikId);
    setCartLoading(false);
    if (error || !data) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapped: CartDropdownItem[] = (data as any[]).map((row) => {
      const oglas = Array.isArray(row.oglas) ? row.oglas[0] : row.oglas;
      return {
        id: String(row.id),
        oglas_id: Number(row.oglas_id),
        naslov: oglas?.naslov || "Nepoznat oglas",
        opis: oglas?.opis || "",
        cijena: Number(oglas?.cijena ?? 0),
        tip: oglas?.tip,
      };
    });
    setCartItems(mapped);
    setBrojUKorpi(mapped.length);
  }, [korisnikId, supabase]);

  const toggleCartDropdown = useCallback(() => {
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    setCartOpen((prev) => {
      const next = !prev;
      if (next) void ucitajStavkeUKorpi();
      return next;
    });
  }, [ucitajStavkeUKorpi]);

  const handleRemoveCartItem = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("korpa_stavke").delete().eq("id", id);
      if (error) {
        setToast({ message: "Nije moguće ukloniti stavku iz korpe.", type: "error" });
        return;
      }
      setCartItems((prev) => prev.filter((item) => item.id !== id));
      await osvjeziBrojUKorpi(korisnikId);
      window.dispatchEvent(new Event("studenthub:korpa-updated"));
      setToast({ message: "Stavka je uklonjena iz korpe.", type: "info" });
    },
    [korisnikId, osvjeziBrojUKorpi, supabase],
  );

  useEffect(() => {
    if (korisnikId === null) {
      setBrojUKorpi(0);
      setCartItems([]);
      return;
    }
    let aktivan = true;
    void (async () => {
      const { count, error } = await supabase
        .from("korpa_stavke")
        .select("id", { count: "exact", head: true })
        .eq("korisnik_id", korisnikId);
      if (aktivan && !error) setBrojUKorpi(count ?? 0);
    })();

    const onKorpaUpdated = () => {
      void osvjeziBrojUKorpi(korisnikId);
      if (cartOpen) void ucitajStavkeUKorpi();
    };
    window.addEventListener("studenthub:korpa-updated", onKorpaUpdated);
    return () => {
      aktivan = false;
      window.removeEventListener("studenthub:korpa-updated", onKorpaUpdated);
    };
  }, [korisnikId, pathname, supabase, osvjeziBrojUKorpi, cartOpen, ucitajStavkeUKorpi]);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  useEffect(() => {
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    setCartOpen(false);
  }, [pathname]);

  const closeAuthModal = (triggerCallback = true) => {
    const callback = modalOnCloseRef.current;
    modalOnCloseRef.current = null;
    isModalOpenRef.current = false;
    setIsModalOpen(false);
    setAuthPromptMessage(null);
    if (triggerCallback && callback) callback();
  };

  useEffect(() => {
    const handleOpenAuthEvent = (event: Event) => {
      const detail = (event as CustomEvent<OpenAuthModalDetail>).detail;
      const nextTab = detail?.tab ?? "login";
      const nextMessage = detail?.message ?? null;
      const signature = `${nextTab}::${nextMessage ?? ""}`;
      const now = Date.now();
      if (
        isModalOpenRef.current ||
        (lastAuthEventRef.current &&
          lastAuthEventRef.current.signature === signature &&
          now - lastAuthEventRef.current.at < 350)
      ) {
        return;
      }
      lastAuthEventRef.current = { signature, at: now };
      modalOnCloseRef.current = detail?.onClose ?? null;
      setAuthTab(nextTab);
      setAuthPromptMessage(nextMessage);
      setMobileMenuOpen(false);
      isModalOpenRef.current = true;
      setIsModalOpen(true);
    };
    window.addEventListener(AUTH_MODAL_EVENT, handleOpenAuthEvent);
    return () => window.removeEventListener(AUTH_MODAL_EVENT, handleOpenAuthEvent);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (cartRef.current && !cartRef.current.contains(target)) setCartOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCartOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
        if (isModalOpenRef.current) closeAuthModal(true);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const postaviKorisnika = async (currentUser: {
      id: string;
      email?: string | null;
      user_metadata?: Record<string, unknown>;
    }) => {
      const metaIme =
        typeof currentUser.user_metadata?.ime === "string"
          ? currentUser.user_metadata.ime
          : "";
      const metaPrezime =
        typeof currentUser.user_metadata?.prezime === "string"
          ? currentUser.user_metadata.prezime
          : "";
      const fallbackIme =
        [metaIme, metaPrezime].filter(Boolean).join(" ") ||
        currentUser.email ||
        "Korisnik";
      const fallbackInicijal =
        metaIme.trim().charAt(0).toUpperCase() ||
        currentUser.email?.trim().charAt(0).toUpperCase() ||
        "K";

      setPunoIme(fallbackIme);
      setInicijal(fallbackInicijal);

      if (isValidRole(currentUser.user_metadata?.uloga)) {
        setUserRole(currentUser.user_metadata.uloga);
      }

      const { data: korisnik } = await supabase
        .from("korisnici")
        .select("id, ime, prezime, uloga, slika_url")
        .eq("auth_user_id", currentUser.id)
        .maybeSingle();

      if (isValidRole(korisnik?.uloga)) setUserRole(korisnik.uloga);
      if (korisnik?.id) setKorisnikId(korisnik.id);
      setPunoIme([korisnik?.ime, korisnik?.prezime].filter(Boolean).join(" ") || fallbackIme);
      setInicijal(korisnik?.ime?.trim().charAt(0).toUpperCase() || fallbackInicijal);
      setAvatarUrl(korisnik?.slika_url || null);
    };

    const resetKorisnika = () => {
      setUserRole(null);
      setKorisnikId(null);
      setBrojUKorpi(0);
      setCartItems([]);
      setCartOpen(false);
      setAvatarUrl(null);
      setPunoIme("Korisnik");
      setInicijal("K");
      setProfileMenuOpen(false);
      setNotifOpen(false);
      setMobileMenuOpen(false);
      setNotifikacije([]);
      setNeprocitane(0);
    };

    void (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUser = session?.user || null;
      setUser(currentUser);
      if (currentUser) await postaviKorisnika(currentUser);
      else resetKorisnika();

      const { data: fakultetiData } = await supabase
        .from("fakulteti")
        .select("*")
        .order("naziv", { ascending: true });
      if (fakultetiData) setFakulteti(fakultetiData);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user || null;
      setUser(currentUser);
      if (currentUser) void postaviKorisnika(currentUser);
      else resetKorisnika();
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (korisnikId === null) return;
    let aktivan = true;
    void (async () => {
      const [lista, broj] = await Promise.all([
        dohvatiNotifikacije(korisnikId),
        brojNeprocitanih(korisnikId),
      ]);
      if (aktivan) {
        setNotifikacije(lista);
        setNeprocitane(broj);
      }
    })();

    const channel = pretplatiSeNaNoveNotifikacije(
      korisnikId,
      (nova) => {
        setNotifikacije((prev) =>
          [nova, ...prev]
            .filter((item, idx, arr) => arr.findIndex((n) => n.id === item.id) === idx)
            .slice(0, 50),
        );
        if (!nova.procitano) setNeprocitane((prev) => prev + 1);
      },
      supabase,
    );

    return () => {
      aktivan = false;
      void supabase.removeChannel(channel);
    };
  }, [korisnikId, supabase]);

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setNotifOpen(false);
    setMobileMenuOpen(false);
    setCartOpen(false);
    await supabase.auth.signOut();
    setUser(null);
    setUserRole(null);
    setKorisnikId(null);
    setBrojUKorpi(0);
    setCartItems([]);
    setAvatarUrl(null);
    setToast({ message: "Uspješno ste odjavljeni.", type: "info" });
    router.push("/");
    router.refresh();
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem("login-email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("login-password") as HTMLInputElement).value;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setToast({ message: "Greška: " + error.message, type: "error" });
      return;
    }
    setToast({ message: "Uspješno ste prijavljeni!", type: "success" });
    closeAuthModal(false);
    router.refresh();
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem("reg-email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("reg-password") as HTMLInputElement).value;
    const ime = (form.elements.namedItem("reg-ime") as HTMLInputElement).value;
    const telefon =
      (form.elements.namedItem("reg-telefon") as HTMLInputElement)?.value.trim() || null;
    const grad = (form.elements.namedItem("reg-grad") as HTMLInputElement).value;

    const prezime =
      tipNaloga === "student"
        ? (form.elements.namedItem("reg-prezime") as HTMLInputElement).value
        : null;
    const fakultet =
      tipNaloga === "student"
        ? (form.elements.namedItem("reg-fakultet") as HTMLSelectElement).value
        : null;
    const godina =
      tipNaloga === "student"
        ? (form.elements.namedItem("reg-godina") as HTMLSelectElement).value
        : null;
    const pib =
      tipNaloga === "firma"
        ? (form.elements.namedItem("reg-pib") as HTMLInputElement).value
        : null;
    const adresa =
      tipNaloga === "firma"
        ? (form.elements.namedItem("reg-adresa") as HTMLInputElement).value
        : null;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          ime,
          prezime,
          telefon,
          fakultet_id: fakultet,
          godina_studija: godina,
          grad,
          uloga: tipNaloga,
          pib,
          adresa,
        },
      },
    });
    if (error) {
      setToast({ message: "Greška: " + error.message, type: "error" });
      return;
    }
    setToast({
      message: "Nalog uspješno napravljen! Provjerite email za potvrdu.",
      type: "success",
    });
    setAuthTab("login");
  };

  const oznaciKaoProcitano = async (id: number) => {
    const notif = notifikacije.find((n) => n.id === id);
    if (!notif) return;
    if (!notif.procitano) {
      await oznaciNotifikacijuProcitanom(id);
      setNotifikacije((prev) =>
        prev.map((n) => (n.id === id ? { ...n, procitano: true } : n)),
      );
      setNeprocitane((prev) => Math.max(0, prev - 1));
    }
    setNotifOpen(false);
    setMobileMenuOpen(false);
    if (notif.target_url) router.push(notif.target_url);
  };

  const oznaciSveProcitano = async () => {
    if (korisnikId === null || neprocitane === 0) return;
    await oznaciSveNotifikacijeProcitanim(korisnikId);
    setNotifikacije((prev) => prev.map((n) => ({ ...n, procitano: true })));
    setNeprocitane(0);
  };

  const formatirajVrijeme = (datum: string) => {
    const d = new Date(datum);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}. ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const getIkonica = (naslov: string) => {
    const n = naslov.toLowerCase();
    if (n.includes("poruk")) return { ikona: "fa-comment", boja: "#2575fc", bg: "rgba(37,117,252,0.16)" };
    if (n.includes("verifik")) return { ikona: "fa-check", boja: "#2ECC71", bg: "rgba(46,204,113,0.16)" };
    if (n.includes("forum") || n.includes("tem")) return { ikona: "fa-comments", boja: "#ff6b35", bg: "rgba(255,107,53,0.16)" };
    if (n.includes("oglas") || n.includes("stan")) return { ikona: "fa-house", boja: "#9b59b6", bg: "rgba(155,89,182,0.16)" };
    return { ikona: "fa-bell", boja: "#FFB020", bg: "rgba(255,176,32,0.16)" };
  };

  const ukupnoKorpa = cartItems.reduce((sum, item) => sum + item.cijena, 0);

  const navLinks = [
    { href: "/", label: "Početna", icon: "fa-house" },
    { href: "/svioglasi", label: "Svi oglasi", icon: "fa-list-ul" },
    { href: "/kolege", label: "Kolege", icon: "fa-user-group" },
    ...(userRole !== "firma" ? [{ href: "/cimeri", label: "Cimeri", icon: "fa-people-roof" }] : []),
    { href: "/forum", label: "Forum", icon: "fa-comments" },
  ];

  return (
    <>
      <style jsx>{`
        @keyframes notifPop {
          from { opacity: 0; transform: translateY(-8px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .mobile-hamburger-btn {
          display: none;
          width: 42px;
          height: 42px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: #ffffff;
          font-size: 18px;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        @media (max-width: 767px) {
          .nav-links, .desktop-nav-actions { display: none !important; }
          .mobile-hamburger-btn { display: inline-flex !important; }
        }
        @media (min-width: 768px) {
          .mobile-drawer-backdrop, .mobile-drawer, .mobile-hamburger-btn { display: none !important; }
        }
        .cart-btn.open, .notif-bell-btn.open {
          background: rgba(255, 87, 34, 0.16) !important;
          border-color: rgba(255, 87, 34, 0.45) !important;
          color: #ff7a4d !important;
        }
        .cart-dropdown, .notif-dropdown {
          position: absolute;
          top: 52px;
          right: 0;
          width: 340px;
          max-width: calc(100vw - 24px);
          background: rgba(16, 16, 34, 0.92);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 18px;
          box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
          z-index: 2000;
          overflow: hidden;
          animation: notifPop 0.18s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .cart-dropdown-header, .notif-header {
          padding: 13px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .cart-dropdown-list, .notif-list {
          max-height: 290px;
          overflow-y: auto;
          padding: 8px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .cart-dropdown-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }
        .cart-dropdown-remove {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          border: 1px solid rgba(255, 90, 79, 0.35);
          background: rgba(255, 59, 48, 0.14);
          color: #ff6b6b;
          cursor: pointer;
          flex-shrink: 0;
        }
        .cart-dropdown-footer {
          padding: 12px 16px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .notif-item {
          width: 100%;
          text-align: left;
          border: none;
          padding: 12px;
          display: flex;
          gap: 10px;
          cursor: pointer;
          background: transparent;
          border-radius: 12px;
        }
        .notif-item.unread { background: rgba(255, 87, 34, 0.1); }
        .notif-icon-box {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .notif-unread-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #ff5722;
          flex-shrink: 0;
          margin-top: 6px;
        }
      `}</style>

      <style jsx global>{`
        .cart-dropdown a.cart-dropdown-cta,
        .cart-dropdown a.cart-dropdown-cta:visited,
        .cart-dropdown a.cart-dropdown-cta:hover,
        .cart-dropdown a.cart-dropdown-cta:active {
          padding: 8px 14px;
          border-radius: 10px;
          background: linear-gradient(135deg, #ff5722, #ff8a50);
          color: #ffffff !important;
          text-decoration: none !important;
          font-size: 12.5px;
          font-weight: 700;
          white-space: nowrap;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
      `}</style>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      <nav
        className="top-nav"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          zIndex: 9990,
          backdropFilter: "blur(22px) saturate(135%)",
          WebkitBackdropFilter: "blur(22px) saturate(135%)",
          background: "rgba(14, 14, 30, 0.58)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
        }}
      >
        <div className="nav-container">
          <Link href="/" className="logo-area" style={{ textDecoration: "none", color: "inherit" }}>
            <div className="logo-icon"><i className="fa-solid fa-graduation-cap" /></div>
            <div className="logo-text"><h1>StudentHub</h1></div>
          </Link>

          <div className="nav-links">
            {navLinks.map((item) => (
              <Link key={item.href} href={item.href} className={pathname === item.href ? "active" : ""}>
                {item.label}
              </Link>
            ))}
          </div>

          <div className="nav-actions desktop-nav-actions">
            {!user ? (
              <>
                <button
                  type="button"
                  className="btn-login"
                  onClick={() => { setAuthPromptMessage(null); setAuthTab("login"); setIsModalOpen(true); }}
                >
                  Prijava
                </button>
                <button
                  type="button"
                  className="btn-register"
                  onClick={() => { setAuthPromptMessage(null); setAuthTab("register"); setIsModalOpen(true); }}
                >
                  Registracija
                </button>
              </>
            ) : (
              <>
                {userRole === "admin" && (
                  <Link href="/admin" title="Admin panel" style={{ padding: "8px 14px", borderRadius: "10px", color: "#FFD700", textDecoration: "none", fontWeight: 700, fontSize: "13px" }}>
                    Admin
                  </Link>
                )}
                <Link href="/dodaj" className="btn-icon" title="Dodaj oglas"><i className="fa-solid fa-plus" /></Link>

                <div ref={cartRef} style={{ position: "relative" }}>
                  <button
                    type="button"
                    onClick={toggleCartDropdown}
                    className={`btn-icon cart-btn ${cartOpen ? "open" : ""}`}
                    title="Korpa"
                    aria-label="Korpa"
                    style={{ position: "relative" }}
                  >
                    <i className="fa-solid fa-cart-shopping" />
                    <span style={{ position: "absolute", top: "-4px", right: "-4px", background: "#ff5722", color: "#fff", fontSize: "10px", fontWeight: 700, borderRadius: "999px", minWidth: "17px", height: "17px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {brojUKorpi}
                    </span>
                  </button>

                  {cartOpen && (
                    <div className="cart-dropdown" role="menu">
                      <div className="cart-dropdown-header">
                        <h4 style={{ margin: 0, fontSize: "14px", color: "#fff" }}>Korpa ({brojUKorpi})</h4>
                        <Link href="/korpa" onClick={() => setCartOpen(false)} style={{ fontSize: "11.5px", color: "#ff8c66", textDecoration: "none" }}>
                          Otvori stranicu
                        </Link>
                      </div>
                      <div className="cart-dropdown-list">
                        {cartLoading ? (
                          <div style={{ padding: "16px", textAlign: "center", color: "#b0b0c0", fontSize: "12.5px" }}>Učitavanje...</div>
                        ) : cartItems.length === 0 ? (
                          <div style={{ padding: "18px 12px", textAlign: "center", color: "#b0b0c0", fontSize: "12.5px" }}>Korpa je prazna.</div>
                        ) : (
                          cartItems.map((item) => (
                            <div key={item.id} className="cart-dropdown-item">
                              <div style={{ minWidth: 0 }}>
                                <div style={{ color: "#fff", fontSize: "13px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.naslov}</div>
                                <div style={{ color: "#ff8a65", fontSize: "11.5px" }}>{item.cijena.toFixed(2)} KM</div>
                              </div>
                              <button type="button" onClick={() => void handleRemoveCartItem(item.id)} className="cart-dropdown-remove" aria-label={`Ukloni ${item.naslov}`}>
                                <i className="fa-solid fa-trash" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="cart-dropdown-footer">
                        <div>
                          <div style={{ fontSize: "11px", color: "#b0b0c0" }}>Ukupno</div>
                          <div style={{ fontSize: "14px", fontWeight: 700, color: "#fff" }}>{ukupnoKorpa.toFixed(2)} KM</div>
                        </div>
                        <Link href="/korpa" onClick={() => setCartOpen(false)} className="cart-dropdown-cta">
                          Idi na plaćanje
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <Link href="/poruke" className="btn-icon" title="Poruke"><i className="fa-solid fa-comment-dots" /></Link>

                <div ref={notifRef} style={{ position: "relative" }}>
                  <button
                    type="button"
                    onClick={() => { setNotifOpen((p) => !p); setCartOpen(false); setProfileMenuOpen(false); }}
                    className={`btn-icon notif-bell-btn ${notifOpen ? "open" : ""}`}
                    title="Notifikacije"
                    style={{ position: "relative" }}
                  >
                    <i className="fa-solid fa-bell" />
                    {neprocitane > 0 && (
                      <span style={{ position: "absolute", top: "-4px", right: "-4px", background: "#FF3B30", color: "#fff", fontSize: "10px", fontWeight: 700, borderRadius: "50%", width: "18px", height: "18px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {neprocitane > 9 ? "9+" : neprocitane}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="notif-dropdown" role="menu">
                      <div className="notif-header">
                        <h4 style={{ margin: 0, fontSize: "14px", color: "#fff" }}>Notifikacije</h4>
                        {neprocitane > 0 && (
                          <button type="button" onClick={() => void oznaciSveProcitano()} style={{ background: "none", border: "none", color: "#ffb088", cursor: "pointer", fontSize: "12px" }}>
                            Označi sve
                          </button>
                        )}
                      </div>
                      <div className="notif-list">
                        {notifikacije.length === 0 ? (
                          <EmptyState icon="fa-bell-slash" title="Nema novih notifikacija" description="Ovdje će se pojaviti poruke i objave." />
                        ) : (
                          notifikacije.map((n) => {
                            const meta = getIkonica(n.naslov);
                            return (
                              <button key={n.id} type="button" onClick={() => void oznaciKaoProcitano(n.id)} className={`notif-item ${!n.procitano ? "unread" : ""}`}>
                                <div className="notif-icon-box" style={{ background: meta.bg, color: meta.boja }}>
                                  <i className={`fa-solid ${meta.ikona}`} />
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: "13px", fontWeight: !n.procitano ? 700 : 600, color: "#fff" }}>{n.naslov}</div>
                                  <div style={{ fontSize: "12px", color: "#b0b0c0" }}>{n.sadrzaj}</div>
                                  {n.kreirano_u && <div style={{ fontSize: "11px", color: "#8e8ea8", marginTop: "2px" }}>{formatirajVrijeme(n.kreirano_u)}</div>}
                                </div>
                                {!n.procitano && <span className="notif-unread-dot" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div ref={profileRef} style={{ position: "relative" }}>
                  <button
                    type="button"
                    onClick={() => { setProfileMenuOpen((p) => !p); setCartOpen(false); setNotifOpen(false); }}
                    className="btn-icon"
                    title="Profil"
                    style={{ overflow: "hidden", padding: avatarUrl ? 0 : undefined }}
                  >
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarUrl} alt="Profil" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
                    ) : inicijal}
                  </button>
                  {profileMenuOpen && (
                    <div className="cart-dropdown" style={{ width: "220px", padding: "6px" }} role="menu">
                      <div style={{ padding: "8px 10px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                        <div style={{ color: "#fff", fontSize: "13px", fontWeight: 700 }}>{punoIme}</div>
                        {user?.email && <div style={{ color: "#b0b0c0", fontSize: "11px" }}>{user.email}</div>}
                      </div>
                      <Link href="/profil" onClick={() => setProfileMenuOpen(false)} style={{ display: "block", padding: "9px 10px", color: "#fff", textDecoration: "none", fontSize: "13px" }}>
                        Moj profil
                      </Link>
                      <button type="button" onClick={() => void handleLogout()} style={{ width: "100%", textAlign: "left", padding: "9px 10px", background: "none", border: "none", color: "#ff5a4f", cursor: "pointer", fontSize: "13px" }}>
                        Odjavi se
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <button type="button" className="mobile-hamburger-btn" aria-label="Meni" onClick={() => setMobileMenuOpen((p) => !p)}>
            <i className={`fa-solid ${mobileMenuOpen ? "fa-xmark" : "fa-bars"}`} />
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <aside ref={mobileDrawerRef} style={{ position: "fixed", top: 0, right: 0, width: "290px", height: "100dvh", background: "#0e0e1e", zIndex: 10020, padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "#fff", fontWeight: 700 }}>StudentHub</span>
            <button type="button" onClick={() => setMobileMenuOpen(false)} style={{ background: "none", border: "none", color: "#fff", fontSize: "18px", cursor: "pointer" }}>
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
          {navLinks.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} style={{ color: "#fff", textDecoration: "none", padding: "10px" }}>
              {item.label}
            </Link>
          ))}
          {user && (
            <>
              <Link href="/korpa" onClick={() => setMobileMenuOpen(false)} style={{ color: "#fff", textDecoration: "none", padding: "10px" }}>
                Korpa ({brojUKorpi})
              </Link>
              <Link href="/profil" onClick={() => setMobileMenuOpen(false)} style={{ color: "#fff", textDecoration: "none", padding: "10px" }}>
                Moj profil
              </Link>
              <button type="button" onClick={() => void handleLogout()} style={{ textAlign: "left", padding: "10px", background: "none", border: "none", color: "#ff6b6b", cursor: "pointer" }}>
                Odjavi se
              </button>
            </>
          )}
        </aside>
      )}

      {isModalOpen && (
        <div className="modal-overlay show" onClick={(e) => { if (e.target === e.currentTarget) closeAuthModal(true); }}>
          <div className="modal-content">
            <button type="button" className="modal-close" onClick={() => closeAuthModal(true)}><i className="fa-solid fa-xmark" /></button>
            <div className="modal-header">
              <h2>Dobrodošli na StudentHub</h2>
              <p>Prijavi se ili napravi novi nalog.</p>
            </div>
            {authPromptMessage && <div style={{ marginBottom: "12px", color: "#ffd6c7", fontSize: "13px" }}>{authPromptMessage}</div>}
            <div className="auth-tabs">
              <button type="button" className={`auth-tab ${authTab === "login" ? "active" : ""}`} onClick={() => setAuthTab("login")}>Prijava</button>
              <button type="button" className={`auth-tab ${authTab === "register" ? "active" : ""}`} onClick={() => setAuthTab("register")}>Registracija</button>
            </div>

            {authTab === "login" ? (
              <form onSubmit={(e) => void handleLogin(e)} className="auth-form active-form">
                <div className="input-group">
                  <label>Email adresa</label>
                  <input type="email" name="login-email" required />
                </div>
                <div className="input-group">
                  <label>Lozinka</label>
                  <input type="password" name="login-password" required />
                </div>
                <button type="submit" className="btn-submit">Prijavi se</button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleRegister(e)} className="auth-form active-form">
                <div className="input-group">
                  <label>Tip naloga</label>
                  <select value={tipNaloga} onChange={(e) => setTipNaloga(e.target.value as "student" | "firma")}>
                    <option value="student">Student</option>
                    <option value="firma">Firma / Poslodavac</option>
                  </select>
                </div>
                <div className="input-group">
                  <label>{tipNaloga === "firma" ? "Naziv firme" : "Ime"}</label>
                  <input type="text" name="reg-ime" required />
                </div>
                {tipNaloga === "student" ? (
                  <>
                    <div className="input-group"><label>Prezime</label><input type="text" name="reg-prezime" required /></div>
                    <div className="input-group">
                      <label>Fakultet</label>
                      <select name="reg-fakultet" required defaultValue="">
                        <option value="" disabled>Izaberi fakultet</option>
                        {fakulteti.map((f) => <option key={f.id} value={f.id}>{f.naziv}</option>)}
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
                ) : (
                  <>
                    <div className="input-group"><label>PIB / ID broj</label><input type="text" name="reg-pib" required /></div>
                    <div className="input-group"><label>Adresa firme</label><input type="text" name="reg-adresa" required /></div>
                  </>
                )}
                <div className="input-group"><label>Broj telefona</label><input type="tel" name="reg-telefon" /></div>
                <div className="input-group"><label>Email adresa</label><input type="email" name="reg-email" required /></div>
                <div className="input-group"><label>Grad</label><input type="text" name="reg-grad" required /></div>
                <div className="input-group"><label>Lozinka (min. 6 karaktera)</label><input type="password" name="reg-password" minLength={6} required /></div>
                <button type="submit" className="btn-submit">Registruj se</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}