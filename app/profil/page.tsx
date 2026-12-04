"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image"; // DODANO
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import Header from "../Header";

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
    boja: "#2ECC71",
    bg: "rgba(46,204,113,0.15)",
    ikona: "fa-circle-check",
  },
  odbijeno: {
    label: "Odbijeno",
    boja: "#FF3B30",
    bg: "rgba(255,59,48,0.15)",
    ikona: "fa-circle-xmark",
  },
};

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
  const [fakultetId, setFakultetId] = useState("");
  const [grad, setGrad] = useState("");
  const [slikaUrl, setSlikaUrl] = useState("");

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
        setFakultetId(data.fakultet_id?.toString() || "");
        setGrad(data.grad || "");
        setSlikaUrl(data.slika_url || "");

        if (data.uloga === "student") {
          const { data: sacuvaniData } = await supabase
            .from("sacuvani_oglasi")
            .select(`id, oglas:oglas_id (id, naslov, cijena, tip, lokacija)`)
            .eq("korisnik_id", data.id);
          if (sacuvaniData) setSacuvani(sacuvaniData);
        } else if (data.uloga === "firma") {
          const { data: oglasiData } = await supabase
            .from("oglas")
            .select("*")
            .eq("korisnik_id", data.id)
            .order("datum_objave", { ascending: false });
          if (oglasiData) setMojiOglasi(oglasiData);
        }
      }
      setLoading(false);
    };

    fetchProfil();
  }, [supabase, router]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profil) return;
    setUploading(true);
    const fileExt = file.name.split(".").pop();
    const fileName = `${profil.id}-${Date.now()}.${fileExt}`;
    const { error: uploadError } = await supabase.storage
      .from("avatari")
      .upload(fileName, file);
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
    if (updateError) alert("Greška pri čuvanju slike: " + updateError.message);
    else {
      setSlikaUrl(publicUrl);
      alert("Profilna slika uspješno promijenjena!");
    }
    setUploading(false);
  };

  const handleSacuvaj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profil) return;
    setSaving(true);
    const { error } = await supabase
      .from("korisnici")
      .update({
        ime,
        prezime,
        email,
        fakultet_id: fakultetId ? parseInt(fakultetId) : null,
        grad,
      })
      .eq("id", profil.id);
    if (error) alert("Greška pri čuvanju: " + error.message);
    else {
      alert("Podaci su uspješno sačuvani!");
      window.location.reload();
    }
    setSaving(false);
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
    await new Promise((r) => setTimeout(r, 1200));
    setVerifikacijaSubmitting(false);
    setStatusVerifikacije("na_cekanju");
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

  const meta = STATUS_META[statusVerifikacije];
  const jeFirma = profil?.uloga === "firma";

  const ukupnoOglasa = mojiOglasi.length;
  const aktivniOglasi = mojiOglasi.filter((o) => o.status === "aktivan").length;
  const ukupnoPregleda = mojiOglasi.reduce(
    (sum, o) => sum + (o.broj_pregleda || 0),
    0,
  );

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
              borderRadius: "50%",
              position: "relative",
              overflow: "hidden",
              border: "4px solid rgba(255,255,255,0.1)",
              boxShadow: "0 10px 30px rgba(255, 87, 34, 0.3)",
              marginBottom: "15px",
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

            {/* DUGME ZA KAMERU */}
            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                position: "absolute",
                bottom: "-5px",
                right: "-5px",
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
              }}
            >
              {uploading ? (
                <i className="fa-solid fa-spinner fa-spin"></i>
              ) : (
                <i className="fa-solid fa-camera"></i>
              )}
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageUpload}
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
              gap: "8px",
              color: "white",
            }}
          >
            {profil?.ime} {profil?.prezime}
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
                    color: meta.boja,
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  <i className={`fa-solid ${meta.ikona}`}></i> {meta.label}
                </div>
                {(statusVerifikacije === "nije_verificiran" ||
                  statusVerifikacije === "odbijeno") && (
                  <button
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
              {statusVerifikacije === "na_cekanju" && (
                <p style={{ marginTop: 12, fontSize: 13, color: "#B0B0C0" }}>
                  Tvoj zahtjev je poslan. Admin će ga pregledati u najkraćem
                  roku.
                </p>
              )}
            </div>
          )}

          {/* DASHBOARD ZA FIRME */}
          {jeFirma && (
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
                <i className="fa-solid fa-chart-line"></i> Dashboard firme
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
                Vaši oglasi
              </h4>

              {mojiOglasi.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "30px",
                    background: "rgba(255,255,255,0.02)",
                    borderRadius: "12px",
                  }}
                >
                  <i
                    className="fa-solid fa-folder-open"
                    style={{
                      fontSize: "30px",
                      color: "var(--text-gray)",
                      marginBottom: "10px",
                    }}
                  ></i>
                  <p
                    style={{
                      color: "var(--text-gray)",
                      fontSize: "14px",
                      margin: 0,
                    }}
                  >
                    Još uvijek nemate objavljenih oglasa.
                  </p>
                  <Link
                    href="/dodaj"
                    style={{
                      display: "inline-block",
                      marginTop: "15px",
                      background: "var(--primary-orange)",
                      color: "white",
                      padding: "10px 20px",
                      borderRadius: "10px",
                      textDecoration: "none",
                      fontSize: "14px",
                      fontWeight: "600",
                    }}
                  >
                    <i className="fa-solid fa-plus"></i> Objavi prvi oglas
                  </Link>
                </div>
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
                            {oglas.status === "aktivan"
                              ? "Aktivan"
                              : "Neaktivan"}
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
          )}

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
                <p style={{ color: "#B0B0C0", fontSize: "14px" }}>
                  Još uvijek nemate sačuvanih oglasa.
                </p>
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
