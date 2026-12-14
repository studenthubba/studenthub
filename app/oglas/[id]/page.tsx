"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";
import Header, { openAuthModal } from "../../Header";
import Toast from "../../components/Toast";

export default function OglasDetaljiPage() {
  const { id } = useParams();
  const router = useRouter();
  const supabase = createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [oglas, setOglas] = useState<Record<string, any> | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [slike, setSlike] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [trenutnaSlika, setTrenutnaSlika] = useState(0);

  const [vlasnikTelefon, setVlasnikTelefon] = useState<string | null>(null);
  const [prikaziTelefon, setPrikaziTelefon] = useState(false);

  const [jePremium, setJePremium] = useState(false);
  const [isVlasnik, setIsVlasnik] = useState(false);
  const [isticanjeLoading, setIsticanjeLoading] = useState(false);
  const [brisanjeLoading, setBrisanjeLoading] = useState(false);

  const [jeUKorpi, setJeUKorpi] = useState(false);
  const [korpaAnim, setKorpaAnim] = useState(false);

  const [jeSacuvan, setJeSacuvan] = useState(false);
  const [sacuvajAnim, setSacuvajAnim] = useState(false);
  const [kopiranoAnim, setKopiranoAnim] = useState(false);

  const korpaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sacuvajTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const kopiranoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  useEffect(() => {
    return () => {
      if (korpaTimerRef.current) clearTimeout(korpaTimerRef.current);
      if (sacuvajTimerRef.current) clearTimeout(sacuvajTimerRef.current);
      if (kopiranoTimerRef.current) clearTimeout(kopiranoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!id) return;

    const fetchOglas = async () => {
      setLoading(true);
      setPrikaziTelefon(false);
      setVlasnikTelefon(null);
      setJeUKorpi(false);
      setJeSacuvan(false);

      // 1. Uzimamo oglas
      const { data: oglasData, error: oglasError } = await supabase
        .from("oglas")
        .select("*")
        .eq("id", id)
        .single();
      if (oglasError) console.error(oglasError);

      if (oglasData) {
        setOglas(oglasData);

        // 2. Uzimamo slike
        const { data: slikeData } = await supabase
          .from("oglasi_slike")
          .select("*")
          .eq("oglas_id", id)
          .order("redoslijed", { ascending: true });
        if (slikeData) setSlike(slikeData);

        // 3. Provjera premium statusa
        const { data: premiumData } = await supabase
          .from("premium_oglasi")
          .select("*")
          .eq("id", id)
          .eq("is_premium", true)
          .maybeSingle();

        setJePremium(Boolean(premiumData));

        // 4. Dohvat broja telefona vlasnika oglasa
        let pronadjenTelefon: string | null = null;
        if (oglasData.korisnik_id) {
          const { data: poId } = await supabase
            .from("korisnici")
            .select("telefon")
            .eq("id", oglasData.korisnik_id)
            .maybeSingle();

          pronadjenTelefon = poId?.telefon?.trim() || null;

          if (!pronadjenTelefon && typeof oglasData.korisnik_id === "string") {
            const { data: poAuthId } = await supabase
              .from("korisnici")
              .select("telefon")
              .eq("auth_user_id", oglasData.korisnik_id)
              .maybeSingle();

            pronadjenTelefon = poAuthId?.telefon?.trim() || null;
          }
        }
        setVlasnikTelefon(pronadjenTelefon);

        // 5. Provjera vlasnika, sačuvanih oglasa i korpe
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: korisnik } = await supabase
            .from("korisnici")
            .select("id")
            .eq("auth_user_id", user.id)
            .single();
          if (korisnik) {
            if (korisnik.id === oglasData.korisnik_id) {
              setIsVlasnik(true);
            }

            const [{ data: sacuvanRed }, { data: korpaRed }] =
              await Promise.all([
                supabase
                  .from("sacuvani_oglasi")
                  .select("id")
                  .eq("korisnik_id", korisnik.id)
                  .eq("oglas_id", oglasData.id)
                  .maybeSingle(),
                supabase
                  .from("korpa_stavke")
                  .select("id")
                  .eq("korisnik_id", korisnik.id)
                  .eq("oglas_id", oglasData.id)
                  .maybeSingle(),
              ]);

            setJeSacuvan(Boolean(sacuvanRed));
            setJeUKorpi(Boolean(korpaRed));
          }
        }
      }
      setLoading(false);

      const sessionKey = `pregledano_${id}`;
      if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, "true");
        await supabase.rpc("inkrementiraj_preglede", { p_oglas: Number(id) });
      }
    };

    fetchOglas();
  }, [id, supabase]);

  const triggerKorpaAnim = () => {
    setKorpaAnim(true);
    if (korpaTimerRef.current) clearTimeout(korpaTimerRef.current);
    korpaTimerRef.current = setTimeout(() => {
      setKorpaAnim(false);
    }, 650);
  };

  const triggerSacuvajAnim = () => {
    setSacuvajAnim(true);
    if (sacuvajTimerRef.current) clearTimeout(sacuvajTimerRef.current);
    sacuvajTimerRef.current = setTimeout(() => {
      setSacuvajAnim(false);
    }, 650);
  };

  const triggerKopiranoAnim = () => {
    setKopiranoAnim(true);
    if (kopiranoTimerRef.current) clearTimeout(kopiranoTimerRef.current);
    kopiranoTimerRef.current = setTimeout(() => {
      setKopiranoAnim(false);
    }, 1800);
  };

  // --- FUNKCIJA ZA ISTICANJE ---
  const handleIstakni = async () => {
    if (!oglas) return;
    setIsticanjeLoading(true);

    const premiumDo = new Date();
    premiumDo.setDate(premiumDo.getDate() + 7);

    const { error } = await supabase.from("premium_oglasi").upsert({
      id: oglas.id,
      korisnik_id: oglas.korisnik_id,
      naslov: oglas.naslov,
      opis: oglas.opis,
      cijena: oglas.cijena,
      tip: oglas.tip,
      grad: oglas.grad,
      lokacija: oglas.lokacija,
      status: oglas.status,
      broj_pregleda: oglas.broj_pregleda,
      datum_objave: oglas.datum_objave,
      is_premium: true,
      premium_do: premiumDo.toISOString(),
    });

    if (error) {
      setToast({
        message: "Greška pri isticanju: " + error.message,
        type: "error",
      });
    } else {
      setToast({
        message: "Oglas je uspješno istaknut na 7 dana!",
        type: "success",
      });
      setJePremium(true);
    }
    setIsticanjeLoading(false);
  };

  // --- FUNKCIJA ZA BRISANJE (SAMO VLASNIK) ---
  const handleObrisi = async () => {
    if (!oglas) return;
    if (!confirm("Da li ste sigurni da želite trajno obrisati ovaj oglas?"))
      return;
    setBrisanjeLoading(true);

    await supabase.from("oglasi_slike").delete().eq("oglas_id", oglas.id);
    await supabase.from("premium_oglasi").delete().eq("id", oglas.id);
    const { error } = await supabase.from("oglas").delete().eq("id", oglas.id);

    if (error) {
      setToast({
        message: "Greška pri brisanju: " + error.message,
        type: "error",
      });
      setBrisanjeLoading(false);
    } else {
      setToast({ message: "Oglas je uspješno obrisan.", type: "success" });
      setTimeout(() => router.push("/svioglasi"), 1500);
    }
  };

  // --- FUNKCIJE ZA GOSTE ---
  const handleDodajUKorpu = async () => {
    if (!oglas) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      openAuthModal({
        tab: "login",
        message: "Prijavi se ili napravi nalog da dodaš skriptu u korpu.",
      });
      return;
    }
    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();
    if (!korisnik) {
      setToast({ message: "Greška: Korisnik nije pronađen.", type: "error" });
      return;
    }
    const { data: postojecaStavka } = await supabase
      .from("korpa_stavke")
      .select("id")
      .eq("korisnik_id", korisnik.id)
      .eq("oglas_id", oglas.id)
      .maybeSingle();
    if (postojecaStavka) {
      setJeUKorpi(true);
      triggerKorpaAnim();
      setToast({ message: "Ovaj oglas je već u vašoj korpi!", type: "info" });
      return;
    }

    const prethodnoUKorpi = jeUKorpi;
    setJeUKorpi(true);
    triggerKorpaAnim();

    const { error } = await supabase
      .from("korpa_stavke")
      .insert({ korisnik_id: korisnik.id, oglas_id: oglas.id, kolicina: 1 });
    if (error) {
      setJeUKorpi(prethodnoUKorpi);
      setToast({ message: "Greška: " + error.message, type: "error" });
    } else {
      setToast({
        message: "Oglas je uspješno dodan u korpu!",
        type: "success",
      });
    }
  };

  const handleSacuvaj = async () => {
    if (!oglas) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      openAuthModal({
        tab: "login",
        message: "Prijavi se ili napravi nalog da sačuvaš oglas.",
      });
      return;
    }
    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();
    if (!korisnik) return;

    triggerSacuvajAnim();

    if (jeSacuvan) {
      const prethodnoSacuvano = jeSacuvan;
      setJeSacuvan(false);

      const { error } = await supabase
        .from("sacuvani_oglasi")
        .delete()
        .eq("korisnik_id", korisnik.id)
        .eq("oglas_id", oglas.id);

      if (error) {
        setJeSacuvan(prethodnoSacuvano);
        setToast({ message: "Greška: " + error.message, type: "error" });
      } else {
        setToast({
          message: "Oglas je uklonjen iz sačuvanih.",
          type: "info",
        });
      }
      return;
    }

    const prethodnoSacuvano = jeSacuvan;
    setJeSacuvan(true);

    const { error } = await supabase
      .from("sacuvani_oglasi")
      .insert({ korisnik_id: korisnik.id, oglas_id: oglas.id });

    if (error) {
      if (error.code === "23505") {
        setJeSacuvan(true);
        setToast({ message: "Oglas je već sačuvan.", type: "info" });
      } else {
        setJeSacuvan(prethodnoSacuvano);
        setToast({ message: "Greška: " + error.message, type: "error" });
      }
    } else {
      setToast({ message: "Oglas je uspješno sačuvan!", type: "success" });
    }
  };

  const handlePoruka = async () => {
    if (!oglas) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      openAuthModal({
        tab: "login",
        message: "Prijavi se ili napravi nalog da pošalješ poruku vlasniku oglasa.",
      });
      return;
    }
    const { data: mojProfil } = await supabase
      .from("korisnici")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();
    if (!mojProfil) return;
    if (mojProfil.id === oglas.korisnik_id) {
      setToast({
        message: "Ne možete poslati poruku sami sebi.",
        type: "info",
      });
      return;
    }

    const { data: postojeceSobe } = await supabase
      .from("chat_sobe")
      .select(`id, chat_ucesnici!inner(korisnik_id)`)
      .eq("oglas_id", oglas.id);
    let pronadjenaSobaId = null;
    if (postojeceSobe) {
      for (const soba of postojeceSobe) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ucesnici = soba.chat_ucesnici.map((u: any) => u.korisnik_id);
        if (ucesnici.includes(mojProfil.id)) {
          pronadjenaSobaId = soba.id;
          break;
        }
      }
    }
    if (pronadjenaSobaId) {
      router.push(`/poruke?soba=${pronadjenaSobaId}`);
      return;
    }
    const { data: novaSoba, error: kreirajError } = await supabase
      .from("chat_sobe")
      .insert({ oglas_id: oglas.id, korisnik_id: mojProfil.id })
      .select()
      .single();
    if (kreirajError) {
      setToast({ message: "Greška: " + kreirajError.message, type: "error" });
      return;
    }
    await supabase.from("chat_ucesnici").insert([
      { chat_soba_id: novaSoba.id, korisnik_id: mojProfil.id },
      { chat_soba_id: novaSoba.id, korisnik_id: oglas.korisnik_id },
    ]);
    router.push(`/poruke?soba=${novaSoba.id}`);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    triggerKopiranoAnim();
    setToast({ message: "Link oglasa je kopiran!", type: "success" });
  };

  const handlePozovi = async () => {
    const sljedeciPrikaz = !prikaziTelefon;
    setPrikaziTelefon(sljedeciPrikaz);

    if (sljedeciPrikaz && !vlasnikTelefon && oglas?.korisnik_id) {
      const { data: poId } = await supabase
        .from("korisnici")
        .select("telefon")
        .eq("id", oglas.korisnik_id)
        .maybeSingle();

      if (poId?.telefon?.trim()) {
        setVlasnikTelefon(poId.telefon.trim());
      }
    }
  };

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje oglasa...
      </div>
    );
  if (!oglas)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Oglas nije pronađen.
      </div>
    );

  const ikona =
    oglas.tip === "stan"
      ? "fa-building"
      : oglas.tip === "posao"
        ? "fa-laptop-code"
        : "fa-file-code";

  const telHref = vlasnikTelefon
    ? `tel:${vlasnikTelefon.replace(/[^+\d]/g, "")}`
    : null;

  return (
    <>
      <style>{`
        @keyframes popBadge {
          0% { transform: scale(0.88); }
          55% { transform: scale(1.08); }
          100% { transform: scale(1); }
        }
        .btn-feedback-pop {
          animation: popBadge 0.35s cubic-bezier(0.22, 1, 0.36, 1);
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

      <main
        className="main-content"
        style={{
          padding: "20px",
          maxWidth: "1000px",
          margin: "0 auto",
          paddingTop: "100px",
          paddingBottom: "100px",
        }}
      >
        <Link
          href="/svioglasi"
          className="see-all"
          style={{ marginBottom: "20px", display: "inline-flex" }}
        >
          <i className="fa-solid fa-arrow-left"></i> Nazad na oglase
        </Link>

        <div
          className="listing-card"
          style={{
            cursor: "default",
            background: "var(--glass-bg)",
            padding: "30px",
            borderRadius: "24px",
            border: jePremium
              ? "2px solid rgba(255, 215, 0, 0.4)"
              : "1px solid var(--glass-border)",
            boxShadow: jePremium ? "0 0 40px rgba(255, 215, 0, 0.1)" : "none",
            position: "relative",
          }}
        >
          {jePremium && (
            <div
              style={{
                position: "absolute",
                top: "-15px",
                left: "50%",
                transform: "translateX(-50%)",
                background: "linear-gradient(135deg, #FFD700, #FFA500)",
                color: "#1a1a1a",
                padding: "8px 24px",
                borderRadius: "30px",
                fontSize: "14px",
                fontWeight: "800",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 6px 20px rgba(255, 215, 0, 0.5)",
                zIndex: 10,
                letterSpacing: "1px",
              }}
            >
              <i className="fa-solid fa-crown"></i> ISTAKNUTI OGLAS
            </div>
          )}

          {slike.length > 0 && (
            <div
              style={{
                marginBottom: "30px",
                marginTop: jePremium ? "20px" : "0",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: "400px",
                  borderRadius: "16px",
                  overflow: "hidden",
                  position: "relative",
                  background: "#111",
                }}
              >
                <Image
                  src={slike[trenutnaSlika].slika_url}
                  alt="Slika oglasa"
                  fill
                  style={{ objectFit: "contain" }}
                  sizes="(max-width: 768px) 100vw, 800px"
                />
              </div>
              {slike.length > 1 && (
                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    marginTop: "15px",
                    overflowX: "auto",
                  }}
                >
                  {slike.map((slika, index) => (
                    <div
                      key={slika.id}
                      onClick={() => setTrenutnaSlika(index)}
                      style={{
                        width: "80px",
                        height: "80px",
                        borderRadius: "10px",
                        overflow: "hidden",
                        cursor: "pointer",
                        position: "relative",
                        border:
                          trenutnaSlika === index
                            ? "2px solid var(--primary-orange)"
                            : "2px solid transparent",
                        opacity: trenutnaSlika === index ? 1 : 0.6,
                      }}
                    >
                      <Image
                        src={slika.slika_url}
                        alt={`Slika ${index + 1}`}
                        fill
                        style={{ objectFit: "cover" }}
                        sizes="80px"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: "15px",
              alignItems: "center",
              marginBottom: "20px",
              marginTop: jePremium ? "20px" : "0",
            }}
          >
            <div
              style={{
                width: "80px",
                height: "80px",
                background: jePremium
                  ? "rgba(255, 215, 0, 0.15)"
                  : "rgba(255, 87, 34, 0.15)",
                border: jePremium
                  ? "1px solid rgba(255, 215, 0, 0.4)"
                  : "1px solid rgba(255, 87, 34, 0.3)",
                borderRadius: "16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "32px",
                color: jePremium ? "#FFD700" : "var(--primary-orange)",
                flexShrink: 0,
              }}
            >
              <i className={`fa-solid ${ikona}`}></i>
            </div>
            <div>
              <h3
                style={{
                  fontSize: "28px",
                  marginBottom: "5px",
                  color: jePremium ? "#FFD700" : "white",
                }}
              >
                {oglas.naslov}
              </h3>
              <p
                style={{
                  fontSize: "15px",
                  marginBottom: 0,
                  color: "var(--text-gray)",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <i className="fa-solid fa-location-dot"></i>{" "}
                {oglas.lokacija || oglas.grad || "Nepoznato"}
              </p>
            </div>
          </div>

          <div
            style={{
              marginTop: "20px",
              borderTop: "1px solid rgba(255,255,255,0.1)",
              paddingTop: "20px",
            }}
          >
            <h4
              style={{ color: "var(--primary-orange)", marginBottom: "10px" }}
            >
              O oglasu
            </h4>
            <p
              style={{
                color: "#ddd",
                fontSize: "16px",
                lineHeight: "1.7",
                marginBottom: "25px",
                whiteSpace: "pre-wrap",
              }}
            >
              {oglas.opis || "Nema opisa."}
            </p>

            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                marginBottom: "30px",
              }}
            >
              <span
                className="tag"
                style={{ background: "rgba(255,255,255,0.05)" }}
              >
                <i className="fa-solid fa-tag"></i> {oglas.tip}
              </span>
              {oglas.cijena && (
                <span
                  className="tag price-tag"
                  style={{
                    background: "rgba(255, 87, 34, 0.15)",
                    color: "var(--primary-orange)",
                    borderColor: "rgba(255, 87, 34, 0.3)",
                    fontWeight: "700",
                    fontSize: "15px",
                    padding: "8px 18px",
                  }}
                >
                  {oglas.cijena} KM
                </span>
              )}
              <span
                className="tag"
                style={{ background: "rgba(255,255,255,0.05)" }}
              >
                <i className="fa-solid fa-eye"></i> {oglas.broj_pregleda || 0}{" "}
                pregleda
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              marginTop: "20px",
              borderTop: "1px solid rgba(255,255,255,0.1)",
              paddingTop: "25px",
            }}
          >
            {isVlasnik ? (
              <div style={{ display: "flex", gap: "15px", flexWrap: "wrap" }}>
                {!jePremium && (
                  <button
                    onClick={handleIstakni}
                    disabled={isticanjeLoading}
                    style={{
                      flex: "1 1 200px",
                      background: "linear-gradient(135deg, #FFD700, #FFA500)",
                      color: "#1a1a1a",
                      border: "none",
                      padding: "15px",
                      borderRadius: "12px",
                      fontWeight: "800",
                      fontSize: "16px",
                      cursor: isticanjeLoading ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "10px",
                      boxShadow: "0 4px 15px rgba(255, 215, 0, 0.4)",
                      opacity: isticanjeLoading ? 0.7 : 1,
                    }}
                  >
                    <i className="fa-solid fa-crown"></i>{" "}
                    {isticanjeLoading
                      ? "Isticanje..."
                      : "Istakni oglas (7 dana)"}
                  </button>
                )}
                <button
                  onClick={() => router.push(`/uredi/${oglas.id}`)}
                  style={{
                    flex: "1 1 200px",
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "white",
                    padding: "15px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    fontSize: "16px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                  }}
                >
                  <i className="fa-solid fa-pen"></i> Uredi oglas
                </button>
                <button
                  onClick={handleObrisi}
                  disabled={brisanjeLoading}
                  style={{
                    flex: "1 1 200px",
                    background: "rgba(255,59,48,0.15)",
                    border: "1px solid rgba(255,59,48,0.3)",
                    color: "#FF3B30",
                    padding: "15px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    fontSize: "16px",
                    cursor: brisanjeLoading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                    opacity: brisanjeLoading ? 0.7 : 1,
                  }}
                >
                  <i className="fa-solid fa-trash"></i>{" "}
                  {brisanjeLoading ? "Brisanje..." : "Obriši oglas"}
                </button>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", gap: "15px", flexWrap: "wrap" }}>
                  {oglas.tip === "skripta" && (
                    <button
                      type="button"
                      onClick={handleDodajUKorpu}
                      className={korpaAnim ? "btn-feedback-pop" : undefined}
                      style={{
                        flex: "1 1 200px",
                        background: jeUKorpi
                          ? "rgba(255, 87, 34, 0.16)"
                          : "transparent",
                        border: "2px solid var(--primary-orange)",
                        color: "var(--primary-orange)",
                        padding: "15px",
                        borderRadius: "12px",
                        fontWeight: "700",
                        fontSize: "16px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "10px",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <i
                        className={
                          jeUKorpi
                            ? "fa-solid fa-check"
                            : "fa-solid fa-cart-plus"
                        }
                      ></i>{" "}
                      {jeUKorpi ? "Dodano" : "Dodaj u korpu"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSacuvaj}
                    className={sacuvajAnim ? "btn-feedback-pop" : undefined}
                    style={{
                      flex: "1 1 200px",
                      background: jeSacuvan
                        ? "rgba(255, 87, 34, 0.16)"
                        : "rgba(255,255,255,0.05)",
                      border: jeSacuvan
                        ? "1px solid var(--primary-orange)"
                        : "1px solid rgba(255,255,255,0.1)",
                      color: jeSacuvan ? "var(--primary-orange)" : "white",
                      padding: "15px",
                      borderRadius: "12px",
                      fontWeight: "600",
                      fontSize: "16px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "10px",
                      transition: "all 0.2s ease",
                    }}
                  >
                    <i
                      className={
                        jeSacuvan
                          ? "fa-solid fa-heart"
                          : "fa-regular fa-heart"
                      }
                    ></i>{" "}
                    {jeSacuvan ? "Sačuvano" : "Sačuvaj oglas"}
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className={kopiranoAnim ? "btn-feedback-pop" : undefined}
                    style={{
                      flex: "1 1 200px",
                      background: kopiranoAnim
                        ? "rgba(52, 199, 89, 0.18)"
                        : "rgba(255,255,255,0.05)",
                      border: kopiranoAnim
                        ? "1px solid rgba(52, 199, 89, 0.55)"
                        : "1px solid rgba(255,255,255,0.1)",
                      color: kopiranoAnim ? "#6ee787" : "white",
                      padding: "15px",
                      borderRadius: "12px",
                      fontWeight: "600",
                      fontSize: "16px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "10px",
                      transition: "all 0.2s ease",
                    }}
                  >
                    <i
                      className={
                        kopiranoAnim
                          ? "fa-solid fa-check"
                          : "fa-solid fa-share-nodes"
                      }
                    ></i>{" "}
                    {kopiranoAnim ? "Kopirano!" : "Podijeli"}
                  </button>
                </div>
                <div style={{ display: "flex", gap: "15px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={handlePoruka}
                    style={{
                      flex: "1 1 200px",
                      background: "var(--primary-orange)",
                      color: "white",
                      border: "none",
                      padding: "15px",
                      borderRadius: "12px",
                      fontWeight: "700",
                      fontSize: "16px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "10px",
                      boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                    }}
                  >
                    <i className="fa-solid fa-comment-dots"></i> Pošalji poruku
                  </button>
                  <button
                    type="button"
                    onClick={handlePozovi}
                    style={{
                      flex: "0.5 1 120px",
                      background: prikaziTelefon
                        ? "rgba(255, 87, 34, 0.16)"
                        : "var(--glass-bg)",
                      border: prikaziTelefon
                        ? "1px solid var(--primary-orange)"
                        : "1px solid var(--glass-border)",
                      color: prikaziTelefon ? "var(--primary-orange)" : "white",
                      padding: "15px",
                      borderRadius: "12px",
                      fontWeight: "600",
                      fontSize: "16px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "10px",
                    }}
                  >
                    <i className="fa-solid fa-phone"></i> Pozovi
                  </button>
                </div>

                {prikaziTelefon && (
                  <div
                    style={{
                      padding: "14px 18px",
                      borderRadius: "12px",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid var(--glass-border)",
                      color: vlasnikTelefon ? "white" : "var(--text-gray)",
                      fontSize: "15px",
                      fontWeight: vlasnikTelefon ? 700 : 500,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                      }}
                    >
                      <i
                        className="fa-solid fa-phone"
                        style={{ color: "var(--primary-orange)" }}
                      ></i>
                      <span>
                        {vlasnikTelefon
                          ? vlasnikTelefon
                          : "Korisnik nije unio broj telefona."}
                      </span>
                    </div>

                    {telHref && (
                      <a
                        href={telHref}
                        style={{
                          background: "var(--primary-orange)",
                          color: "white",
                          textDecoration: "none",
                          padding: "8px 14px",
                          borderRadius: "10px",
                          fontSize: "13px",
                          fontWeight: 700,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <i className="fa-solid fa-phone-volume"></i> Nazovi
                      </a>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      <nav className="mobile-bottom-nav">
        <Link href="/" className="nav-item">
          <i className="fa-solid fa-house"></i>
          <span>Početna</span>
        </Link>
        <Link href="/svioglasi" className="nav-item active">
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