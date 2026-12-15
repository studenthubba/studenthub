"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import {
  dohvatiStatusVerifikacije,
  posaljiVerifikaciju,
} from "../../lib/verifikacija";
import Header from "../Header";
import EmptyState from "../components/EmptyState";

// --- TIPOVI ZA VERIFIKACIJU ---
type StatusVerifikacije =
  | "nije_verificiran"
  | "na_cekanju"
  | "odobreno"
  | "odbijeno";

const STATUS_META: Record<
  StatusVerifikacije,
  { label: string; boja: string; bg: string; ikona: string }
> = {
  nije_verificiran: {
    label: "Nije verificiran",
    boja: "#B0B0C0",
    bg: "rgba(176,176,192,0.15)",
    ikona: "fa-circle-question",
  },
  na_cekanju: {
    label: "Na čekanju",
    boja: "#FFB020",
    bg: "rgba(255,176,32,0.15)",
    ikona: "fa-clock",
  },
  odobreno: {
    label: "Odobreno",
    boja: "#FF7849",
    bg: "rgba(255, 87, 34, 0.16)",
    ikona: "fa-certificate",
  },
  odbijeno: {
    label: "Odbijeno",
    boja: "#FF3B30",
    bg: "rgba(255,59,48,0.15)",
    ikona: "fa-circle-xmark",
  },
};

function OdobrenoBedzIkona({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ display: "block", flexShrink: 0 }}
    >
      <path
        d="M12 2.25L14.78 4.45L18.24 4.18L19.04 7.56L21.95 9.46L20.54 12.64L21.95 15.82L19.04 17.72L18.24 21.1L14.78 20.83L12 23.03L9.22 20.83L5.76 21.1L4.96 17.72L2.05 15.82L3.46 12.64L2.05 9.46L4.96 7.56L5.76 4.18L9.22 4.45L12 2.25Z"
        fill="#FF5722"
      />
      <path
        d="M8.5 12.6L10.8 14.9L15.7 9.9"
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function VerifikovaniBedz({
  naziv = "Verifikovan nalog",
}: {
  naziv?: string;
}) {
  return (
    <span
      title={naziv}
      aria-label={naziv}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "24px",
        height: "24px",
        borderRadius: "999px",
        background:
          "linear-gradient(135deg, rgba(255, 87, 34, 0.24), rgba(255, 138, 80, 0.12))",
        border: "1px solid rgba(255, 112, 67, 0.55)",
        boxShadow:
          "0 0 14px rgba(255, 87, 34, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
        backdropFilter: "blur(8px)",
        verticalAlign: "middle",
        flexShrink: 0,
      }}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: "block", flexShrink: 0 }}
      >
        <defs>
          <linearGradient
            id="orangeBadgeGrad"
            x1="2"
            y1="2"
            x2="22"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FF8A50" />
            <stop offset="100%" stopColor="#FF5722" />
          </linearGradient>
        </defs>
        <path
          d="M12 2.25L14.78 4.45L18.24 4.18L19.04 7.56L21.95 9.46L20.54 12.64L21.95 15.82L19.04 17.72L18.24 21.1L14.78 20.83L12 23.03L9.22 20.83L5.76 21.1L4.96 17.72L2.05 15.82L3.46 12.64L2.05 9.46L4.96 7.56L5.76 4.18L9.22 4.45L12 2.25Z"
          fill="url(#orangeBadgeGrad)"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.2"
        />
        <path
          d="M8.5 12.6L10.8 14.9L15.7 9.9"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

const CROP_SIZE = 260;
const OUTPUT_SIZE = 400;

export default function ProfilPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [profil, setProfil] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sacuvani, setSacuvani] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [mojiOglasi, setMojiOglasi] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [fakulteti, setFakulteti] = useState<any[]>([]);

  // Stanja za formu
  const [ime, setIme] = useState("");
  const [prezime, setPrezime] = useState("");
  const [email, setEmail] = useState("");
  const [telefon, setTelefon] = useState("");
  const [fakultetId, setFakultetId] = useState("");
  const [grad, setGrad] = useState("");
  const [slikaUrl, setSlikaUrl] = useState("");

  // --- STANJA ZA CROP I ZUMIRANJE AVATARA ---
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropImageMeta, setCropImageMeta] = useState({
    width: 1,
    height: 1,
    baseScale: 1,
  });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });

  // --- STANJA ZA VERIFIKACIJU ---
  const [statusVerifikacije, setStatusVerifikacije] =
    useState<StatusVerifikacije>("nije_verificiran");
  const [modalVerifikacijaOpen, setModalVerifikacijaOpen] = useState(false);

  // Stanja za formu unutar modala
  const [verifikacijaIndeks, setVerifikacijaIndeks] = useState<File | null>(
    null,
  );
  const [verifikacijaPotvrda, setVerifikacijaPotvrda] = useState<File | null>(
    null,
  );
  const [verifikacijaNapomena, setVerifikacijaNapomena] = useState("");
  const [verifikacijaSubmitting, setVerifikacijaSubmitting] = useState(false);
  const [verifikacijaGreska, setVerifikacijaGreska] = useState<string | null>(
    null,
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    const fetchProfil = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push("/");
        return;
      }

      // Uzimamo fakultete za dropdown
      const { data: fakultetiData } = await supabase
        .from("fakulteti")
        .select("*")
        .order("naziv", { ascending: true });
      if (fakultetiData) setFakulteti(fakultetiData);

      // Uzimamo podatke o korisniku
      const { data } = await supabase
        .from("korisnici")
        .select("*")
        .eq("auth_user_id", session.user.id)
        .single();

      if (data) {
        setProfil(data);
        setUser(session.user);

        setIme(data.ime || "");
        setPrezime(data.prezime || "");
        setEmail(data.email || "");
        setTelefon(data.telefon || "");
        setFakultetId(data.fakultet_id?.toString() || "");
        setGrad(data.grad || "");
        setSlikaUrl(data.slika_url || "");

        const { data: oglasiData } = await supabase
          .from("oglas")
          .select("*")
          .eq("korisnik_id", data.id)
          .order("datum_objave", { ascending: false });
        if (oglasiData) setMojiOglasi(oglasiData);

        if (data.uloga === "student") {
          const trenutniStatus = await dohvatiStatusVerifikacije(data.id);
          setStatusVerifikacije(
            data.is_verifikovan ? "odobreno" : trenutniStatus,
          );

          const { data: sacuvaniData } = await supabase
            .from("sacuvani_oglasi")
            .select(`id, oglas:oglas_id (id, naslov, cijena, tip, lokacija)`)
            .eq("korisnik_id", data.id);
          if (sacuvaniData) setSacuvani(sacuvaniData);
        } else if (data.is_verifikovan) {
          setStatusVerifikacije("odobreno");
        }
      }
      setLoading(false);
    };

    fetchProfil();
  }, [supabase, router]);

  const clampOffset = (
    nextX: number,
    nextY: number,
    nextZoom: number,
    meta = cropImageMeta,
  ) => {
    const renderedW = meta.width * meta.baseScale * nextZoom;
    const renderedH = meta.height * meta.baseScale * nextZoom;
    const maxOffsetX = Math.max(0, (renderedW - CROP_SIZE) / 2);
    const maxOffsetY = Math.max(0, (renderedH - CROP_SIZE) / 2);

    return {
      x: Math.min(maxOffsetX, Math.max(-maxOffsetX, nextX)),
      y: Math.min(maxOffsetY, Math.max(-maxOffsetY, nextY)),
    };
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const img = new window.Image();
      img.onload = () => {
        const baseScale = Math.max(
          CROP_SIZE / img.naturalWidth,
          CROP_SIZE / img.naturalHeight,
        );
        setCropImageMeta({
          width: img.naturalWidth,
          height: img.naturalHeight,
          baseScale,
        });
        setCropImageSrc(result);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setCropModalOpen(true);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleZoomChange = (nextZoomValue: number) => {
    const clampedZoom = Math.min(
      3,
      Math.max(1, Number(nextZoomValue.toFixed(2))),
    );
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(
      clampOffset(
        dragStartRef.current.offsetX + dx,
        dragStartRef.current.offsetY + dy,
        zoom,
      ),
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.12 : -0.12;
    handleZoomChange(zoom + step);
  };

  const handleSaveCroppedAvatar = async () => {
    if (!cropImageSrc || !profil) return;
    setUploading(true);

    try {
      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Greška pri učitavanju slike."));
        img.src = cropImageSrc;
      });

      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas kontekst nije dostupan.");

      const scaleFactor = OUTPUT_SIZE / CROP_SIZE;
      const drawW =
        img.naturalWidth * cropImageMeta.baseScale * zoom * scaleFactor;
      const drawH =
        img.naturalHeight * cropImageMeta.baseScale * zoom * scaleFactor;
      const drawX = (OUTPUT_SIZE - drawW) / 2 + offset.x * scaleFactor;
      const drawY = (OUTPUT_SIZE - drawH) / 2 + offset.y * scaleFactor;

      ctx.clearRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        OUTPUT_SIZE / 2,
        OUTPUT_SIZE / 2,
        OUTPUT_SIZE / 2,
        0,
        Math.PI * 2,
      );
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png", 0.95),
      );
      if (!blob) throw new Error("Nije moguće generisati sliku.");

      const fileName = `${profil.id}-${Date.now()}.png`;
      const { error: uploadError } = await supabase.storage
        .from("avatari")
        .upload(fileName, blob, { contentType: "image/png" });

      if (uploadError) {
        alert("Greška pri uploadu slike: " + uploadError.message);
        setUploading(false);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatari").getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from("korisnici")
        .update({ slika_url: publicUrl })
        .eq("id", profil.id);

      if (updateError) {
        alert("Greška pri čuvanju slike: " + updateError.message);
      } else {
        setSlikaUrl(publicUrl);
        setCropModalOpen(false);
        setCropImageSrc(null);
        alert("Profilna slika uspješno sačuvana!");
      }
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Došlo je do greške pri obradi slike.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSacuvaj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profil) return;
    setSaving(true);

    const čistTelefon = telefon.trim() || null;

    const { error } = await supabase
      .from("korisnici")
      .update({
        ime: ime.trim(),
        prezime: prezime.trim(),
        telefon: čistTelefon,
        fakultet_id: fakultetId ? parseInt(fakultetId, 10) : null,
        grad: grad.trim(),
      })
      .eq("id", profil.id);

    setSaving(false);

    if (error) {
      alert("Greška pri čuvanju: " + error.message);
      return;
    }

    setProfil((prev: Record<string, unknown> | null) =>
      prev
        ? {
            ...prev,
            ime: ime.trim(),
            prezime: prezime.trim(),
            telefon: čistTelefon,
            fakultet_id: fakultetId ? parseInt(fakultetId, 10) : null,
            grad: grad.trim(),
          }
        : prev,
    );
    alert("Podaci su uspješno sačuvani!");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const handleUkloniSacuvani = async (id: number) => {
    const { error } = await supabase
      .from("sacuvani_oglasi")
      .delete()
      .eq("id", id);
    if (!error) setSacuvani(sacuvani.filter((item) => item.id !== id));
  };

  const handlePosaljiVerifikaciju = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifikacijaGreska(null);
    if (!verifikacijaIndeks || !verifikacijaPotvrda) {
      setVerifikacijaGreska("Molimo priložite oba dokumenta.");
      return;
    }
    if (!profil?.id) {
      setVerifikacijaGreska("Korisnički profil nije pronađen.");
      return;
    }
    const validirajFajl = (f: File) => {
      if (f.size > 5 * 1024 * 1024) return "Fajl je prevelik (max 5MB).";
      const ok = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!ok.includes(f.type))
        return "Dozvoljeni formati: JPG, PNG, WEBP, PDF.";
      return null;
    };
    const err1 = validirajFajl(verifikacijaIndeks);
    const err2 = validirajFajl(verifikacijaPotvrda);
    if (err1 || err2) {
      setVerifikacijaGreska(err1 || err2!);
      return;
    }

    setVerifikacijaSubmitting(true);
    const resIndeks = await posaljiVerifikaciju(
      profil.id,
      "indeks",
      verifikacijaIndeks,
      verifikacijaNapomena,
    );
    if (resIndeks.error) {
      setVerifikacijaSubmitting(false);
      setVerifikacijaGreska(resIndeks.error);
      return;
    }

    const resPotvrda = await posaljiVerifikaciju(
      profil.id,
      "potvrda_o_upisu",
      verifikacijaPotvrda,
      verifikacijaNapomena,
    );
    setVerifikacijaSubmitting(false);

    if (resPotvrda.error) {
      setVerifikacijaGreska(resPotvrda.error);
      return;
    }

    const noviStatus = await dohvatiStatusVerifikacije(profil.id);
    setStatusVerifikacije(
      noviStatus === "nije_verificiran" ? "na_cekanju" : noviStatus,
    );
    setModalVerifikacijaOpen(false);
    setVerifikacijaIndeks(null);
    setVerifikacijaPotvrda(null);
    setVerifikacijaNapomena("");
    alert("Zahtjev za verifikaciju je uspješno poslan!");
  };

  if (loading) {
    return (
      <>
        <div className="background-shapes">
          <div className="shape shape-1"></div>
          <div className="shape shape-2"></div>
          <div className="shape shape-3"></div>
        </div>
        <Header />
        <main className="main-content">
          <div className="skeleton-container">
            <div className="skeleton-avatar skeleton-pulse"></div>
            <div
              className="skeleton-text skeleton-pulse"
              style={{ width: "200px", height: "24px", marginBottom: "10px" }}
            ></div>
            <div
              className="skeleton-text skeleton-pulse"
              style={{ width: "150px", height: "16px" }}
            ></div>
            <div
              className="skeleton-card skeleton-pulse"
              style={{ marginTop: "40px" }}
            >
              <div
                className="skeleton-text skeleton-pulse"
                style={{ width: "30%", height: "16px" }}
              ></div>
            </div>
          </div>
        </main>
      </>
    );
  }

  const jeVerifikovan =
    Boolean(profil?.is_verifikovan) || statusVerifikacije === "odobreno";
  const meta = jeVerifikovan
    ? STATUS_META.odobreno
    : STATUS_META[statusVerifikacije];
  const jeFirma = profil?.uloga === "firma";

  const ukupnoOglasa = mojiOglasi.length;
  const aktivniOglasi = mojiOglasi.filter((o) => o.status === "aktivan").length;
  const ukupnoPregleda = mojiOglasi.reduce(
    (sum, o) => sum + (o.broj_pregleda || 0),
    0,
  );

  const renderedCropW = cropImageMeta.width * cropImageMeta.baseScale * zoom;
  const renderedCropH = cropImageMeta.height * cropImageMeta.baseScale * zoom;

  return (
    <>
      <div className="background-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>
      <Header />
      <main className="main-content">
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginBottom: "40px",
            marginTop: "20px",
          }}
        >
          {/* AVATAR */}
          <div
            style={{
              width: "120px",
              height: "120px",
              position: "relative",
              marginBottom: "15px",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                position: "relative",
                overflow: "hidden",
                border: jeVerifikovan
                  ? "3px solid rgba(255, 112, 67, 0.75)"
                  : "4px solid rgba(255,255,255,0.1)",
                boxShadow: jeVerifikovan
                  ? "0 10px 30px rgba(255, 87, 34, 0.42)"
                  : "0 10px 30px rgba(255, 87, 34, 0.3)",
              }}
            >
              {slikaUrl ? (
                <Image
                  src={slikaUrl}
                  alt="Profil"
                  fill
                  style={{ objectFit: "cover" }}
                  sizes="120px"
                />
              ) : (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    backgroundColor: "#1E1E32",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "50px",
                    color: "white",
                    fontWeight: "bold",
                  }}
                >
                  {profil?.ime ? profil.ime.charAt(0).toUpperCase() : "K"}
                </div>
              )}
            </div>

            {/* DUGME ZA KAMERU */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Promijeni profilnu sliku"
              style={{
                position: "absolute",
                bottom: "2px",
                right: "2px",
                background: "#FF5722",
                border: "3px solid #0a0a16",
                width: "38px",
                height: "38px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
                fontSize: "16px",
                cursor: "pointer",
                zIndex: 10,
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.45)",
              }}
            >
              {uploading ? (
                <i className="fa-solid fa-spinner fa-spin"></i>
              ) : (
                <i className="fa-solid fa-camera"></i>
              )}
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept="image/*"
              style={{ display: "none" }}
            />
          </div>

          <div
            style={{
              fontSize: "24px",
              fontWeight: "700",
              marginBottom: "5px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: "8px",
              color: "white",
            }}
          >
            <span>
              {profil?.ime} {profil?.prezime}
            </span>
            {jeVerifikovan && <VerifikovaniBedz />}
          </div>
          <p style={{ color: "#B0B0C0", fontSize: "14px" }}>
            {jeFirma ? "Firma" : "Student"}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "800px",
            margin: "0 auto",
          }}
        >
          {/* VERIFIKACIJA */}
          {profil?.uloga === "student" && (
            <div
              style={{
                background: "rgba(255,255,255,0.04)",
                borderRadius: "20px",
                padding: "20px",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <h3
                style={{
                  fontSize: "16px",
                  color: "#FF5722",
                  marginBottom: "15px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  borderBottom: "1px solid rgba(255,255,255,0.1)",
                  paddingBottom: "10px",
                }}
              >
                <i className="fa-solid fa-shield-halved"></i> Verifikacija
                studenta
              </h3>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "8px 14px",
                    borderRadius: "999px",
                    background: meta.bg,
                    border: jeVerifikovan
                      ? "1px solid rgba(255, 112, 67, 0.4)"
                      : "none",
                    color: meta.boja,
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  {jeVerifikovan ? (
                    <OdobrenoBedzIkona size={16} />
                  ) : (
                    <i className={`fa-solid ${meta.ikona}`}></i>
                  )}{" "}
                  {meta.label}
                </div>
                {!jeVerifikovan &&
                  (statusVerifikacije === "nije_verificiran" ||
                    statusVerifikacije === "odbijeno") && (
                    <button
                      type="button"
                      onClick={() => setModalVerifikacijaOpen(true)}
                      style={{
                        background: "var(--primary-orange)",
                        color: "white",
                        border: "none",
                        padding: "10px 18px",
                        borderRadius: "10px",
                        fontWeight: 600,
                        cursor: "pointer",
                        boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                      }}
                    >
                      <i
                        className="fa-solid fa-paper-plane"
                        style={{ marginRight: 8 }}
                      ></i>{" "}
                      Verifikuj se
                    </button>
                  )}
              </div>
              {!jeVerifikovan && statusVerifikacije === "na_cekanju" && (
                <p style={{ marginTop: 12, fontSize: 13, color: "#B0B0C0" }}>
                  Tvoj zahtjev je poslan. Admin će ga pregledati u najkraćem
                  roku.
                </p>
              )}
            </div>
          )}

          {/* DASHBOARD OBJAVLJENIH OGLASA */}
          <div
            style={{
              background: "rgba(255,255,255,0.04)",
              borderRadius: "20px",
              padding: "20px",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <h3
              style={{
                fontSize: "16px",
                color: "#FF5722",
                marginBottom: "15px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                borderBottom: "1px solid rgba(255,255,255,0.1)",
                paddingBottom: "10px",
              }}
            >
              <i className="fa-solid fa-chart-line"></i>{" "}
              {jeFirma ? "Dashboard firme" : "Dashboard oglasa"}
            </h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: "15px",
                marginBottom: "20px",
              }}
            >
              <div
                style={{
                  background: "rgba(255,87,34,0.1)",
                  border: "1px solid rgba(255,87,34,0.2)",
                  borderRadius: "12px",
                  padding: "15px",
                  textAlign: "center",
                }}
              >
                <h4
                  style={{
                    fontSize: "24px",
                    color: "var(--primary-orange)",
                    margin: "0 0 5px 0",
                  }}
                >
                  {ukupnoOglasa}
                </h4>
                <p style={{ fontSize: "12px", color: "#B0B0C0", margin: 0 }}>
                  Ukupno oglasa
                </p>
              </div>
              <div
                style={{
                  background: "rgba(46,204,113,0.1)",
                  border: "1px solid rgba(46,204,113,0.2)",
                  borderRadius: "12px",
                  padding: "15px",
                  textAlign: "center",
                }}
              >
                <h4
                  style={{
                    fontSize: "24px",
                    color: "#2ECC71",
                    margin: "0 0 5px 0",
                  }}
                >
                  {aktivniOglasi}
                </h4>
                <p style={{ fontSize: "12px", color: "#B0B0C0", margin: 0 }}>
                  Aktivni oglasi
                </p>
              </div>
              <div
                style={{
                  background: "rgba(37,117,252,0.1)",
                  border: "1px solid rgba(37,117,252,0.2)",
                  borderRadius: "12px",
                  padding: "15px",
                  textAlign: "center",
                }}
              >
                <h4
                  style={{
                    fontSize: "24px",
                    color: "#2575fc",
                    margin: "0 0 5px 0",
                  }}
                >
                  {ukupnoPregleda}
                </h4>
                <p style={{ fontSize: "12px", color: "#B0B0C0", margin: 0 }}>
                  Ukupno pregleda
                </p>
              </div>
            </div>

            <h4
              style={{
                fontSize: "14px",
                color: "white",
                marginBottom: "10px",
              }}
            >
              {jeFirma ? "Vaši oglasi" : "Moji objavljeni oglasi"}
            </h4>

            {mojiOglasi.length === 0 ? (
              <EmptyState
                icon="fa-folder-open"
                title="Još uvijek nemate objavljenih oglasa"
                description="Objavi prvi oglas i prati aktivnost i broj pregleda na jednom mjestu."
                compact
                actionLabel="Objavi prvi oglas"
                actionHref="/dodaj"
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                {mojiOglasi.map((oglas) => (
                  <div
                    key={oglas.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "rgba(255,255,255,0.03)",
                      padding: "15px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.05)",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: "200px" }}>
                      <h4
                        style={{
                          fontSize: "15px",
                          marginBottom: "4px",
                          color: "white",
                        }}
                      >
                        {oglas.naslov}
                      </h4>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#B0B0C0",
                          margin: 0,
                        }}
                      >
                        <i
                          className="fa-solid fa-location-dot"
                          style={{ marginRight: 4 }}
                        ></i>
                        {oglas.grad || oglas.lokacija || "Nepoznato"} •
                        <span style={{ marginLeft: 5 }}>
                          {oglas.broj_pregleda || 0} pregleda
                        </span>{" "}
                        •
                        <span
                          style={{
                            marginLeft: 5,
                            color:
                              oglas.status === "aktivan"
                                ? "#2ECC71"
                                : "#FF3B30",
                          }}
                        >
                          {oglas.status === "aktivan" ? "Aktivan" : "Neaktivan"}
                        </span>
                      </p>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: "10px",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          background: "rgba(255,255,255,0.05)",
                          padding: "6px 12px",
                          borderRadius: "8px",
                          fontSize: "13px",
                          fontWeight: "600",
                          color: "var(--primary-orange)",
                        }}
                      >
                        {oglas.cijena ? `${oglas.cijena} KM` : "Dogovor"}
                      </span>
                      <Link
                        href={`/oglas/${oglas.id}`}
                        style={{
                          background: "rgba(255,255,255,0.1)",
                          color: "white",
                          border: "none",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          cursor: "pointer",
                          textDecoration: "none",
                          fontSize: "12px",
                          display: "flex",
                          alignItems: "center",
                        }}
                        title="Pogledaj oglas"
                      >
                        <i className="fa-solid fa-eye"></i>
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          if (
                            confirm(
                              "Da li ste sigurni da želite obrisati ovaj oglas?",
                            )
                          ) {
                            await supabase
                              .from("oglas")
                              .delete()
                              .eq("id", oglas.id);
                            setMojiOglasi(
                              mojiOglasi.filter((o) => o.id !== oglas.id),
                            );
                          }
                        }}
                        style={{
                          background: "rgba(255,59,48,0.15)",
                          color: "#FF3B30",
                          border: "none",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          cursor: "pointer",
                          fontSize: "12px",
                          display: "flex",
                          alignItems: "center",
                        }}
                        title="Obriši oglas"
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* FORMA ZA LIČNE PODATKE */}
          <form
            onSubmit={handleSacuvaj}
            style={{
              background: "rgba(255,255,255,0.04)",
              borderRadius: "20px",
              padding: "20px",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <h3
              style={{
                fontSize: "16px",
                color: "#FF5722",
                marginBottom: "15px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                borderBottom: "1px solid rgba(255,255,255,0.1)",
                paddingBottom: "10px",
              }}
            >
              <i className="fa-solid fa-user-pen"></i> Lični podaci
            </h3>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginBottom: "15px",
              }}
            >
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>Ime</label>
              <input
                type="text"
                value={ime}
                onChange={(e) => setIme(e.target.value)}
                required
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: "12px 15px",
                  borderRadius: "10px",
                  color: "white",
                  fontSize: "14px",
                  outline: "none",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginBottom: "15px",
              }}
            >
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>
                Prezime
              </label>
              <input
                type="text"
                value={prezime}
                onChange={(e) => setPrezime(e.target.value)}
                required
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: "12px 15px",
                  borderRadius: "10px",
                  color: "white",
                  fontSize: "14px",
                  outline: "none",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginBottom: "15px",
              }}
            >
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>
                Email adresa
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: "12px 15px",
                  borderRadius: "10px",
                  color: "white",
                  fontSize: "14px",
                  outline: "none",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginBottom: "15px",
              }}
            >
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>
                Broj telefona
              </label>
              <input
                type="tel"
                value={telefon}
                onChange={(e) => setTelefon(e.target.value)}
                placeholder="Npr. +387 61 123 456"
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: "12px 15px",
                  borderRadius: "10px",
                  color: "white",
                  fontSize: "14px",
                  outline: "none",
                }}
              />
            </div>

            {profil?.uloga === "student" && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  marginBottom: "15px",
                }}
              >
                <label style={{ fontSize: "13px", color: "#B0B0C0" }}>
                  Fakultet
                </label>
                <select
                  value={fakultetId}
                  onChange={(e) => setFakultetId(e.target.value)}
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    padding: "12px 15px",
                    borderRadius: "10px",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                    cursor: "pointer",
                  }}
                >
                  <option value="">Izaberi fakultet</option>
                  {fakulteti.map((fakultet) => (
                    <option key={fakultet.id} value={fakultet.id}>
                      {fakultet.naziv}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {jeFirma && (
              <>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    marginBottom: "15px",
                  }}
                >
                  <label style={{ fontSize: "13px", color: "#B0B0C0" }}>
                    PIB
                  </label>
                  <input
                    type="text"
                    defaultValue={profil?.pib || ""}
                    readOnly
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      padding: "12px 15px",
                      borderRadius: "10px",
                      color: "white",
                      fontSize: "14px",
                      outline: "none",
                      opacity: 0.7,
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    marginBottom: "15px",
                  }}
                >
                  <label style={{ fontSize: "13px", color: "#B0B0C0" }}>
                    Adresa firme
                  </label>
                  <input
                    type="text"
                    defaultValue={profil?.adresa || ""}
                    readOnly
                    style={{
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      padding: "12px 15px",
                      borderRadius: "10px",
                      color: "white",
                      fontSize: "14px",
                      outline: "none",
                      opacity: 0.7,
                    }}
                  />
                </div>
              </>
            )}

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginBottom: "15px",
              }}
            >
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>Grad</label>
              <input
                type="text"
                value={grad}
                onChange={(e) => setGrad(e.target.value)}
                required
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: "12px 15px",
                  borderRadius: "10px",
                  color: "white",
                  fontSize: "14px",
                  outline: "none",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              style={{
                width: "100%",
                background: "var(--primary-orange)",
                color: "white",
                border: "none",
                padding: "12px",
                borderRadius: "10px",
                fontWeight: "600",
                cursor: saving ? "not-allowed" : "pointer",
                boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                opacity: saving ? 0.7 : 1,
              }}
            >
              <i className="fa-solid fa-floppy-disk"></i>{" "}
              {saving ? "Čuvanje..." : "Sačuvaj izmjene"}
            </button>
          </form>

          {/* SAČUVANI OGLASI */}
          {profil?.uloga === "student" && (
            <div
              style={{
                background: "rgba(255,255,255,0.04)",
                borderRadius: "20px",
                padding: "20px",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <h3
                style={{
                  fontSize: "16px",
                  color: "#FF5722",
                  marginBottom: "15px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  borderBottom: "1px solid rgba(255,255,255,0.1)",
                  paddingBottom: "10px",
                }}
              >
                <i className="fa-regular fa-heart"></i> Sačuvani oglasi
              </h3>

              {sacuvani.length === 0 ? (
                <EmptyState
                  icon="fa-heart"
                  title="Još uvijek nemate sačuvanih oglasa"
                  description="Sačuvaj oglase koji ti se sviđaju kako bi ih lako pronašla kasnije."
                  compact
                  actionLabel="Pregledaj oglase"
                  actionHref="/svioglasi"
                />
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  {sacuvani.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        background: "rgba(255,255,255,0.03)",
                        padding: "15px",
                        borderRadius: "10px",
                        border: "1px solid rgba(255,255,255,0.05)",
                      }}
                    >
                      <Link
                        href={`/oglas/${item.oglas?.id}`}
                        style={{
                          textDecoration: "none",
                          color: "white",
                          flex: 1,
                        }}
                      >
                        <h4 style={{ fontSize: "16px", marginBottom: "5px" }}>
                          {item.oglas?.naslov}
                        </h4>
                        <p style={{ fontSize: "12px", color: "#B0B0C0" }}>
                          {item.oglas?.lokacija} • {item.oglas?.cijena} KM
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleUkloniSacuvani(item.id)}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#FF3B30",
                          cursor: "pointer",
                          fontSize: "18px",
                          padding: "5px",
                        }}
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: "100%",
              marginTop: "10px",
              background: "transparent",
              color: "#FF3B30",
              border: "1px solid rgba(255, 59, 48, 0.3)",
              padding: "12px",
              borderRadius: "10px",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            <i className="fa-solid fa-right-from-bracket"></i> Odjavi se
          </button>
        </div>
      </main>

      {/* MODAL ZA CROP I ZUMIRANJE SLIKE PROFILA */}
      {cropModalOpen && cropImageSrc && (
        <div
          onClick={() => !uploading && setCropModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 110,
            padding: 20,
            backdropFilter: "blur(6px)",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#141428",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 20,
              padding: 24,
              width: "100%",
              maxWidth: 420,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
              boxShadow: "0 20px 60px rgba(0,0,0,0.55)",
            }}
          >
            <div
              style={{
                width: "100%",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h3
                style={{
                  fontSize: 18,
                  color: "#FF5722",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  margin: 0,
                }}
              >
                <i className="fa-solid fa-crop"></i> Uredi profilnu sliku
              </h3>
              <button
                type="button"
                onClick={() => !uploading && setCropModalOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#B0B0C0",
                  fontSize: 20,
                  cursor: "pointer",
                }}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <p
              style={{
                fontSize: 12,
                color: "#B0B0C0",
                margin: 0,
                textAlign: "center",
              }}
            >
              Prevuci sliku unutar kruga i prilagodi zum.
            </p>

            {/* KRUŽNI CROP OKVIR */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onWheel={handleWheelZoom}
              style={{
                width: CROP_SIZE,
                height: CROP_SIZE,
                borderRadius: "50%",
                position: "relative",
                overflow: "hidden",
                border: "3px solid #FF5722",
                boxShadow: "0 0 0 6px rgba(255, 87, 34, 0.16)",
                cursor: isDragging ? "grabbing" : "grab",
                touchAction: "none",
                userSelect: "none",
                background: "#0a0a16",
              }}
            >
              <img
                src={cropImageSrc}
                alt="Pregled za crop"
                draggable={false}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: renderedCropW,
                  height: renderedCropH,
                  maxWidth: "none",
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                  pointerEvents: "none",
                }}
              />
            </div>

            {/* KONTROLE ZUMA */}
            <div
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.2)}
                style={{
                  background: "rgba(255,255,255,0.08)",
                  color: "white",
                  border: "1px solid rgba(255,255,255,0.12)",
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  cursor: "pointer",
                }}
                title="Umanji"
              >
                <i className="fa-solid fa-minus"></i>
              </button>

              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                style={{
                  flex: 1,
                  accentColor: "#FF5722",
                  cursor: "pointer",
                }}
              />

              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.2)}
                style={{
                  background: "rgba(255,255,255,0.08)",
                  color: "white",
                  border: "1px solid rgba(255,255,255,0.12)",
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  cursor: "pointer",
                }}
                title="Zumiraj"
              >
                <i className="fa-solid fa-plus"></i>
              </button>

              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                style={{
                  background: "rgba(255,255,255,0.08)",
                  color: "#B0B0C0",
                  border: "1px solid rgba(255,255,255,0.12)",
                  padding: "0 10px",
                  height: 34,
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Reset
              </button>
            </div>

            <div
              style={{ display: "flex", gap: 10, width: "100%", marginTop: 4 }}
            >
              <button
                type="button"
                onClick={() => setCropModalOpen(false)}
                disabled={uploading}
                style={{
                  flex: 1,
                  background: "transparent",
                  color: "#B0B0C0",
                  border: "1px solid rgba(255,255,255,0.15)",
                  padding: 12,
                  borderRadius: 10,
                  fontWeight: 600,
                  cursor: uploading ? "not-allowed" : "pointer",
                }}
              >
                Otkaži
              </button>
              <button
                type="button"
                onClick={handleSaveCroppedAvatar}
                disabled={uploading}
                style={{
                  flex: 2,
                  background: "var(--primary-orange)",
                  color: "white",
                  border: "none",
                  padding: 12,
                  borderRadius: 10,
                  fontWeight: 600,
                  cursor: uploading ? "not-allowed" : "pointer",
                  opacity: uploading ? 0.7 : 1,
                  boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                }}
              >
                {uploading ? (
                  <>
                    <i
                      className="fa-solid fa-spinner fa-spin"
                      style={{ marginRight: 8 }}
                    ></i>{" "}
                    Čuvam...
                  </>
                ) : (
                  <>
                    <i
                      className="fa-solid fa-check"
                      style={{ marginRight: 8 }}
                    ></i>{" "}
                    Sačuvaj sliku
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ZA VERIFIKACIJU */}
      {modalVerifikacijaOpen && (
        <div
          onClick={() =>
            !verifikacijaSubmitting && setModalVerifikacijaOpen(false)
          }
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: 20,
            backdropFilter: "blur(6px)",
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handlePosaljiVerifikaciju}
            style={{
              background: "#141428",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 20,
              padding: 25,
              width: "100%",
              maxWidth: 480,
              display: "flex",
              flexDirection: "column",
              gap: 15,
              boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 5,
              }}
            >
              <h3
                style={{
                  fontSize: 18,
                  color: "#FF5722",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <i className="fa-solid fa-shield-halved"></i> Verifikacija
                studenta
              </h3>
              <button
                type="button"
                onClick={() =>
                  !verifikacijaSubmitting && setModalVerifikacijaOpen(false)
                }
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#B0B0C0",
                  fontSize: 20,
                  cursor: "pointer",
                }}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <p style={{ fontSize: 13, color: "#B0B0C0", lineHeight: 1.5 }}>
              Priložite kopiju indeksa i potvrdu o upisu kako bismo potvrdili
              status studenta.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: 13, color: "#B0B0C0" }}>
                Indeks (JPG, PNG, PDF — max 5MB) *
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) =>
                  setVerifikacijaIndeks(e.target.files?.[0] ?? null)
                }
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px dashed rgba(255,255,255,0.2)",
                  padding: "14px",
                  borderRadius: "10px",
                  color: "white",
                  fontSize: "13px",
                  cursor: "pointer",
                  width: "100%",
                }}
              />
              {verifikacijaIndeks && (
                <span style={{ fontSize: 12, color: "#2ECC71" }}>
                  <i className="fa-solid fa-check"></i>{" "}
                  {verifikacijaIndeks.name}
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: 13, color: "#B0B0C0" }}>
                Potvrda o upisu (JPG, PNG, PDF — max 5MB) *
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) =>
                  setVerifikacijaPotvrda(e.target.files?.[0] ?? null)
                }
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px dashed rgba(255,255,255,0.2)",
                  padding: "14px",
                  borderRadius: "10px",
                  color: "white",
                  fontSize: "13px",
                  cursor: "pointer",
                  width: "100%",
                }}
              />
              {verifikacijaPotvrda && (
                <span style={{ fontSize: 12, color: "#2ECC71" }}>
                  <i className="fa-solid fa-check"></i>{" "}
                  {verifikacijaPotvrda.name}
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: 13, color: "#B0B0C0" }}>
                Napomena (opciono)
              </label>
              <textarea
                value={verifikacijaNapomena}
                onChange={(e) => setVerifikacijaNapomena(e.target.value)}
                rows={3}
                placeholder="Npr. broj indeksa, dodatne informacije..."
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: "12px 15px",
                  borderRadius: 10,
                  color: "white",
                  fontSize: 14,
                  outline: "none",
                  resize: "vertical",
                  fontFamily: "inherit",
                }}
              />
            </div>

            {verifikacijaGreska && (
              <div
                style={{
                  background: "rgba(255,59,48,0.15)",
                  color: "#FF3B30",
                  padding: "10px 12px",
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                <i className="fa-solid fa-triangle-exclamation"></i>{" "}
                {verifikacijaGreska}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 5 }}>
              <button
                type="button"
                onClick={() => setModalVerifikacijaOpen(false)}
                disabled={verifikacijaSubmitting}
                style={{
                  flex: 1,
                  background: "transparent",
                  color: "#B0B0C0",
                  border: "1px solid rgba(255,255,255,0.15)",
                  padding: 12,
                  borderRadius: 10,
                  fontWeight: 600,
                  cursor: verifikacijaSubmitting ? "not-allowed" : "pointer",
                }}
              >
                Otkaži
              </button>
              <button
                type="submit"
                disabled={verifikacijaSubmitting}
                style={{
                  flex: 2,
                  background: "var(--primary-orange)",
                  color: "white",
                  border: "none",
                  padding: 12,
                  borderRadius: 10,
                  fontWeight: 600,
                  cursor: verifikacijaSubmitting ? "not-allowed" : "pointer",
                  opacity: verifikacijaSubmitting ? 0.7 : 1,
                  boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                }}
              >
                {verifikacijaSubmitting ? (
                  <>
                    <i
                      className="fa-solid fa-spinner fa-spin"
                      style={{ marginRight: 8 }}
                    ></i>{" "}
                    Šaljem...
                  </>
                ) : (
                  <>
                    <i
                      className="fa-solid fa-paper-plane"
                      style={{ marginRight: 8 }}
                    ></i>{" "}
                    Pošalji zahtjev
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}