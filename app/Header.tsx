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

  const osigurajProfilKorisnika = async (
    authUser: {
      id: string;
      email?: string | null;
      user_metadata?: Record<string, unknown>;
    },
    fallbackPodaci?: {
      ime?: string | null;
      prezime?: string | null;
      telefon?: string | null;
      fakultet_id?: string | number | null;
      godina_studija?: string | number | null;
      grad?: string | null;
      uloga?: "student" | "firma" | "admin" | null;
      pib?: string | null;
      adresa?: string | null;
    },
  ) => {
    const meta = authUser.user_metadata ?? {};
    const telefonVrijednost =
      (
        fallbackPodaci?.telefon ??
        (typeof meta.telefon === "string" ? meta.telefon : "") ??
        ""
      ).trim() || null;

    const { data: postojeci, error: selectError } = await supabase
      .from("korisnici")
      .select("id, telefon")
      .eq("auth_user_id", authUser.id)
      .maybeSingle();

    if (selectError) {
      return;
    }

    if (postojeci) {
      if (telefonVrijednost && !postojeci.telefon) {
        await supabase
          .from("korisnici")
          .update({ telefon: telefonVrijednost })
          .eq("id", postojeci.id);
      }
      return;
    }

    const imeRaw =
      fallbackPodaci?.ime ?? (typeof meta.ime === "string" ? meta.ime : "");
    const imeVrijednost = imeRaw.trim() || "Korisnik";

    const prezimeRaw =
      fallbackPodaci?.prezime ??
      (typeof meta.prezime === "string" ? meta.prezime : "");
    const prezimeVrijednost = prezimeRaw.trim() || "";

    const rawUloga = fallbackPodaci?.uloga ?? meta.uloga;
    const ulogaVrijednost: UserRole = isValidRole(rawUloga)
      ? rawUloga
      : "student";

    const rawFakultet = fallbackPodaci?.fakultet_id ?? meta.fakultet_id;
    const fakultetId =
      rawFakultet !== null &&
      rawFakultet !== undefined &&
      String(rawFakultet).trim() !== ""
        ? Number(rawFakultet)
        : null;

    const rawGodina = fallbackPodaci?.godina_studija ?? meta.godina_studija;
    const godinaStudija =
      rawGodina !== null &&
      rawGodina !== undefined &&
      String(rawGodina).trim() !== ""
        ? Number(rawGodina)
        : null;

    const gradRaw =
      fallbackPodaci?.grad ?? (typeof meta.grad === "string" ? meta.grad : "");
    const gradVrijednost = gradRaw.trim() || null;

    const pibRaw =
      fallbackPodaci?.pib ?? (typeof meta.pib === "string" ? meta.pib : "");
    const pibVrijednost = pibRaw.trim() || null;

    const adresaRaw =
      fallbackPodaci?.adresa ??
      (typeof meta.adresa === "string" ? meta.adresa : "");
    const adresaVrijednost = adresaRaw.trim() || null;

    await supabase.from("korisnici").insert({
      auth_user_id: authUser.id,
      email: authUser.email ?? "",
      lozinka_hash: "supabase_auth",
      ime: imeVrijednost,
      prezime: prezimeVrijednost,
      telefon: telefonVrijednost,
      fakultet_id: Number.isNaN(fakultetId) ? null : fakultetId,
      godina_studija: Number.isNaN(godinaStudija) ? null : godinaStudija,
      grad: gradVrijednost,
      uloga: ulogaVrijednost,
      pib: pibVrijednost,
      adresa: adresaVrijednost,
    });
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(
    null,
  );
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

  // --- STANJA ZA PROFILNI MENI, NOTIFIKACIJE I MOBILNI HAMBURGER MENI ---
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifikacije, setNotifikacije] = useState<Notifikacija[]>([]);
  const [korisnikId, setKorisnikId] = useState<number | null>(null);
  const [neprocitane, setNeprocitane] = useState(0);
  const [brojUKorpi, setBrojUKorpi] = useState(0);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const modalOnCloseRef = useRef<(() => void) | null>(null);
  const isModalOpenRef = useRef(false);
  const lastAuthEventRef = useRef<{ signature: string; at: number } | null>(
    null,
  );

  const osvjeziBrojUKorpi = useCallback(
    async (ciljniKorisnikId?: number | null) => {
      const idZaUpit =
        ciljniKorisnikId !== undefined ? ciljniKorisnikId : korisnikId;
      if (idZaUpit === null) {
        setBrojUKorpi(0);
        return;
      }

      const { count, error } = await supabase
        .from("korpa_stavke")
        .select("id", { count: "exact", head: true })
        .eq("korisnik_id", idZaUpit);

      if (error) {
        return;
      }

      setBrojUKorpi(count ?? 0);
    },
    [korisnikId, supabase],
  );

  useEffect(() => {
    if (korisnikId === null) {
      setBrojUKorpi(0);
      return;
    }

    let aktivan = true;

    const ucitajKorpu = async () => {
      const { count, error } = await supabase
        .from("korpa_stavke")
        .select("id", { count: "exact", head: true })
        .eq("korisnik_id", korisnikId);

      if (!aktivan || error) return;

      setBrojUKorpi(count ?? 0);
    };

    void ucitajKorpu();

    const handleKorpaEvent = () => {
      void osvjeziBrojUKorpi(korisnikId);
    };
    window.addEventListener("studenthub:korpa-updated", handleKorpaEvent);

    return () => {
      aktivan = false;
      window.removeEventListener("studenthub:korpa-updated", handleKorpaEvent);
    };
  }, [korisnikId, pathname, supabase, osvjeziBrojUKorpi]);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  useEffect(() => {
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  const closeAuthModal = (triggerCallback = true) => {
    const callback = modalOnCloseRef.current;
    modalOnCloseRef.current = null;
    isModalOpenRef.current = false;
    setIsModalOpen(false);
    setAuthPromptMessage(null);

    if (triggerCallback && callback) {
      callback();
    }
  };

  useEffect(() => {
    const handleOpenAuthEvent = (event: Event) => {
      const customEvent = event as CustomEvent<OpenAuthModalDetail>;
      const detail = customEvent.detail;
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
    return () => {
      window.removeEventListener(AUTH_MODAL_EVENT, handleOpenAuthEvent);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
        if (isModalOpenRef.current) {
          closeAuthModal(true);
        }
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
    const postaviPodatkeKorisnika = async (currentUser: {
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

      await osigurajProfilKorisnika(currentUser);

      const metaRole = currentUser.user_metadata?.uloga;
      if (isValidRole(metaRole)) {
        setUserRole(metaRole);
      }

      const { data: korisnik } = await supabase
        .from("korisnici")
        .select("id, ime, prezime, uloga, slika_url")
        .eq("auth_user_id", currentUser.id)
        .maybeSingle();

      if (isValidRole(korisnik?.uloga)) {
        setUserRole(korisnik.uloga);
      }

      if (korisnik?.id) {
        setKorisnikId(korisnik.id);
      }

      const imeKorisnika =
        [korisnik?.ime, korisnik?.prezime].filter(Boolean).join(" ") ||
        fallbackIme;
      setPunoIme(imeKorisnika);
      setInicijal(
        korisnik?.ime?.trim().charAt(0).toUpperCase() || fallbackInicijal,
      );
      setAvatarUrl(korisnik?.slika_url || null);
    };

    const resetujStanjeKorisnika = () => {
      setUserRole(null);
      setKorisnikId(null);
      setBrojUKorpi(0);
      setAvatarUrl(null);
      setPunoIme("Korisnik");
      setInicijal("K");
      setProfileMenuOpen(false);
      setNotifOpen(false);
      setMobileMenuOpen(false);
      setNotifikacije([]);
      setNeprocitane(0);
    };

    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        setKorisnikId(null);
        await postaviPodatkeKorisnika(currentUser);
      } else {
        resetujStanjeKorisnika();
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
        void postaviPodatkeKorisnika(currentUser);
      } else {
        resetujStanjeKorisnika();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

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

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setNotifOpen(false);
    setMobileMenuOpen(false);
    await supabase.auth.signOut();
    setUser(null);
    setUserRole(null);
    setKorisnikId(null);
    setBrojUKorpi(0);
    setAvatarUrl(null);
    setToast({
      message: "Uspješno ste odjavljeni.",
      type: "info",
    });
    router.push("/");
    router.refresh();
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem("login-email") as HTMLInputElement)
      .value;
    const password = (
      form.elements.namedItem("login-password") as HTMLInputElement
    ).value;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setToast({
        message: "Greška: " + error.message,
        type: "error",
      });
    } else {
      if (data.user) {
        await osigurajProfilKorisnika(data.user);
      }

      setToast({
        message: "Uspješno ste prijavljeni!",
        type: "success",
      });
      closeAuthModal(false);
      setTimeout(() => {
        window.location.reload();
      }, 900);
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
    const telefon =
      (
        form.elements.namedItem("reg-telefon") as HTMLInputElement
      )?.value.trim() || null;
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

    const { data: signUpData, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          ime: ime,
          prezime: prezime,
          telefon: telefon,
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
      setToast({
        message: "Greška: " + error.message,
        type: "error",
      });
    } else {
      if (signUpData.session?.user) {
        await osigurajProfilKorisnika(signUpData.session.user, {
          ime,
          prezime,
          telefon,
          fakultet_id: fakultet,
          godina_studija: godina,
          grad,
          uloga: tipNaloga,
          pib,
          adresa,
        });
      }

      setToast({
        message:
          "Nalog uspješno napravljen! Provjerite email i kliknite na link za potvrdu, a zatim se prijavite.",
        type: "success",
      });
      setAuthTab("login");
    }
  };

  const oznaciKaoProcitano = async (id: number) => {
    const notifikacija = notifikacije.find((n) => n.id === id);

    if (!notifikacija) return;

    if (!notifikacija.procitano) {
      await oznaciNotifikacijuProcitanom(id);

      setNotifikacije((prev) =>
        prev.map((n) => (n.id === id ? { ...n, procitano: true } : n)),
      );
      setNeprocitane((prev) => Math.max(0, prev - 1));
    }

    setNotifOpen(false);
    setMobileMenuOpen(false);

    if (notifikacija.target_url) {
      router.push(notifikacija.target_url);
    }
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
    const dan = String(d.getDate()).padStart(2, "0");
    const mjesec = String(d.getMonth() + 1).padStart(2, "0");
    const godina = d.getFullYear();
    const sati = String(d.getHours()).padStart(2, "0");
    const minute = String(d.getMinutes()).padStart(2, "0");
    return `${dan}.${mjesec}.${godina}. ${sati}:${minute}`;
  };

  const getIkonica = (naslov: string) => {
    const n = naslov.toLowerCase();
    if (n.includes("poruk"))
      return {
        ikona: "fa-comment",
        boja: "#2575fc",
        bg: "rgba(37, 117, 252, 0.16)",
      };
    if (n.includes("verifik"))
      return {
        ikona: "fa-check",
        boja: "#2ECC71",
        bg: "rgba(46, 204, 113, 0.16)",
      };
    if (n.includes("forum") || n.includes("tem"))
      return {
        ikona: "fa-comments",
        boja: "#ff6b35",
        bg: "rgba(255, 107, 53, 0.16)",
      };
    if (n.includes("oglas") || n.includes("stan"))
      return {
        ikona: "fa-house",
        boja: "#9b59b6",
        bg: "rgba(155, 89, 182, 0.16)",
      };
    return {
      ikona: "fa-bell",
      boja: "#FFB020",
      bg: "rgba(255, 176, 32, 0.16)",
    };
  };

  const navLinks = [
    { href: "/", label: "Početna", icon: "fa-house" },
    { href: "/svioglasi", label: "Svi oglasi", icon: "fa-list-ul" },
    { href: "/kolege", label: "Kolege", icon: "fa-user-group" },
    ...(userRole !== "firma"
      ? [{ href: "/cimeri", label: "Cimeri", icon: "fa-people-roof" }]
      : []),
    { href: "/forum", label: "Forum", icon: "fa-comments" },
  ];

  return (
    <>
      <style jsx>{`
        @keyframes notifPop {
          from {
            opacity: 0;
            transform: translateY(-8px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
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
          flex-shrink: 0;
          transition: all 0.18s ease;
        }

        .mobile-hamburger-btn:hover,
        .mobile-hamburger-btn.open {
          background: rgba(255, 87, 34, 0.2);
          border-color: rgba(255, 87, 34, 0.48);
          color: #ff8a65;
        }

        @media (max-width: 767px) {
          .nav-links,
          .desktop-nav-actions {
            display: none !important;
          }

          .mobile-hamburger-btn {
            display: inline-flex !important;
          }
        }

        @media (min-width: 768px) {
          .mobile-drawer-backdrop,
          .mobile-drawer,
          .mobile-hamburger-btn {
            display: none !important;
          }
        }

        .auth-prompt-banner {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 14px;
          margin-bottom: 16px;
          border-radius: 12px;
          background: rgba(255, 87, 34, 0.14);
          border: 1px solid rgba(255, 87, 34, 0.42);
          color: #ffd6c7;
          font-size: 13px;
          line-height: 1.45;
          text-align: left;
        }

        .auth-prompt-banner i {
          color: var(--primary-orange, #ff5722);
          font-size: 15px;
          flex-shrink: 0;
        }

        .notif-bell-btn.open {
          background: rgba(255, 87, 34, 0.16) !important;
          border-color: rgba(255, 87, 34, 0.45) !important;
          color: #ff7a4d !important;
        }

        .notif-dropdown {
          position: absolute;
          top: 52px;
          right: 0;
          width: 360px;
          max-width: calc(100vw - 24px);
          background: rgba(16, 16, 34, 0.86);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 20px;
          box-shadow:
            0 24px 60px rgba(0, 0, 0, 0.55),
            0 0 0 1px rgba(255, 87, 34, 0.08);
          z-index: 2000;
          overflow: hidden;
          animation: notifPop 0.18s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .notif-header {
          padding: 15px 18px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.02);
        }

        .notif-title-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .notif-title {
          color: #ffffff;
          font-size: 14.5px;
          font-weight: 700;
          margin: 0;
          letter-spacing: -0.01em;
        }

        .notif-count-pill {
          font-size: 11px;
          font-weight: 700;
          color: #ff8c66;
          background: rgba(255, 87, 34, 0.15);
          border: 1px solid rgba(255, 87, 34, 0.3);
          padding: 2px 8px;
          border-radius: 999px;
        }

        .notif-mark-all {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.09);
          color: #ffb088;
          font-size: 11.5px;
          font-weight: 600;
          padding: 5px 10px;
          border-radius: 999px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: all 0.16s ease;
        }

        .notif-mark-all:hover {
          background: rgba(255, 87, 34, 0.16);
          border-color: rgba(255, 87, 34, 0.35);
          color: #ffffff;
        }

        .notif-list {
          max-height: 360px;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
        }

        .notif-list::-webkit-scrollbar {
          width: 5px;
        }

        .notif-list::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.16);
          border-radius: 999px;
        }

        .notif-item {
          width: 100%;
          text-align: left;
          border: none;
          padding: 13px 16px;
          display: flex;
          gap: 12px;
          align-items: flex-start;
          cursor: pointer;
          background: transparent;
          border-bottom: 1px solid rgba(255, 255, 255, 0.04);
          transition:
            background 0.16s ease,
            transform 0.16s ease;
        }

        .notif-item:last-child {
          border-bottom: none;
        }

        .notif-item.unread {
          background: linear-gradient(
            90deg,
            rgba(255, 87, 34, 0.11) 0%,
            rgba(255, 87, 34, 0.03) 100%
          );
        }

        .notif-item:hover {
          background: rgba(255, 255, 255, 0.06);
        }

        .notif-icon-box {
          width: 38px;
          height: 38px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          flex-shrink: 0;
          margin-top: 1px;
        }

        .notif-content {
          flex: 1;
          min-width: 0;
        }

        .notif-item-title {
          font-size: 13px;
          margin: 0 0 3px 0;
          line-height: 1.3;
          display: -webkit-box;
          -webkit-line-clamp: 1;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .notif-item-body {
          color: #b0b0c0;
          font-size: 12px;
          margin: 0 0 6px 0;
          line-height: 1.4;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .notif-item-time {
          font-size: 11px;
          color: rgba(176, 176, 192, 0.72);
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .notif-unread-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #ff5722;
          box-shadow: 0 0 10px rgba(255, 87, 34, 0.75);
          margin-top: 6px;
          flex-shrink: 0;
        }

        .notif-footer {
          padding: 10px 16px;
          border-top: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(10, 10, 22, 0.45);
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 11.5px;
          color: #b0b0c0;
        }
      `}</style>

      <style jsx global>{`
        .mobile-drawer-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(6, 6, 16, 0.58);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 10010;
          opacity: 0;
          visibility: hidden;
          transition: opacity 0.2s ease, visibility 0.2s ease;
        }

        .mobile-drawer-backdrop.open {
          opacity: 1;
          visibility: visible;
        }

        .mobile-drawer {
          position: fixed;
          top: 0;
          right: 0;
          width: 304px;
          max-width: 86vw;
          height: 100dvh;
          background: rgba(14, 14, 30, 0.82);
          backdrop-filter: blur(18px) saturate(135%);
          -webkit-backdrop-filter: blur(18px) saturate(135%);
          border-left: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow:
            -16px 0 48px rgba(0, 0, 0, 0.58),
            inset 1px 0 0 rgba(255, 255, 255, 0.06);
          z-index: 10020;
          padding: 18px 16px 28px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          overflow-y: auto;
          transform: translateX(100%);
          transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .mobile-drawer.open {
          transform: translateX(0);
        }

        .mobile-drawer-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-bottom: 14px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .mobile-drawer-close {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.06);
          color: #ffffff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 16px;
        }

        .mobile-drawer-section-label {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(205, 205, 224, 0.72);
          padding: 6px 8px 2px;
        }

        .mobile-drawer-nav {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .mobile-drawer a.mobile-drawer-link,
        .mobile-drawer a.mobile-drawer-link:visited {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 11px 12px;
          border-radius: 12px;
          color: #f3f4f6 !important;
          text-decoration: none !important;
          font-size: 14.5px;
          font-weight: 500;
          line-height: 1.25;
          transition: background 0.15s ease, color 0.15s ease;
        }

        .mobile-drawer a.mobile-drawer-link i {
          width: 18px;
          text-align: center;
          color: #ff7043;
          flex-shrink: 0;
        }

        .mobile-drawer a.mobile-drawer-link:hover,
        .mobile-drawer a.mobile-drawer-link.active {
          background: rgba(255, 87, 34, 0.18);
          color: #ffffff !important;
        }

        .mobile-drawer-badge {
          margin-left: auto;
          background: #ff5722;
          color: #ffffff;
          font-size: 11px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
        }

        .mobile-drawer-divider {
          height: 1px;
          background: rgba(255, 255, 255, 0.1);
          margin: 4px 0;
        }

        .mobile-drawer-auth {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-top: auto;
          padding-top: 12px;
        }

        .profile-dropdown {
          position: absolute;
          top: 52px;
          right: 0;
          width: 232px;
          background: rgba(16, 16, 34, 0.84);
          backdrop-filter: blur(24px) saturate(140%);
          -webkit-backdrop-filter: blur(24px) saturate(140%);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 16px;
          padding: 6px;
          box-shadow:
            0 20px 50px rgba(0, 0, 0, 0.55),
            0 0 0 1px rgba(255, 87, 34, 0.12);
          z-index: 2000;
          display: flex;
          flex-direction: column;
          gap: 4px;
          animation: notifPop 0.18s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .profile-dropdown-header {
          padding: 10px 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          margin-bottom: 2px;
        }

        .profile-dropdown-name {
          color: #ffffff;
          font-size: 13.5px;
          font-weight: 700;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .profile-dropdown-email {
          color: #b0b0c0;
          font-size: 11.5px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-top: 2px;
        }

        .profile-dropdown a.profile-dropdown-link,
        .profile-dropdown a.profile-dropdown-link:visited {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 10px;
          color: #f3f4f6;
          text-decoration: none;
          font-size: 13.5px;
          font-weight: 500;
          line-height: 1.2;
          transition:
            background 0.15s ease,
            color 0.15s ease;
        }

        .profile-dropdown a.profile-dropdown-link:hover {
          background: rgba(255, 87, 34, 0.16);
          color: #ffffff;
          text-decoration: none;
        }

        .profile-dropdown .profile-dropdown-icon {
          color: #ff7043;
          width: 16px;
          text-align: center;
          flex-shrink: 0;
        }

        .profile-dropdown .profile-dropdown-chevron {
          margin-left: auto;
          color: rgba(176, 176, 192, 0.65);
          font-size: 11px;
        }

        .profile-dropdown button.profile-dropdown-logout {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 10px 12px;
          border-radius: 10px;
          border: none;
          background: transparent;
          color: #ff5a4f;
          font-size: 13.5px;
          font-weight: 600;
          line-height: 1.2;
          cursor: pointer;
          text-align: left;
          transition: background 0.15s ease;
        }

        .profile-dropdown button.profile-dropdown-logout:hover {
          background: rgba(255, 59, 48, 0.15);
        }
      `}</style>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <nav
        className="top-nav"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          zIndex: 9990,
          display: "block",
          backdropFilter: "blur(22px) saturate(135%)",
          WebkitBackdropFilter: "blur(22px) saturate(135%)",
          background: "rgba(14, 14, 30, 0.58)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
        }}
      >
        <div className="nav-container">
          <Link
            href="/"
            className="logo-area"
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <div className="logo-icon">
              <i className="fa-solid fa-graduation-cap"></i>
            </div>
            <div className="logo-text">
              <h1>StudentHub</h1>
            </div>
          </Link>

          <div className="nav-links">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={pathname === item.href ? "active" : ""}
              >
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
                  onClick={() => {
                    modalOnCloseRef.current = null;
                    setAuthPromptMessage(null);
                    setIsModalOpen(true);
                    setAuthTab("login");
                  }}
                >
                  Prijava
                </button>
                <button
                  type="button"
                  className="btn-register"
                  onClick={() => {
                    modalOnCloseRef.current = null;
                    setAuthPromptMessage(null);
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
                  <span
                    style={{
                      position: "absolute",
                      top: "-4px",
                      right: "-4px",
                      background: "var(--primary-orange, #ff5722)",
                      color: "white",
                      fontSize: "10px",
                      fontWeight: "bold",
                      borderRadius: "999px",
                      minWidth: "17px",
                      height: "17px",
                      padding: "0 4px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "2px solid var(--bg-dark)",
                    }}
                  >
                    {brojUKorpi}
                  </span>
                </Link>
                <Link href="/poruke" className="btn-icon" title="Poruke">
                  <i className="fa-solid fa-comment-dots"></i>
                </Link>
                <div ref={notifRef} style={{ position: "relative" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((prev) => !prev);
                      setProfileMenuOpen(false);
                    }}
                    className={`btn-icon notif-bell-btn ${notifOpen ? "open" : ""}`}
                    title="Notifikacije"
                    aria-label="Notifikacije"
                    aria-expanded={notifOpen}
                    aria-haspopup="menu"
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
                          boxShadow: "0 2px 8px rgba(255, 59, 48, 0.45)",
                        }}
                      >
                        {neprocitane > 9 ? "9+" : neprocitane}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="notif-dropdown" role="menu">
                      <div className="notif-header">
                        <div className="notif-title-wrap">
                          <h4 className="notif-title">Notifikacije</h4>
                          {neprocitane > 0 && (
                            <span className="notif-count-pill">
                              {neprocitane} novo
                            </span>
                          )}
                        </div>
                        {neprocitane > 0 && (
                          <button
                            type="button"
                            onClick={oznaciSveProcitano}
                            className="notif-mark-all"
                          >
                            <i className="fa-solid fa-check-double"></i>
                            <span>Označi sve</span>
                          </button>
                        )}
                      </div>

                      <div className="notif-list">
                        {notifikacije.length === 0 ? (
                          <EmptyState
                            icon="fa-bell-slash"
                            title="Nema novih notifikacija"
                            description="Ovdje će se pojaviti poruke, objave i ažuriranja."
                          />
                        ) : (
                          notifikacije.map((n) => {
                            const ikonaMeta = getIkonica(n.naslov);

                            return (
                              <button
                                key={n.id}
                                type="button"
                                role="menuitem"
                                onClick={() => oznaciKaoProcitano(n.id)}
                                className={`notif-item ${!n.procitano ? "unread" : ""}`}
                              >
                                <div
                                  className="notif-icon-box"
                                  style={{
                                    background: ikonaMeta.bg,
                                    color: ikonaMeta.boja,
                                    border: `1px solid ${ikonaMeta.boja}33`,
                                  }}
                                >
                                  <i
                                    className={`fa-solid ${ikonaMeta.ikona}`}
                                  ></i>
                                </div>

                                <div className="notif-content">
                                  <h5
                                    className="notif-item-title"
                                    style={{
                                      color: !n.procitano
                                        ? "#ffffff"
                                        : "rgba(255, 255, 255, 0.86)",
                                      fontWeight: !n.procitano ? 700 : 600,
                                    }}
                                  >
                                    {n.naslov}
                                  </h5>
                                  <p className="notif-item-body">{n.sadrzaj}</p>
                                  {n.kreirano_u && (
                                    <span className="notif-item-time">
                                      <i
                                        className="fa-regular fa-clock"
                                        style={{ fontSize: "10px" }}
                                      ></i>
                                      {formatirajVrijeme(n.kreirano_u)}
                                    </span>
                                  )}
                                </div>

                                {!n.procitano && (
                                  <span
                                    className="notif-unread-dot"
                                    aria-label="Nepročitano"
                                  ></span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>

                      {notifikacije.length > 0 && (
                        <div className="notif-footer">
                          <span>Ukupno: {notifikacije.length}</span>
                          <span>
                            {neprocitane > 0
                              ? `${neprocitane} nepročitanih`
                              : "Sve pročitano"}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div ref={profileRef} style={{ position: "relative" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen((prev) => !prev);
                      setNotifOpen(false);
                    }}
                    className="btn-icon"
                    title="Profil"
                    aria-label="Meni profila"
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    style={{
                      background: avatarUrl
                        ? "transparent"
                        : "linear-gradient(135deg, var(--gradient-start), var(--gradient-end))",
                      color: "white",
                      overflow: "hidden",
                      padding: avatarUrl ? 0 : undefined,
                      border: profileMenuOpen
                        ? "2px solid #FF8A50"
                        : undefined,
                    }}
                  >
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarUrl}
                        alt="Profil"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: "50%",
                          display: "block",
                        }}
                      />
                    ) : (
                      inicijal
                    )}
                  </button>

                  {profileMenuOpen && (
                    <div className="profile-dropdown" role="menu">
                      <div className="profile-dropdown-header">
                        <div className="profile-dropdown-name">{punoIme}</div>
                        {user?.email && (
                          <div className="profile-dropdown-email">
                            {user.email}
                          </div>
                        )}
                      </div>

                      <Link
                        href="/profil"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="profile-dropdown-link"
                      >
                        <i className="fa-solid fa-user profile-dropdown-icon"></i>
                        <span>Moj profil</span>
                        <i className="fa-solid fa-chevron-right profile-dropdown-chevron"></i>
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="profile-dropdown-logout"
                      >
                        <i
                          className="fa-solid fa-right-from-bracket"
                          style={{
                            width: "16px",
                            textAlign: "center",
                            flexShrink: 0,
                          }}
                        ></i>
                        <span>Odjavi se</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            className={`mobile-hamburger-btn ${mobileMenuOpen ? "open" : ""}`}
            aria-label={mobileMenuOpen ? "Zatvori meni" : "Otvori meni"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <i
              className={`fa-solid ${mobileMenuOpen ? "fa-xmark" : "fa-bars"}`}
            ></i>
          </button>
        </div>
      </nav>

      {/* MOBILNI DRAWER MENI (3 CRTICE) */}
      <div
        className={`mobile-drawer-backdrop ${mobileMenuOpen ? "open" : ""}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      <aside
        ref={mobileDrawerRef}
        className={`mobile-drawer ${mobileMenuOpen ? "open" : ""}`}
        aria-label="Mobilna navigacija"
      >
        <div className="mobile-drawer-top">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              className="logo-icon"
              style={{ width: "34px", height: "34px", fontSize: "16px" }}
            >
              <i className="fa-solid fa-graduation-cap"></i>
            </div>
            <span style={{ fontWeight: 700, fontSize: "17px", color: "#fff" }}>
              StudentHub
            </span>
          </div>
          <button
            type="button"
            className="mobile-drawer-close"
            aria-label="Zatvori meni"
            onClick={() => setMobileMenuOpen(false)}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div className="mobile-drawer-section-label">Navigacija</div>
        <div className="mobile-drawer-nav">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`mobile-drawer-link ${pathname === item.href ? "active" : ""}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <i className={`fa-solid ${item.icon}`}></i>
              <span>{item.label}</span>
            </Link>
          ))}
        </div>

        <div className="mobile-drawer-divider" />

        {user ? (
          <>
            <div className="mobile-drawer-section-label">Moj nalog</div>
            <div className="mobile-drawer-nav">
              {userRole === "admin" && (
                <Link
                  href="/admin"
                  className={`mobile-drawer-link ${pathname === "/admin" ? "active" : ""}`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <i
                    className="fa-solid fa-shield-halved"
                    style={{ color: "#FFD700" }}
                  ></i>
                  <span>Admin panel</span>
                </Link>
              )}
              <Link
                href="/dodaj"
                className={`mobile-drawer-link ${pathname === "/dodaj" ? "active" : ""}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <i className="fa-solid fa-plus"></i>
                <span>Dodaj oglas</span>
              </Link>
              <Link
                href="/korpa"
                className={`mobile-drawer-link ${pathname === "/korpa" ? "active" : ""}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <i className="fa-solid fa-cart-shopping"></i>
                <span>Korpa</span>
                <span className="mobile-drawer-badge">{brojUKorpi}</span>
              </Link>
              <Link
                href="/poruke"
                className={`mobile-drawer-link ${pathname === "/poruke" ? "active" : ""}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <i className="fa-solid fa-comment-dots"></i>
                <span>Poruke</span>
              </Link>
              <Link
                href="/profil"
                className={`mobile-drawer-link ${pathname === "/profil" ? "active" : ""}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <i className="fa-solid fa-user"></i>
                <span>Moj profil ({punoIme})</span>
              </Link>
            </div>

            {notifikacije.length > 0 && (
              <>
                <div className="mobile-drawer-divider" />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0 6px",
                  }}
                >
                  <span
                    className="mobile-drawer-section-label"
                    style={{ padding: 0 }}
                  >
                    Notifikacije {neprocitane > 0 ? `(${neprocitane})` : ""}
                  </span>
                  {neprocitane > 0 && (
                    <button
                      type="button"
                      onClick={oznaciSveProcitano}
                      className="notif-mark-all"
                    >
                      Označi sve
                    </button>
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  {notifikacije.slice(0, 5).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => oznaciKaoProcitano(n.id)}
                      className={`notif-item ${!n.procitano ? "unread" : ""}`}
                      style={{ borderRadius: "12px", padding: "10px 12px" }}
                    >
                      <div className="notif-content">
                        <div
                          className="notif-item-title"
                          style={{
                            color: !n.procitano ? "#fff" : "#d1d5db",
                            fontWeight: !n.procitano ? 700 : 600,
                          }}
                        >
                          {n.naslov}
                        </div>
                        <div className="notif-item-body">{n.sadrzaj}</div>
                      </div>
                      {!n.procitano && <span className="notif-unread-dot" />}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="mobile-drawer-auth">
              <button
                type="button"
                onClick={handleLogout}
                className="btn-login"
                style={{
                  width: "100%",
                  color: "#ff6b6b",
                  borderColor: "rgba(255, 90, 79, 0.35)",
                  padding: "12px",
                }}
              >
                <i
                  className="fa-solid fa-right-from-bracket"
                  style={{ marginRight: "8px" }}
                ></i>
                Odjavi se
              </button>
            </div>
          </>
        ) : (
          <div className="mobile-drawer-auth">
            <button
              type="button"
              className="btn-login"
              style={{ width: "100%", padding: "12px" }}
              onClick={() => {
                setMobileMenuOpen(false);
                modalOnCloseRef.current = null;
                setAuthPromptMessage(null);
                setIsModalOpen(true);
                setAuthTab("login");
              }}
            >
              Prijava
            </button>
            <button
              type="button"
              className="btn-register"
              style={{ width: "100%", padding: "12px" }}
              onClick={() => {
                setMobileMenuOpen(false);
                modalOnCloseRef.current = null;
                setAuthPromptMessage(null);
                setIsModalOpen(true);
                setAuthTab("register");
              }}
            >
              Registracija
            </button>
          </div>
        )}
      </aside>

      {/* MODAL ZA PRIJAVU I REGISTRACIJU */}
      <div
        className={`modal-overlay ${isModalOpen ? "show" : ""}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeAuthModal(true);
        }}
      >
        <div className="modal-content">
          <button
            type="button"
            className="modal-close"
            onClick={() => closeAuthModal(true)}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
          <div className="modal-header">
            <h2>Dobrodošli na StudentHub</h2>
            <p>Prijavi se ili napravi novi nalog.</p>
          </div>

          {authPromptMessage && (
            <div className="auth-prompt-banner" role="status">
              <i className="fa-solid fa-circle-info"></i>
              <span>{authPromptMessage}</span>
            </div>
          )}

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${authTab === "login" ? "active" : ""}`}
              onClick={() => setAuthTab("login")}
            >
              Prijava
            </button>
            <button
              type="button"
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
              <label>Broj telefona</label>
              <input
                type="tel"
                name="reg-telefon"
                placeholder="npr. +387 61 123 456"
              />
            </div>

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