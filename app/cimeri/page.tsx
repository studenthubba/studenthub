"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import {
  kreirajCimerChatSobu,
  dohvatiUzajamneCimerSpojeve,
  type CimerSpoj,
} from "../../lib/chat";
import Header, { openAuthModal } from "../Header";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";

const isoToDmy = (iso?: string | null) => {
  if (!iso) return "";
  const clean = iso.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return "";
  const [yyyy, mm, dd] = parts;
  if (!yyyy || !mm || !dd) return "";
  return `${dd.padStart(2, "0")}/${mm.padStart(2, "0")}/${yyyy}`;
};

const dmyToIso = (dmy: string): { iso: string | null; valid: boolean } => {
  const trimmed = dmy.trim();
  if (!trimmed) return { iso: null, valid: true };

  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return { iso: null, valid: false };

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    year < 1900 ||
    year > 2100
  ) {
    return { iso: null, valid: false };
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    checkDate.getUTCFullYear() === year &&
    checkDate.getUTCMonth() === month - 1 &&
    checkDate.getUTCDate() === day;

  if (!isRealDate) return { iso: null, valid: false };

  return {
    iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    valid: true,
  };
};

const formatDmyTyping = (raw: string) => {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

export default function CimeriPage() {
  const router = useRouter();
  const authModalOpenedRef = useRef(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [cards, setCards] = useState<any[]>([]);
  const [spojevi, setSpojevi] = useState<CimerSpoj[]>([]);
  const [showMatchesSection, setShowMatchesSection] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [myProfile, setMyProfile] = useState<any>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [isFirma, setIsFirma] = useState(false);
  const [mySlikaUrl, setMySlikaUrl] = useState<string | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [deletingProfile, setDeletingProfile] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  // Match animacija i pokretanje prijateljstva / chata
  const [matchedUser, setMatchedUser] = useState<{
    korisnikId: number;
    sobaId: number | null;
    ime: string;
    slika: string;
    grad: string;
  } | null>(null);
  const [startingFriendship, setStartingFriendship] = useState(false);
  const [openingMatchId, setOpeningMatchId] = useState<number | null>(null);

  // Osnovna polja
  const [budzet, setBudzet] = useState("");
  const [opis, setOpis] = useState("");
  const [tagovi, setTagovi] = useState("");
  const [pusac, setPusac] = useState(false);
  const [saving, setSaving] = useState(false);

  // Proširena polja forme
  const [pol, setPol] = useState("svejedno");
  const [traziCimera, setTraziCimera] = useState("svejedno");
  const [datumUseljenja, setDatumUseljenja] = useState("");
  const [datumUseljenjaInput, setDatumUseljenjaInput] = useState("");
  const datePickerRef = useRef<HTMLInputElement>(null);
  const [lokacija, setLokacija] = useState("");
  const [mirITisina, setMirITisina] = useState(false);
  const [zabave, setZabave] = useState(false);
  const [ljubimci, setLjubimci] = useState(false);
  const [slikaFile, setSlikaFile] = useState<File | null>(null);
  const [uploadingSlika, setUploadingSlika] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filteri
  const [filterBudzet, setFilterBudzet] = useState("");
  const [filterLokacija, setFilterLokacija] = useState("");
  const [filterPusac, setFilterPusac] = useState(false);
  const [filterLjubimci, setFilterLjubimci] = useState(false);
  const [filterMirITisina, setFilterMirITisina] = useState(false);
  const [filterZabave, setFilterZabave] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Swipe stanja
  const [currentIndex, setCurrentIndex] = useState(0);
  const [swipeDirection, setSwipeDirection] = useState<
    "left" | "right" | "up" | null
  >(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);

  const supabase = createClient();

  const osveziSpojeve = useCallback(async (trenutniKorisnikId: number) => {
    const lista = await dohvatiUzajamneCimerSpojeve(trenutniKorisnikId);
    setSpojevi((prev) => {
      const spojPoId = new Map<number, CimerSpoj>();
      for (const item of lista) {
        spojPoId.set(item.korisnikId, item);
      }
      for (const existing of prev) {
        if (!spojPoId.has(existing.korisnikId)) {
          spojPoId.set(existing.korisnikId, existing);
        } else {
          const dbItem = spojPoId.get(existing.korisnikId)!;
          if (!dbItem.sobaId && existing.sobaId) {
            spojPoId.set(existing.korisnikId, {
              ...dbItem,
              sobaId: existing.sobaId,
            });
          }
        }
      }
      return Array.from(spojPoId.values());
    });
  }, []);

  const otvoriChatSaKorisnikom = useCallback(
    async (targetUserId: number, postojeciSobaId?: number | null) => {
      let targetSobaId = postojeciSobaId ?? null;

      if (!targetSobaId) {
        const { sobaId, error } = await kreirajCimerChatSobu(targetUserId);
        if (error) {
          console.error("Greška pri kreiranju chat sobe:", error);
          setToast({
            message: "Nije uspjelo otvaranje chata: " + error,
            type: "error",
          });
          return null;
        }
        targetSobaId = sobaId ?? null;
      }

      if (targetSobaId) {
        router.push(`/poruke?soba=${targetSobaId}`);
      } else {
        router.push(`/poruke?userId=${targetUserId}`);
      }
      return targetSobaId;
    },
    [router],
  );

  const handleStartFriendship = useCallback(async () => {
    if (!matchedUser || startingFriendship) return;
    setStartingFriendship(true);

    const targetUserId = matchedUser.korisnikId;
    const targetSobaId = matchedUser.sobaId;

    await otvoriChatSaKorisnikom(targetUserId, targetSobaId);
    setMatchedUser(null);
    setStartingFriendship(false);
  }, [matchedUser, otvoriChatSaKorisnikom, startingFriendship]);

  const handleOpenSavedMatchChat = useCallback(
    async (spoj: CimerSpoj) => {
      if (openingMatchId === spoj.korisnikId) return;
      setOpeningMatchId(spoj.korisnikId);
      const sobaId = await otvoriChatSaKorisnikom(spoj.korisnikId, spoj.sobaId);
      if (sobaId && spoj.sobaId !== sobaId) {
        setSpojevi((prev) =>
          prev.map((item) =>
            item.korisnikId === spoj.korisnikId ? { ...item, sobaId } : item,
          ),
        );
      }
      setOpeningMatchId(null);
    },
    [openingMatchId, otvoriChatSaKorisnikom],
  );

  const resetFilters = () => {
    setFilterBudzet("");
    setFilterLokacija("");
    setFilterPusac(false);
    setFilterLjubimci(false);
    setFilterMirITisina(false);
    setFilterZabave(false);
    setCurrentIndex(0);
  };

  const hasActiveFilters = Boolean(
    filterBudzet ||
    filterLokacija ||
    filterPusac ||
    filterLjubimci ||
    filterMirITisina ||
    filterZabave,
  );

  const loadCimeriData = useCallback(async () => {
    setLoading(true);
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const prikacen = Boolean(session);
    setIsAuthenticated(prikacen);

    if (!session) {
      setUserId(null);
      setMyProfile(null);
      setCards([]);
      setSpojevi([]);
      setLoading(false);
      return;
    }

    const metaUloga = session.user.user_metadata?.uloga;

    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id, slika_url, uloga")
      .eq("auth_user_id", session.user.id)
      .maybeSingle();

    const firmaStatus = korisnik?.uloga === "firma" || metaUloga === "firma";
    setIsFirma(firmaStatus);

    if (korisnik) {
      setUserId(korisnik.id);
      setMySlikaUrl(korisnik.slika_url || null);
    }

    if (firmaStatus) {
      setCards([]);
      setSpojevi([]);
      setLoading(false);
      return;
    }

    if (korisnik) {
      await osveziSpojeve(korisnik.id);

      const { data: profil } = await supabase
        .from("matchmaking_prefili")
        .select("*")
        .eq("korisnik_id", korisnik.id)
        .maybeSingle();

      if (profil) {
        setMyProfile(profil);
        setBudzet(profil.budzet_max?.toString() || "");
        setOpis(profil.opis || "");
        setTagovi(profil.lifestyle_tagovi || "");
        setPusac(profil.pusac || false);
        setPol(profil.pol || "svejedno");
        setTraziCimera(profil.trazi_cimera || "svejedno");
        setDatumUseljenja(profil.datum_useljenja || "");
        setDatumUseljenjaInput(isoToDmy(profil.datum_useljenja));
        setLokacija(profil.lokacija || "");
        setMirITisina(profil.mir_i_tisina || false);
        setZabave(profil.zabave || false);
        setLjubimci(profil.ljubimci || false);
      } else {
        setMyProfile(null);
      }

      const { data: swipeOdluke } = await supabase
        .from("swipe_odluke")
        .select("oglas_id")
        .eq("korisnik_id", korisnik.id)
        .in("odluka", ["lajk", "odbijeno", "preskoceno"]);

      const vecSwipovaniIds = Array.from(
        new Set(swipeOdluke?.map((o) => o.oglas_id).filter(Boolean) || []),
      );

      let query = supabase
        .from("matchmaking_prefili")
        .select(
          `
          id, 
          budzet_max, 
          lifestyle_tagovi, 
          opis, 
          mir_i_tisina,
          zabave,
          ljubimci,
          pusac,
          pol,
          trazi_cimera,
          lokacija,
          korisnici (id, ime, prezime, slika_url, grad, uloga)
        `,
        )
        .neq("korisnik_id", korisnik.id)
        .limit(20);

      if (filterBudzet) {
        query = query.lte("budzet_max", parseFloat(filterBudzet));
      }
      if (filterPusac) {
        query = query.eq("pusac", true);
      }
      if (filterLjubimci) {
        query = query.eq("ljubimci", true);
      }
      if (filterMirITisina) {
        query = query.eq("mir_i_tisina", true);
      }
      if (filterZabave) {
        query = query.eq("zabave", true);
      }
      if (filterLokacija) {
        query = query.ilike("lokacija", `%${filterLokacija}%`);
      }

      if (vecSwipovaniIds.length > 0) {
        query = query.not(
          "korisnik_id",
          "in",
          `(${vecSwipovaniIds.join(",")})`,
        );
      }

      const { data: sviProfili } = await query;

      if (sviProfili) {
        const samoStudenti = sviProfili.filter(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (item: any) => item.korisnici?.uloga !== "firma",
        );

        setCards(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          samoStudenti.map((item: any) => {
            const generisaniTagovi = [];
            if (item.mir_i_tisina) generisaniTagovi.push("Mir i tišina");
            if (item.zabave) generisaniTagovi.push("Zabave");
            if (item.ljubimci) generisaniTagovi.push("Ljubimci");
            if (item.pusac) generisaniTagovi.push("Pušač");
            if (item.pol === "muski") generisaniTagovi.push("Muško");
            if (item.pol === "zenski") generisaniTagovi.push("Žensko");
            if (item.trazi_cimera === "cimera")
              generisaniTagovi.push("Traži cimera");
            if (item.trazi_cimera === "cimerku")
              generisaniTagovi.push("Traži cimerku");

            const sviTagovi = item.lifestyle_tagovi
              ? [
                  ...generisaniTagovi,
                  ...item.lifestyle_tagovi
                    .split(",")
                    .map((t: string) => t.trim()),
                ]
              : generisaniTagovi;

            return {
              id: item.id,
              korisnikId: item.korisnici?.id,
              ime: `${item.korisnici?.ime || "Nepoznato"} ${item.korisnici?.prezime?.charAt(0) || ""}.`,
              grad: item.korisnici?.grad || "Sarajevo",
              slika:
                item.korisnici?.slika_url ||
                "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=500&q=80",
              tagovi: sviTagovi.length > 0 ? sviTagovi : ["Student"],
              bio: item.opis || "Nema opisa.",
              budzet: `${item.budzet_max || "?"} KM/mj`,
            };
          }),
        );
        setCurrentIndex(0);
      }
    }
    setLoading(false);
  }, [
    supabase,
    osveziSpojeve,
    filterBudzet,
    filterLokacija,
    filterPusac,
    filterLjubimci,
    filterMirITisina,
    filterZabave,
  ]);

  useEffect(() => {
    loadCimeriData();
  }, [loadCimeriData]);

  useEffect(() => {
    if (isAuthenticated === true) {
      authModalOpenedRef.current = false;
      return;
    }

    if (isAuthenticated !== false || authModalOpenedRef.current) return;
    authModalOpenedRef.current = true;

    const timer = setTimeout(() => {
      openAuthModal({
        tab: "login",
        message:
          "Prijavi se ili napravi studentski nalog da pregledavaš cimere i šalješ zahtjeve.",
        onClose: () => router.push("/"),
      });
    }, 50);

    return () => clearTimeout(timer);
  }, [isAuthenticated, router]);

  const handleUploadSlike = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    setSlikaFile(file);

    if (!userId) {
      openAuthModal({
        tab: "login",
        message: "Prijavi se ili napravi nalog da promijeniš profilnu sliku.",
        onClose: () => router.push("/"),
      });
      return;
    }

    if (isFirma) {
      setToast({
        message: "Nalozi tipa Firma ne mogu uređivati profil za cimere.",
        type: "error",
      });
      return;
    }

    setUploadingSlika(true);

    const fileExt = file.name.split(".").pop();
    const fileName = `${userId}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("avatari")
      .upload(fileName, file, { upsert: true });

    if (uploadError) {
      setToast({
        message: "Greška pri uploadu slike: " + uploadError.message,
        type: "error",
      });
      setUploadingSlika(false);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("avatari").getPublicUrl(fileName);

    const { error: updateError } = await supabase
      .from("korisnici")
      .update({ slika_url: publicUrl })
      .eq("id", userId);

    if (updateError) {
      setToast({
        message: "Greška pri ažuriranju profila: " + updateError.message,
        type: "error",
      });
    } else {
      setMySlikaUrl(publicUrl);
      setToast({
        message: "Profilna slika uspješno ažurirana!",
        type: "success",
      });
    }
    setUploadingSlika(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      openAuthModal({
        tab: "login",
        message: "Prijavi se ili napravi nalog da sačuvaš profil za cimera.",
        onClose: () => router.push("/"),
      });
      return;
    }
    if (isFirma) {
      setToast({
        message: "Nalozi tipa Firma ne mogu koristiti matchmaking za cimere.",
        type: "error",
      });
      return;
    }

    const parsedDatum = dmyToIso(datumUseljenjaInput);
    if (!parsedDatum.valid) {
      setToast({
        message: "Unesi ispravan datum useljenja u formatu dd/mm/yyyy.",
        type: "error",
      });
      return;
    }

    setSaving(true);

    const payload = {
      korisnik_id: userId,
      budzet_max: parseFloat(budzet) || 0,
      opis: opis,
      lifestyle_tagovi: tagovi,
      pusac: pusac,
      pol: pol,
      trazi_cimera: traziCimera,
      datum_useljenja: parsedDatum.iso,
      lokacija: lokacija,
      mir_i_tisina: mirITisina,
      zabave: zabave,
      ljubimci: ljubimci,
    };

    const { data: savedData, error } = await supabase
      .from("matchmaking_prefili")
      .upsert(payload, { onConflict: "korisnik_id" })
      .select()
      .maybeSingle();

    if (error) {
      setToast({
        message: "Greška: " + error.message,
        type: "error",
      });
    } else {
      setMyProfile(savedData || payload);
      setDatumUseljenja(parsedDatum.iso || "");
      setIsEditingProfile(false);
      setToast({
        message: "Profil za cimere uspješno sačuvan!",
        type: "success",
      });
      await loadCimeriData();
    }
    setSaving(false);
  };

  const handleDeleteProfile = async () => {
    if (!userId || !myProfile || deletingProfile) return;
    const confirmed = confirm(
      "Jesi li sigurna da želiš obrisati svoj profil za cimera (npr. ako si već pronašla cimera)?",
    );
    if (!confirmed) return;

    setDeletingProfile(true);
    const { error } = await supabase
      .from("matchmaking_prefili")
      .delete()
      .eq("korisnik_id", userId);

    if (error) {
      setToast({
        message: "Greška pri brisanju profila: " + error.message,
        type: "error",
      });
    } else {
      setMyProfile(null);
      setIsEditingProfile(false);
      setBudzet("");
      setOpis("");
      setTagovi("");
      setPusac(false);
      setPol("svejedno");
      setTraziCimera("svejedno");
      setDatumUseljenja("");
      setDatumUseljenjaInput("");
      setLokacija("");
      setMirITisina(false);
      setZabave(false);
      setLjubimci(false);
      setToast({
        message: "Profil za cimera je obrisan.",
        type: "success",
      });
    }
    setDeletingProfile(false);
  };

  const handleSwipe = async (direction: "left" | "right" | "up") => {
    if (!userId) {
      openAuthModal({
        tab: "login",
        message:
          "Prijavi se ili napravi nalog da lajkuješ ili preskočiš profile.",
        onClose: () => router.push("/"),
      });
      return;
    }
    if (isFirma) return;
    if (swipeDirection || currentIndex >= cards.length) return;
    setSwipeDirection(direction);

    const trenutnaKartica = cards[currentIndex];
    const karticaId = trenutnaKartica?.id;
    const targetKorisnikId = trenutnaKartica?.korisnikId;

    let odluka = "preskoceno";
    if (direction === "right") odluka = "lajk";
    if (direction === "left") odluka = "odbijeno";

    if (userId && targetKorisnikId) {
      const { error: swipeError } = await supabase
        .from("swipe_odluke")
        .upsert(
          {
            korisnik_id: userId,
            oglas_id: targetKorisnikId,
            odluka: odluka,
          },
          { onConflict: "korisnik_id,oglas_id" },
        )
        .select()
        .maybeSingle();

      if (swipeError) {
        console.error("Greška pri upisu u swipe_odluke:", swipeError.message);
        setToast({
          message: "Greška pri čuvanju odluke: " + swipeError.message,
          type: "error",
        });
      } else if (direction === "right") {
        const { data: uzajamniLajk, error: matchError } = await supabase
          .from("swipe_odluke")
          .select("id")
          .eq("korisnik_id", targetKorisnikId)
          .eq("oglas_id", userId)
          .eq("odluka", "lajk")
          .maybeSingle();

        if (matchError) {
          console.error(
            "Greška pri provjeri uzajamnog lajka:",
            matchError.message,
          );
        }

        const { sobaId, error: sobaError } =
          await kreirajCimerChatSobu(targetKorisnikId);

        if (sobaError) {
          console.error("Greška pri kreiranju chat sobe za match:", sobaError);
        }

        if (uzajamniLajk || sobaId) {
          const noviSpoj: CimerSpoj = {
            korisnikId: targetKorisnikId,
            ime: trenutnaKartica.ime,
            grad: trenutnaKartica.grad,
            slika: trenutnaKartica.slika,
            sobaId: sobaId ?? null,
          };

          setSpojevi((prev) => {
            const bezStarog = prev.filter(
              (item) => item.korisnikId !== noviSpoj.korisnikId,
            );
            return [noviSpoj, ...bezStarog];
          });
          setShowMatchesSection(true);
          await osveziSpojeve(userId);

          setMatchedUser({
            korisnikId: targetKorisnikId,
            sobaId: sobaId ?? null,
            ime: trenutnaKartica.ime,
            slika: trenutnaKartica.slika,
            grad: trenutnaKartica.grad,
          });
        }
      }
    }

    setTimeout(() => {
      setCards((prev) => {
        const osvjezeni = prev.filter((item) => item.id !== karticaId);
        setCurrentIndex((idx) =>
          Math.min(idx, Math.max(0, osvjezeni.length - 1)),
        );
        return osvjezeni;
      });
      setSwipeDirection(null);
      setDragOffsetX(0);
    }, 380);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!userId) {
      openAuthModal({
        tab: "login",
        message:
          "Prijavi se ili napravi nalog da pregledavaš i prevlačiš profile.",
        onClose: () => router.push("/"),
      });
      return;
    }
    if (swipeDirection || isFirma) return;
    setIsDragging(true);
    setDragStartX(e.clientX);
    if (cardRef.current) {
      cardRef.current.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const offset = e.clientX - dragStartX;
    setDragOffsetX(offset);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    if (dragOffsetX > 100) {
      handleSwipe("right");
    } else if (dragOffsetX < -100) {
      handleSwipe("left");
    } else {
      setDragOffsetX(0);
    }
  };

  const jeZakljucano = isAuthenticated === false;

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje...
      </div>
    );

  const showProfileForm = Boolean(userId && (!myProfile || isEditingProfile));

  return (
    <>
      <style jsx>{`
        .cimeri-lock-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(8, 8, 18, 0.58);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 900;
          pointer-events: none;
        }

        .cimeri-content-blurred {
          filter: blur(14px) saturate(0.7);
          opacity: 0.28;
          pointer-events: none;
          user-select: none;
        }

        @keyframes matchBackdropFade {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes matchCardPop {
          0% {
            opacity: 0;
            transform: scale(0.82) translateY(22px);
          }
          68% {
            opacity: 1;
            transform: scale(1.035) translateY(-3px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        @keyframes heartBeatPulse {
          0%,
          100% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(255, 87, 34, 0.58);
          }
          50% {
            transform: scale(1.16);
            box-shadow: 0 0 30px 8px rgba(255, 87, 34, 0.36);
          }
        }

        @keyframes sparkFloat {
          0%,
          100% {
            transform: translateY(0) scale(1);
            opacity: 0.85;
          }
          50% {
            transform: translateY(-7px) scale(1.22);
            opacity: 1;
          }
        }

        .match-modal-overlay {
          animation: matchBackdropFade 0.22s ease-out;
        }

        .match-modal-card {
          background: rgba(20, 22, 43, 0.96);
          border: 1px solid rgba(255, 87, 34, 0.55);
          box-shadow: 0 26px 68px rgba(0, 0, 0, 0.68);
          animation: matchCardPop 0.38s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .match-heart-badge {
          animation: heartBeatPulse 1.45s ease-in-out infinite;
        }

        .match-spark-icon {
          animation: sparkFloat 1.6s ease-in-out infinite;
        }

        .btn-friendship-cta {
          background: linear-gradient(135deg, #ff5722 0%, #ff8a50 100%);
          box-shadow: 0 10px 26px rgba(255, 87, 34, 0.38);
          transition:
            transform 0.16s ease,
            box-shadow 0.16s ease,
            filter 0.16s ease;
        }

        .btn-friendship-cta:hover:not(:disabled) {
          transform: translateY(-1px) scale(1.015);
          box-shadow: 0 14px 32px rgba(255, 87, 34, 0.5);
          filter: brightness(1.04);
        }
      `}</style>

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

      {jeZakljucano && (
        <div className="cimeri-lock-backdrop" aria-hidden="true"></div>
      )}

      <main
        className={`main-content ${jeZakljucano ? "cimeri-content-blurred" : ""}`}
        aria-hidden={jeZakljucano}
      >
        <div
          className="matchmaking-header"
          style={{ textAlign: "center", marginBottom: "20px" }}
        >
          <h2>Nađi cimera</h2>
        </div>

        {isFirma ? (
          <div
            style={{
              maxWidth: "540px",
              margin: "30px auto",
              background: "rgba(20, 22, 43, 0.9)",
              padding: "30px",
              borderRadius: "20px",
              border: "1px solid var(--glass-border)",
              textAlign: "center",
              color: "white",
            }}
          >
            <i
              className="fa-solid fa-building"
              style={{
                fontSize: "40px",
                color: "var(--primary-orange)",
                marginBottom: "15px",
              }}
            ></i>
            <h3 style={{ marginBottom: "10px" }}>
              Matchmaking cimera nije dostupan za firme
            </h3>
            <p
              style={{
                color: "var(--text-gray)",
                fontSize: "14px",
                marginBottom: "20px",
              }}
            >
              Prijavljeni ste kao nalog tipa Firma. Ova sekcija je namijenjena
              isključivo studentima koji traže cimere.
            </p>
            <Link
              href="/dodaj"
              style={{
                display: "inline-block",
                padding: "10px 20px",
                background: "var(--primary-orange)",
                color: "white",
                borderRadius: "10px",
                textDecoration: "none",
                fontWeight: 600,
              }}
            >
              Objavi oglas / posao
            </Link>
          </div>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "10px",
                marginBottom: "20px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                disabled={jeZakljucano}
                onClick={() => setShowFilters(!showFilters)}
                style={{
                  background: showFilters
                    ? "rgba(255, 87, 34, 0.18)"
                    : "rgba(20, 22, 43, 0.85)",
                  border: showFilters
                    ? "1px solid var(--primary-orange)"
                    : "1px solid var(--glass-border)",
                  color: "white",
                  padding: "10px 20px",
                  borderRadius: "12px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "14px",
                  fontWeight: "600",
                }}
              >
                <i className="fa-solid fa-sliders"></i>
                {showFilters ? "Sakrij filtere" : "Prikaži filtere"}
              </button>

              {userId && (
                <button
                  type="button"
                  disabled={jeZakljucano}
                  onClick={() => setShowMatchesSection((prev) => !prev)}
                  style={{
                    background: showMatchesSection
                      ? "rgba(255, 87, 34, 0.18)"
                      : "rgba(20, 22, 43, 0.85)",
                    border: showMatchesSection
                      ? "1px solid var(--primary-orange)"
                      : "1px solid var(--glass-border)",
                    color: "white",
                    padding: "10px 18px",
                    borderRadius: "12px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "14px",
                    fontWeight: "600",
                  }}
                >
                  <i className="fa-solid fa-heart"></i>
                  <span>Moji spojevi ({spojevi.length})</span>
                </button>
              )}

              {userId && myProfile && (
                <>
                  <button
                    type="button"
                    disabled={jeZakljucano}
                    onClick={() => setIsEditingProfile((prev) => !prev)}
                    style={{
                      background: isEditingProfile
                        ? "rgba(255, 87, 34, 0.18)"
                        : "rgba(20, 22, 43, 0.85)",
                      border: isEditingProfile
                        ? "1px solid var(--primary-orange)"
                        : "1px solid var(--glass-border)",
                      color: "white",
                      padding: "10px 18px",
                      borderRadius: "12px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      fontSize: "14px",
                      fontWeight: "600",
                    }}
                  >
                    <i className="fa-solid fa-user-pen"></i>
                    {isEditingProfile
                      ? "Zatvori uređivanje"
                      : "Uredi moj profil"}
                  </button>

                  <button
                    type="button"
                    onClick={handleDeleteProfile}
                    disabled={deletingProfile || jeZakljucano}
                    style={{
                      background: "rgba(255, 59, 48, 0.12)",
                      border: "1px solid rgba(255, 59, 48, 0.35)",
                      color: "#FF3B30",
                      padding: "10px 18px",
                      borderRadius: "12px",
                      cursor: deletingProfile ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      fontSize: "14px",
                      fontWeight: "600",
                      opacity: deletingProfile ? 0.7 : 1,
                    }}
                  >
                    <i className="fa-solid fa-trash"></i>
                    {deletingProfile ? "Brišem..." : "Obriši profil"}
                  </button>
                </>
              )}
            </div>

            {showMatchesSection && userId && (
              <div
                style={{
                  maxWidth: "620px",
                  margin: "0 auto 26px auto",
                  background: "rgba(20, 22, 43, 0.92)",
                  backdropFilter: "var(--glass-blur)",
                  WebkitBackdropFilter: "var(--glass-blur)",
                  border: "1px solid rgba(255, 87, 34, 0.42)",
                  borderRadius: "20px",
                  padding: "20px",
                  color: "white",
                  boxShadow: "0 16px 40px rgba(0, 0, 0, 0.35)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "14px",
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                    paddingBottom: "10px",
                  }}
                >
                  <div>
                    <h4 style={{ margin: 0, fontSize: "16px" }}>
                      Moji spojevi
                    </h4>
                    <p
                      style={{
                        margin: "3px 0 0 0",
                        fontSize: "12px",
                        color: "var(--text-gray)",
                      }}
                    >
                      Svi korisnici sa kojima imaš spoj ostaju ovdje i u
                      porukama.
                    </p>
                  </div>
                  <Link
                    href="/poruke"
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#ffb088",
                      textDecoration: "none",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      background: "rgba(255, 87, 34, 0.14)",
                      border: "1px solid rgba(255, 87, 34, 0.3)",
                    }}
                  >
                    Svi razgovori
                  </Link>
                </div>

                {spojevi.length === 0 ? (
                  <p
                    style={{
                      color: "var(--text-gray)",
                      fontSize: "13px",
                      margin: 0,
                      textAlign: "center",
                      padding: "10px 0",
                    }}
                  >
                    Još nemaš sačuvanih spojeva. Kad se spojiš sa cimerom,
                    pojaviće se ovdje.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    {spojevi.map((spoj) => {
                      const isOpening = openingMatchId === spoj.korisnikId;
                      return (
                        <div
                          key={spoj.korisnikId}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "12px",
                            padding: "10px 12px",
                            borderRadius: "14px",
                            background: "rgba(255, 255, 255, 0.04)",
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "12px",
                              minWidth: 0,
                            }}
                          >
                            <div
                              style={{
                                width: "46px",
                                height: "46px",
                                borderRadius: "50%",
                                overflow: "hidden",
                                position: "relative",
                                border: "2px solid var(--primary-orange)",
                                flexShrink: 0,
                              }}
                            >
                              <Image
                                src={spoj.slika}
                                alt={spoj.ime}
                                fill
                                style={{ objectFit: "cover" }}
                                sizes="46px"
                              />
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontWeight: 700,
                                  fontSize: "14px",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {spoj.ime}
                              </div>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "var(--text-gray)",
                                }}
                              >
                                <i className="fa-solid fa-location-dot"></i>{" "}
                                {spoj.grad}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isOpening || jeZakljucano}
                            onClick={() => handleOpenSavedMatchChat(spoj)}
                            style={{
                              padding: "8px 14px",
                              borderRadius: "10px",
                              border: "none",
                              background: "var(--primary-orange)",
                              color: "white",
                              fontWeight: 600,
                              fontSize: "12.5px",
                              cursor: isOpening ? "not-allowed" : "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              flexShrink: 0,
                            }}
                          >
                            <i
                              className={`fa-solid ${
                                isOpening ? "fa-spinner fa-spin" : "fa-comments"
                              }`}
                            ></i>
                            <span>{isOpening ? "Otvaram..." : "Poruka"}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {showFilters && (
              <div
                style={{
                  maxWidth: "620px",
                  margin: "0 auto 30px auto",
                  background: "rgba(20, 22, 43, 0.9)",
                  backdropFilter: "var(--glass-blur)",
                  WebkitBackdropFilter: "var(--glass-blur)",
                  border: "1px solid var(--glass-border)",
                  borderRadius: "20px",
                  padding: "22px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "18px",
                  boxShadow: "0 16px 40px rgba(0, 0, 0, 0.25)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                    paddingBottom: "12px",
                  }}
                >
                  <h4 style={{ color: "white", margin: 0, fontSize: "16px" }}>
                    Filteri pretrage
                  </h4>
                  <button
                    type="button"
                    onClick={resetFilters}
                    disabled={jeZakljucano}
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      color: "var(--text-gray)",
                      padding: "6px 12px",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontSize: "12px",
                    }}
                  >
                    Resetuj filtere
                  </button>
                </div>

                <div
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    padding: "14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "10px",
                    }}
                  >
                    <label
                      htmlFor="filter-budzet-slider"
                      style={{
                        color: "var(--text-gray)",
                        fontSize: "13px",
                        fontWeight: 500,
                      }}
                    >
                      Maksimalni budžet
                    </label>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <span
                        style={{
                          color: "var(--primary-orange)",
                          fontWeight: 700,
                          fontSize: "14px",
                        }}
                      >
                        {filterBudzet ? `${filterBudzet} KM/mj` : "Bez limita"}
                      </span>
                      {filterBudzet && (
                        <button
                          type="button"
                          onClick={() => setFilterBudzet("")}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--text-gray)",
                            cursor: "pointer",
                            fontSize: "12px",
                            padding: "2px 6px",
                          }}
                          title="Ukloni limit budžeta"
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    id="filter-budzet-slider"
                    type="range"
                    min={100}
                    max={1000}
                    step={50}
                    value={filterBudzet || 500}
                    disabled={jeZakljucano}
                    onChange={(e) => {
                      setFilterBudzet(e.target.value);
                      setCurrentIndex(0);
                    }}
                    style={{
                      width: "100%",
                      accentColor: "var(--primary-orange)",
                      cursor: "pointer",
                    }}
                  />
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11px",
                      color: "var(--text-gray)",
                      marginTop: "6px",
                    }}
                  >
                    <span>100 KM</span>
                    <span>500 KM</span>
                    <span>1000 KM</span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="filter-lokacija-input"
                    style={{
                      color: "var(--text-gray)",
                      display: "block",
                      marginBottom: "6px",
                      fontSize: "13px",
                      fontWeight: 500,
                    }}
                  >
                    Lokacija / naselje
                  </label>
                  <input
                    id="filter-lokacija-input"
                    type="text"
                    value={filterLokacija}
                    disabled={jeZakljucano}
                    onChange={(e) => {
                      setFilterLokacija(e.target.value);
                      setCurrentIndex(0);
                    }}
                    placeholder="npr. Grbavica, Dobrinja, Sarajevo"
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      borderRadius: "12px",
                      border: "1px solid rgba(255,255,255,0.12)",
                      background: "rgba(15, 15, 30, 0.65)",
                      color: "white",
                      outline: "none",
                    }}
                  />
                </div>

                <div>
                  <span
                    style={{
                      color: "var(--text-gray)",
                      display: "block",
                      marginBottom: "10px",
                      fontSize: "13px",
                      fontWeight: 500,
                    }}
                  >
                    Preferencije i stil života
                  </span>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: "10px",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        color: "white",
                        fontSize: "13px",
                        padding: "10px 12px",
                        borderRadius: "12px",
                        cursor: "pointer",
                        background: filterMirITisina
                          ? "rgba(255, 87, 34, 0.14)"
                          : "rgba(255,255,255,0.03)",
                        border: filterMirITisina
                          ? "1px solid rgba(255, 87, 34, 0.45)"
                          : "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={filterMirITisina}
                        disabled={jeZakljucano}
                        onChange={(e) => {
                          setFilterMirITisina(e.target.checked);
                          setCurrentIndex(0);
                        }}
                        style={{
                          width: "17px",
                          height: "17px",
                          accentColor: "var(--primary-orange)",
                        }}
                      />
                      <span>Mir i tišina</span>
                    </label>

                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        color: "white",
                        fontSize: "13px",
                        padding: "10px 12px",
                        borderRadius: "12px",
                        cursor: "pointer",
                        background: filterZabave
                          ? "rgba(255, 87, 34, 0.14)"
                          : "rgba(255,255,255,0.03)",
                        border: filterZabave
                          ? "1px solid rgba(255, 87, 34, 0.45)"
                          : "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={filterZabave}
                        disabled={jeZakljucano}
                        onChange={(e) => {
                          setFilterZabave(e.target.checked);
                          setCurrentIndex(0);
                        }}
                        style={{
                          width: "17px",
                          height: "17px",
                          accentColor: "var(--primary-orange)",
                        }}
                      />
                      <span>Zabave i druženja</span>
                    </label>

                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        color: "white",
                        fontSize: "13px",
                        padding: "10px 12px",
                        borderRadius: "12px",
                        cursor: "pointer",
                        background: filterLjubimci
                          ? "rgba(255, 87, 34, 0.14)"
                          : "rgba(255,255,255,0.03)",
                        border: filterLjubimci
                          ? "1px solid rgba(255, 87, 34, 0.45)"
                          : "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={filterLjubimci}
                        disabled={jeZakljucano}
                        onChange={(e) => {
                          setFilterLjubimci(e.target.checked);
                          setCurrentIndex(0);
                        }}
                        style={{
                          width: "17px",
                          height: "17px",
                          accentColor: "var(--primary-orange)",
                        }}
                      />
                      <span>Kućni ljubimci</span>
                    </label>

                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        color: "white",
                        fontSize: "13px",
                        padding: "10px 12px",
                        borderRadius: "12px",
                        cursor: "pointer",
                        background: filterPusac
                          ? "rgba(255, 87, 34, 0.14)"
                          : "rgba(255,255,255,0.03)",
                        border: filterPusac
                          ? "1px solid rgba(255, 87, 34, 0.45)"
                          : "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={filterPusac}
                        disabled={jeZakljucano}
                        onChange={(e) => {
                          setFilterPusac(e.target.checked);
                          setCurrentIndex(0);
                        }}
                        style={{
                          width: "17px",
                          height: "17px",
                          accentColor: "var(--primary-orange)",
                        }}
                      />
                      <span>Samo pušači</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {showProfileForm ? (
              <div
                style={{
                  maxWidth: "500px",
                  margin: "0 auto",
                  background: "rgba(20, 22, 43, 0.9)",
                  padding: "30px",
                  borderRadius: "20px",
                  border: "1px solid var(--glass-border)",
                }}
              >
                <h3 style={{ color: "white", marginBottom: "20px" }}>
                  {myProfile
                    ? "Uredi svoj profil za cimere"
                    : "Kreiraj oglas / profil za cimera"}
                </h3>
                <p
                  style={{
                    color: "var(--text-gray)",
                    marginBottom: "20px",
                    fontSize: "14px",
                  }}
                >
                  {myProfile
                    ? "Ažuriraj svoje podatke i preferencije ili obriši profil ako si već pronašla cimera."
                    : "Da bi te drugi mogli pronaći, moraš unijeti osnovne podatke."}
                </p>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    marginBottom: "20px",
                  }}
                >
                  <div
                    style={{
                      width: "100px",
                      height: "100px",
                      borderRadius: "50%",
                      position: "relative",
                      overflow: "hidden",
                      border: "2px dashed var(--glass-border)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      backgroundColor: mySlikaUrl
                        ? "transparent"
                        : "rgba(255,255,255,0.1)",
                      backgroundImage: mySlikaUrl
                        ? `url(${mySlikaUrl})`
                        : "none",
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                  >
                    {!mySlikaUrl && (
                      <i
                        className="fa-solid fa-camera"
                        style={{ fontSize: "24px", color: "var(--text-gray)" }}
                      ></i>
                    )}
                    {uploadingSlika && (
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: "rgba(0,0,0,0.5)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          zIndex: 10,
                        }}
                      >
                        <i
                          className="fa-solid fa-spinner fa-spin"
                          style={{ color: "white" }}
                        ></i>
                      </div>
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      disabled={jeZakljucano}
                      onChange={handleUploadSlike}
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        opacity: 0,
                        cursor: "pointer",
                        zIndex: 20,
                      }}
                    />
                  </div>
                  <p
                    style={{
                      color: "var(--text-gray)",
                      fontSize: "12px",
                      marginTop: "5px",
                    }}
                  >
                    {slikaFile ? slikaFile.name : "Klikni da promijeniš sliku"}
                  </p>
                </div>

                <form
                  onSubmit={handleSave}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "15px",
                  }}
                >
                  <div>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "block",
                        marginBottom: "5px",
                      }}
                    >
                      Budžet (KM/mj)
                    </label>
                    <input
                      type="number"
                      value={budzet}
                      disabled={jeZakljucano}
                      onChange={(e) => setBudzet(e.target.value)}
                      required
                      placeholder="250"
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: "8px",
                        border: "1px solid #444",
                        background: "#222",
                        color: "white",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "block",
                        marginBottom: "5px",
                      }}
                    >
                      O sebi
                    </label>
                    <textarea
                      value={opis}
                      disabled={jeZakljucano}
                      onChange={(e) => setOpis(e.target.value)}
                      required
                      placeholder="Tražim cimerku..."
                      rows={3}
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: "8px",
                        border: "1px solid #444",
                        background: "#222",
                        color: "white",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "block",
                        marginBottom: "5px",
                      }}
                    >
                      Tagovi (odvoji zarezom)
                    </label>
                    <input
                      type="text"
                      value={tagovi}
                      disabled={jeZakljucano}
                      onChange={(e) => setTagovi(e.target.value)}
                      placeholder="Nepušač, Sport"
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: "8px",
                        border: "1px solid #444",
                        background: "#222",
                        color: "white",
                      }}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "block",
                        marginBottom: "5px",
                      }}
                    >
                      Pol
                    </label>
                    <select
                      value={pol}
                      disabled={jeZakljucano}
                      onChange={(e) => setPol(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: "8px",
                        border: "1px solid #444",
                        background: "#222",
                        color: "white",
                      }}
                    >
                      <option value="svejedno">Svejedno</option>
                      <option value="muski">Muški</option>
                      <option value="zenski">Ženski</option>
                    </select>
                  </div>
                  <div>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "block",
                        marginBottom: "5px",
                      }}
                    >
                      Tražim
                    </label>
                    <select
                      value={traziCimera}
                      disabled={jeZakljucano}
                      onChange={(e) => setTraziCimera(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: "8px",
                        border: "1px solid #444",
                        background: "#222",
                        color: "white",
                      }}
                    >
                      <option value="svejedno">Svejedno</option>
                      <option value="cimera">Cimera</option>
                      <option value="cimerku">Cimerku</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="datum-useljenja-dmy"
                      style={{
                        color: "var(--text-gray)",
                        display: "block",
                        marginBottom: "5px",
                      }}
                    >
                      Datum useljenja
                    </label>
                    <div
                      style={{
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                      }}
                    >
                      <input
                        id="datum-useljenja-dmy"
                        type="text"
                        inputMode="numeric"
                        placeholder="dd/mm/yyyy"
                        maxLength={10}
                        value={datumUseljenjaInput}
                        disabled={jeZakljucano}
                        onChange={(e) => {
                          const formatted = formatDmyTyping(e.target.value);
                          setDatumUseljenjaInput(formatted);
                          const parsed = dmyToIso(formatted);
                          setDatumUseljenja(
                            parsed.valid ? parsed.iso || "" : "",
                          );
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 40px 10px 10px",
                          borderRadius: "8px",
                          border: "1px solid #444",
                          background: "#222",
                          color: "white",
                        }}
                      />
                      <button
                        type="button"
                        disabled={jeZakljucano}
                        onClick={() => {
                          const picker = datePickerRef.current;
                          if (!picker) return;
                          if (typeof picker.showPicker === "function") {
                            picker.showPicker();
                          } else {
                            picker.click();
                          }
                        }}
                        title="Izaberi datum"
                        aria-label="Izaberi datum useljenja"
                        style={{
                          position: "absolute",
                          right: "8px",
                          background: "transparent",
                          border: "none",
                          color: "var(--text-gray)",
                          cursor: "pointer",
                          padding: "4px 6px",
                        }}
                      >
                        <i className="fa-regular fa-calendar"></i>
                      </button>
                      <input
                        ref={datePickerRef}
                        type="date"
                        tabIndex={-1}
                        value={datumUseljenja}
                        disabled={jeZakljucano}
                        onChange={(e) => {
                          const isoVal = e.target.value;
                          setDatumUseljenja(isoVal);
                          setDatumUseljenjaInput(isoToDmy(isoVal));
                        }}
                        style={{
                          position: "absolute",
                          opacity: 0,
                          pointerEvents: "none",
                          width: 0,
                          height: 0,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "block",
                        marginBottom: "5px",
                      }}
                    >
                      Lokacija
                    </label>
                    <input
                      type="text"
                      value={lokacija}
                      disabled={jeZakljucano}
                      onChange={(e) => setLokacija(e.target.value)}
                      placeholder="npr. Sarajevo, Grbavica"
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: "8px",
                        border: "1px solid #444",
                        background: "#222",
                        color: "white",
                      }}
                    />
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      marginTop: "10px",
                    }}
                  >
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={mirITisina}
                        disabled={jeZakljucano}
                        onChange={(e) => setMirITisina(e.target.checked)}
                        style={{ width: "18px", height: "18px" }}
                      />
                      Volim mir i tišinu
                    </label>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={zabave}
                        disabled={jeZakljucano}
                        onChange={(e) => setZabave(e.target.checked)}
                        style={{ width: "18px", height: "18px" }}
                      />
                      Volim zabave i druženja
                    </label>
                    <label
                      style={{
                        color: "var(--text-gray)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={ljubimci}
                        disabled={jeZakljucano}
                        onChange={(e) => setLjubimci(e.target.checked)}
                        style={{ width: "18px", height: "18px" }}
                      />
                      Imam/volim kućne ljubimce
                    </label>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: "10px",
                      color: "white",
                      alignItems: "center",
                      marginTop: "10px",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={pusac}
                      disabled={jeZakljucano}
                      onChange={(e) => setPusac(e.target.checked)}
                      style={{ width: "18px", height: "18px" }}
                    />
                    <label>Pušač</label>
                  </div>

                  <div
                    style={{ display: "flex", gap: "10px", marginTop: "10px" }}
                  >
                    {myProfile && (
                      <button
                        type="button"
                        disabled={jeZakljucano}
                        onClick={() => setIsEditingProfile(false)}
                        style={{
                          flex: 1,
                          padding: "12px",
                          background: "transparent",
                          color: "var(--text-gray)",
                          border: "1px solid var(--glass-border)",
                          borderRadius: "8px",
                          fontWeight: "bold",
                          cursor: "pointer",
                        }}
                      >
                        Otkaži
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={saving || jeZakljucano}
                      style={{
                        flex: 2,
                        padding: "12px",
                        background: "var(--primary-orange)",
                        color: "white",
                        border: "none",
                        borderRadius: "8px",
                        fontWeight: "bold",
                        cursor: "pointer",
                      }}
                    >
                      {saving ? "Čuvanje..." : "Sačuvaj profil"}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="matchmaking-layout">
                <p
                  style={{
                    textAlign: "center",
                    color: "var(--text-gray)",
                    marginBottom: "20px",
                  }}
                >
                  Povuci karticu lijevo/desno ili koristi dugmiće ispod.
                </p>

                <div className="card-stack-container">
                  {currentIndex >= cards.length ? (
                    <div
                      style={{
                        width: "100%",
                        maxWidth: "460px",
                        margin: "0 auto",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "14px",
                      }}
                    >
                      <EmptyState
                        icon="fa-face-smile-wink"
                        title={
                          hasActiveFilters
                            ? "Nema profila za odabrane filtere"
                            : "Nema više profila!"
                        }
                        description={
                          hasActiveFilters
                            ? "Pokušaj proširiti budžet ili ukloniti neke filtere da vidiš više studenata."
                            : "Trenutno nema studenata koji traže cimera."
                        }
                      />
                      {hasActiveFilters && (
                        <button
                          type="button"
                          disabled={jeZakljucano}
                          onClick={resetFilters}
                          style={{
                            padding: "10px 20px",
                            borderRadius: "12px",
                            border: "1px solid var(--primary-orange)",
                            background: "rgba(255, 87, 34, 0.16)",
                            color: "white",
                            fontWeight: 600,
                            fontSize: "14px",
                            cursor: "pointer",
                          }}
                        >
                          Poništi filtere
                        </button>
                      )}
                    </div>
                  ) : (
                    cards.map((card, index) => {
                      const isActive = index === currentIndex;
                      const isNext = index === currentIndex + 1;

                      if (!isActive && !isNext) return null;

                      let swipeClass = "";
                      if (isActive && swipeDirection === "left")
                        swipeClass = "swipe-left";
                      if (isActive && swipeDirection === "right")
                        swipeClass = "swipe-right";
                      if (isActive && swipeDirection === "up")
                        swipeClass = "swipe-up";

                      const dragStyle =
                        isActive && isDragging
                          ? {
                              transform: `translateX(${dragOffsetX}px) rotate(${dragOffsetX * 0.05}deg)`,
                              transition: "none",
                            }
                          : {};

                      return (
                        <div
                          key={card.id}
                          ref={isActive ? cardRef : null}
                          className={`match-card ${isActive ? "active-card" : ""} ${isNext ? "next-card" : ""} ${swipeClass}`}
                          style={{
                            display: isActive || isNext ? "flex" : "none",
                            ...dragStyle,
                          }}
                          onPointerDown={
                            isActive ? handlePointerDown : undefined
                          }
                          onPointerMove={
                            isActive ? handlePointerMove : undefined
                          }
                          onPointerUp={isActive ? handlePointerUp : undefined}
                        >
                          <div
                            className="match-img-container"
                            style={{ position: "relative" }}
                          >
                            <Image
                              src={card.slika}
                              alt="Profil"
                              fill
                              style={{ objectFit: "cover" }}
                              sizes="(max-width: 768px) 100vw, 400px"
                            />
                            <div className="match-gradient"></div>
                            <div className="match-info">
                              <h3>{card.ime}</h3>
                              <p>
                                <i className="fa-solid fa-location-dot"></i>{" "}
                                {card.grad}
                              </p>
                            </div>
                          </div>
                          <div className="match-details">
                            <div className="tags">
                              {card.tagovi.map((tag: string, i: number) => (
                                <span className="tag" key={i}>
                                  {tag}
                                </span>
                              ))}
                            </div>
                            <p className="match-bio">"{card.bio}"</p>
                            <div className="match-budget">
                              <span>Budžet:</span>{" "}
                              <strong>{card.budzet}</strong>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {currentIndex < cards.length && (
                  <div className="action-buttons">
                    <button
                      type="button"
                      disabled={jeZakljucano}
                      className="btn-action btn-reject"
                      onClick={() => handleSwipe("left")}
                      title="Odbij"
                    >
                      <i className="fa-solid fa-xmark"></i>
                    </button>
                    <button
                      type="button"
                      disabled={jeZakljucano}
                      className="btn-action btn-super"
                      onClick={() => handleSwipe("up")}
                      title="Sačuvaj za kasnije"
                    >
                      <i className="fa-solid fa-star"></i>
                    </button>
                    <button
                      type="button"
                      disabled={jeZakljucano}
                      className="btn-action btn-accept"
                      onClick={() => handleSwipe("right")}
                      title="Prihvati"
                    >
                      <i className="fa-solid fa-heart"></i>
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {matchedUser && (
          <div
            className="match-modal-overlay"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000,
              background: "rgba(10, 10, 22, 0.84)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "20px",
            }}
          >
            <div
              className="match-modal-card"
              style={{
                width: "100%",
                maxWidth: "430px",
                borderRadius: "26px",
                padding: "32px 24px",
                textAlign: "center",
                color: "white",
              }}
            >
              <div
                className="match-heart-badge"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "56px",
                  height: "56px",
                  borderRadius: "50%",
                  background: "rgba(255, 87, 34, 0.2)",
                  border: "1.5px solid var(--primary-orange)",
                  color: "var(--primary-orange)",
                  fontSize: "24px",
                  marginBottom: "16px",
                }}
              >
                <i className="fa-solid fa-heart"></i>
              </div>

              <h3
                style={{
                  fontSize: "25px",
                  margin: "0 0 8px 0",
                  fontWeight: 700,
                }}
              >
                Spojili ste se!
              </h3>
              <p
                style={{
                  color: "var(--text-gray)",
                  fontSize: "14px",
                  margin: "0 0 22px 0",
                  lineHeight: 1.5,
                }}
              >
                Spoj sa{" "}
                <strong style={{ color: "white" }}>{matchedUser.ime}</strong> (
                {matchedUser.grad})! Spoj je sačuvan u tvojim spojevima i
                porukama.
              </p>

              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: "14px",
                  marginBottom: "24px",
                }}
              >
                <div
                  style={{
                    width: "80px",
                    height: "80px",
                    borderRadius: "50%",
                    overflow: "hidden",
                    border: "2.5px solid var(--primary-orange)",
                    position: "relative",
                    background: "rgba(255,255,255,0.08)",
                    boxShadow: "0 8px 20px rgba(255, 87, 34, 0.25)",
                  }}
                >
                  <Image
                    src={
                      mySlikaUrl ||
                      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80"
                    }
                    alt="Tvoj profil"
                    fill
                    style={{ objectFit: "cover" }}
                    sizes="80px"
                  />
                </div>

                <i
                  className="fa-solid fa-sparkles match-spark-icon"
                  style={{ color: "#ffb088", fontSize: "20px" }}
                ></i>

                <div
                  style={{
                    width: "80px",
                    height: "80px",
                    borderRadius: "50%",
                    overflow: "hidden",
                    border: "2.5px solid var(--primary-orange)",
                    position: "relative",
                    boxShadow: "0 8px 20px rgba(255, 87, 34, 0.25)",
                  }}
                >
                  <Image
                    src={matchedUser.slika}
                    alt={matchedUser.ime}
                    fill
                    style={{ objectFit: "cover" }}
                    sizes="80px"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={startingFriendship}
                onClick={handleStartFriendship}
                className="btn-friendship-cta"
                style={{
                  width: "100%",
                  padding: "13px 18px",
                  borderRadius: "14px",
                  border: "none",
                  color: "white",
                  fontWeight: 700,
                  fontSize: "14.5px",
                  cursor: startingFriendship ? "not-allowed" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "9px",
                  marginBottom: "10px",
                }}
              >
                <i
                  className={`fa-solid ${
                    startingFriendship ? "fa-spinner fa-spin" : "fa-user-plus"
                  }`}
                ></i>
                <span>
                  {startingFriendship
                    ? "Otvaram razgovor..."
                    : "Započni prijateljstvo"}
                </span>
              </button>

              <button
                type="button"
                disabled={startingFriendship}
                onClick={() => {
                  setMatchedUser(null);
                  setShowMatchesSection(true);
                }}
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  borderRadius: "12px",
                  border: "1px solid var(--glass-border)",
                  background: "transparent",
                  color: "var(--text-gray)",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Nastavi dalje
              </button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
