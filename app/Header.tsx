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
      rawFakultet !== null && rawFakultet !== undefined && String(rawFakultet).trim() !== ""
        ? Number(rawFakultet)
        : null;

    const rawGodina = fallbackPodaci?.godina_studija ?? meta.godina_studija;
    const godinaStudija =
      rawGodina !== null && rawGodina !== undefined && String(rawGodina).trim() !== ""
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

  // --- STANJA ZA PROFILNI MENI I NOTIFIKACIJE ---
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifikacije, setNotifikacije] = useState<Notifikacija[]>([]);
  const [korisnikId, setKorisnikId] = useState<number | null>(null);
  const [neprocitane, setNeprocitane] = useState(0);
  const [brojUKorpi, setBrojUKorpi] = useState(0);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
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

  // Globalni event za otvaranje auth modala sa drugih stranica/komponenti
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
      isModalOpenRef.current = true;
      setIsModalOpen(true);
    };

    window.addEventListener(AUTH_MODAL_EVENT, handleOpenAuthEvent);
    return () => {
      window.removeEventListener(AUTH_MODAL_EVENT, handleOpenAuthEvent);
    };
  }, []);

  // Zatvaranje dropdown-a klikom van njega ili na Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileMenuOpen(false);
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

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setNotifOpen(false);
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
      (form.elements.namedItem("reg-telefon") as HTMLInputElement)?.value.trim() ||
      null;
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
          background: rgba(16, 16, 34, 0.96);
          backdrop-filter: blur(22px);
          -webkit-backdrop-filter: blur(22px);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 20px;
          box-shadow:
            0 24px 60px rgba(0, 0, 0, 0.58),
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
          background: rgba(10, 10, 22, 0.55);
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 11.5px;
          color: #b0b0c0;
        }

        @media (max-width: 768px) {
          .mobile-bottom-nav {
            display: grid !important;
            grid-template-columns: repeat(7, minmax(0, 1fr));
            align-items: center;
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            background: rgba(15, 15, 30, 0.95);
            backdrop-filter: blur(10px);
            border-top: 1px solid rgba(255, 255, 255, 0.1);
            padding: 8px 2px;
            z-index: 9999;
          }

          .mobile-bottom-nav .nav-item,
          .mobile-bottom-nav > button {
            min-width: 0;
            overflow: hidden;
          }

          .mobile-bottom-nav span {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 100%;
          }
        }
        @media (min-width: 769px) {
          .mobile-bottom-nav {
            display: none !important;
          }
        }
      `}</style>

      <style jsx global>{`
        .profile-dropdown {
          position: absolute;
          top: 52px;
          right: 0;
          width: 232px;
          background: rgba(16, 16, 34, 0.96);
          backdrop-filter: blur(22px);
          -webkit-backdrop-filter: blur(22px);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 16px;
          padding: 6px;
          box-shadow:
            0 20px 50px rgba(0, 0, 0, 0.6),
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
          background: rgba(255, 87, 34, 0.15);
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
            <Link
              href="/kolege"
              className={pathname === "/kolege" ? "active" : ""}
            >
              Kolege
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
            gap: "3px",
            color: pathname === "/" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "9.5px",
          }}
        >
          <i className="fa-solid fa-house" style={{ fontSize: "17px" }}></i>
          <span>Početna</span>
        </Link>

        <Link
          href="/svioglasi"
          className={`nav-item ${pathname === "/svioglasi" ? "active" : ""}`}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "3px",
            color:
              pathname === "/svioglasi" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "9.5px",
          }}
        >
          <i className="fa-solid fa-list-ul" style={{ fontSize: "17px" }}></i>
          <span>Oglasi</span>
        </Link>

        <Link
          href="/kolege"
          className={`nav-item ${pathname === "/kolege" ? "active" : ""}`}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "3px",
            color: pathname === "/kolege" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "9.5px",
          }}
        >
          <i
            className="fa-solid fa-user-group"
            style={{ fontSize: "17px" }}
          ></i>
          <span>Kolege</span>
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
                width: "46px",
                height: "46px",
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
                style={{ color: "white", fontSize: "18px" }}
              ></i>
            </div>
            <span
              style={{
                color:
                  pathname === "/dodaj" ? "var(--primary-orange)" : "#B0B0C0",
                fontSize: "9.5px",
                marginTop: "3px",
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
                width: "46px",
                height: "46px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "4px solid #0a0a16",
              }}
            >
              <i
                className="fa-solid fa-plus"
                style={{ color: "white", fontSize: "18px" }}
              ></i>
            </div>
            <span style={{ fontSize: "9.5px", marginTop: "3px" }}>Dodaj</span>
          </div>
        )}

        <Link
          href="/korpa"
          className={`nav-item ${pathname === "/korpa" ? "active" : ""}`}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "3px",
            color: pathname === "/korpa" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "9.5px",
            position: "relative",
          }}
        >
          <span style={{ position: "relative", display: "inline-flex" }}>
            <i
              className="fa-solid fa-cart-shopping"
              style={{ fontSize: "17px" }}
            ></i>
            <span
              style={{
                position: "absolute",
                top: "-6px",
                right: "-10px",
                background: "var(--primary-orange, #ff5722)",
                color: "white",
                fontSize: "9px",
                fontWeight: "bold",
                borderRadius: "999px",
                minWidth: "14px",
                height: "14px",
                padding: "0 3px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {brojUKorpi}
            </span>
          </span>
          <span>Korpa</span>
        </Link>

        <Link
          href="/poruke"
          className={`nav-item ${pathname === "/poruke" ? "active" : ""}`}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "3px",
            color: pathname === "/poruke" ? "var(--primary-orange)" : "#B0B0C0",
            textDecoration: "none",
            fontSize: "9.5px",
          }}
        >
          <i
            className="fa-solid fa-comment-dots"
            style={{ fontSize: "17px" }}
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
              gap: "3px",
              color:
                pathname === "/profil" ? "var(--primary-orange)" : "#B0B0C0",
              textDecoration: "none",
              fontSize: "9.5px",
            }}
          >
            <i className="fa-solid fa-user" style={{ fontSize: "17px" }}></i>
            <span>Profil</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              modalOnCloseRef.current = null;
              setAuthPromptMessage(null);
              setIsModalOpen(true);
              setAuthTab("login");
            }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "3px",
              background: "transparent",
              border: "none",
              color: "#B0B0C0",
              fontSize: "9.5px",
            }}
          >
            <i
              className="fa-solid fa-right-to-bracket"
              style={{ fontSize: "17px" }}
            ></i>
            <span>Prijava</span>
          </button>
        )}
      </nav>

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