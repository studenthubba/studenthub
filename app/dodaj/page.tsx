"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import Toast from "../components/Toast";
import Header from "../Header";

const MAX_SLIKA_BAJTOVA = 5 * 1024 * 1024; // 5 MB po slici
const MAX_SLIKA_PO_OGLASU = 8;

interface OdabranaSlika {
  id: string;
  file: File;
  previewUrl: string;
}

export default function DodajOglasPage() {
  const [loading, setLoading] = useState(false);
  const [tipOglasa, setTipOglasa] = useState("");
  const [slike, setSlike] = useState<OdabranaSlika[]>([]);
  const [jePremium, setJePremium] = useState(false);
  const [jeFirma, setJeFirma] = useState(false);
  const [loadingUloga, setLoadingUloga] = useState(true);

  // Dodatna polja za posao
  const [nivoIskustva, setNivoIskustva] = useState("bilo_ko");
  const [vrstaAngazmana, setVrstaAngazmana] = useState("honorarno");
  const [jeRemote, setJeRemote] = useState(false);
  const [periodPlate, setPeriodPlate] = useState("mjesecno");
  const [satiDnevno, setSatiDnevno] = useState("8");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const slikeRef = useRef<OdabranaSlika[]>([]);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    slikeRef.current = slike;
  }, [slike]);

  useEffect(() => {
    return () => {
      slikeRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  useEffect(() => {
    const provjeriUlogu = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: korisnik } = await supabase
          .from("korisnici")
          .select("uloga")
          .eq("auth_user_id", user.id)
          .single();
        if (korisnik?.uloga === "firma") {
          setJeFirma(true);
          setTipOglasa("poslovi");
        }
      }
      setLoadingUloga(false);
    };
    provjeriUlogu();
  }, [supabase]);

  const podrzavaViseSlika = tipOglasa === "skripte" || tipOglasa === "stanovi";

  const handleDodajSlike = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const kandidati = Array.from(fileList);
    const noveSlike: OdabranaSlika[] = [];
    let odbijenoFormat = false;
    let odbijenoVelicina = false;
    let odbijenoLimit = false;

    const trenutniBroj = podrzavaViseSlika ? slike.length : 0;

    for (const file of kandidati) {
      if (!file.type.startsWith("image/")) {
        odbijenoFormat = true;
        continue;
      }

      if (file.size > MAX_SLIKA_BAJTOVA) {
        odbijenoVelicina = true;
        continue;
      }

      if (trenutniBroj + noveSlike.length >= MAX_SLIKA_PO_OGLASU) {
        odbijenoLimit = true;
        break;
      }

      noveSlike.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (noveSlike.length > 0) {
      if (podrzavaViseSlika) {
        setSlike((prev) => [...prev, ...noveSlike]);
      } else {
        setSlike((prev) => {
          prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
          return [noveSlike[0]];
        });
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = "";

    if (odbijenoFormat) {
      setToast({
        message: "Dozvoljeni su samo slikovni fajlovi (JPG, PNG, WEBP...).",
        type: "error",
      });
    } else if (odbijenoVelicina) {
      setToast({
        message: "Svaka slika mora biti manja od 5 MB.",
        type: "error",
      });
    } else if (odbijenoLimit) {
      setToast({
        message: `Možeš dodati najviše ${MAX_SLIKA_PO_OGLASU} slika po oglasu.`,
        type: "info",
      });
    }
  };

  const handleUkloniSliku = (idSlike: string) => {
    setSlike((prev) => {
      const pronadjena = prev.find((item) => item.id === idSlike);
      if (pronadjena) URL.revokeObjectURL(pronadjena.previewUrl);
      return prev.filter((item) => item.id !== idSlike);
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const form = e.currentTarget;
    const naslov = (form.elements.namedItem("naslov") as HTMLInputElement)
      .value;
    const lokacijaInput = (
      form.elements.namedItem("lokacija") as HTMLInputElement
    ).value;
    const predmetElement = form.elements.namedItem(
      "predmet",
    ) as HTMLInputElement | null;
    const predmet = predmetElement?.value?.trim() || "";
    const lokacija =
      tipOglasa === "skripte" && predmet
        ? `${lokacijaInput} (${predmet})`
        : lokacijaInput;

    let opis = (form.elements.namedItem("opis") as HTMLTextAreaElement).value;

    const cijenaElement = form.elements.namedItem("cijena") as HTMLInputElement | null;
    const cijenaRaw = cijenaElement?.value?.trim();
    const cijena =
      cijenaRaw !== undefined && cijenaRaw !== "" ? parseFloat(cijenaRaw) : null;

    if (cijena !== null && (Number.isNaN(cijena) || cijena < 0)) {
      setToast({
        message: "Unesi ispravnu cijenu (0 ili veći broj).",
        type: "error",
      });
      setLoading(false);
      return;
    }

    if (tipOglasa === "poslovi") {
      const detalji = `
--- Detalji posla ---
Nivo iskustva: ${nivoIskustva === "pocetnik" ? "Početnik" : nivoIskustva === "iskusan" ? "Iskusan" : "Bilo ko"}
Vrsta angažmana: ${vrstaAngazmana === "praksa" ? "Praksa" : vrstaAngazmana === "honorarno" ? "Honorarno" : "Puno radno vrijeme"}
Remote: ${jeRemote ? "Da" : "Ne"}
Period isplate: ${periodPlate === "mjesecno" ? "Mjesečno" : periodPlate === "sedmicno" ? "Sedmično" : periodPlate === "dnevno" ? "Dnevno" : "Po satu"}
Sati rada dnevno: ${satiDnevno}h
      `.trim();
      opis = opis + "\n\n" + detalji;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setToast({
        message: "Morate biti prijavljeni da biste dodali oglas.",
        type: "error",
      });
      setLoading(false);
      return;
    }

    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id, uloga")
      .eq("auth_user_id", user.id)
      .single();
    if (!korisnik) {
      setToast({
        message: "Greška: Korisnik nije pronađen u bazi.",
        type: "error",
      });
      setLoading(false);
      return;
    }

    const jeKorisnikFirma = korisnik.uloga === "firma";
    let tipOglasaDB = "stan";
    if (jeKorisnikFirma || tipOglasa === "poslovi") tipOglasaDB = "posao";
    if (tipOglasa === "skripte") tipOglasaDB = "skripta";

    const premiumDo = new Date();
    premiumDo.setDate(premiumDo.getDate() + 7);

    const { data: noviOglas, error } = await supabase
      .from("oglas")
      .insert({
        korisnik_id: korisnik.id,
        naslov: naslov,
        opis: opis,
        lokacija: lokacija,
        grad: lokacijaInput,
        tip: tipOglasaDB,
        cijena: cijena,
        status: "aktivan",
        broj_pregleda: 0,
        is_premium: jePremium,
        premium_do: jePremium ? premiumDo.toISOString() : null,
      })
      .select()
      .single();

    if (error) {
      setToast({
        message: "Greška pri objavi: " + error.message,
        type: "error",
      });
      setLoading(false);
      return;
    }

    let upozorenjeSlike: string | null = null;
    const redoviZaUpis: {
      oglas_id: number;
      slika_url: string;
      redoslijed: number;
    }[] = [];

    if (slike.length > 0 && noviOglas) {
      for (let i = 0; i < slike.length; i++) {
        const stavka = slike[i];
        const fileExt =
          stavka.file.name.split(".").pop()?.toLowerCase() || "jpg";
        const fileName = `${korisnik.id}/${Date.now()}-${i}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("oglasi-slike")
          .upload(fileName, stavka.file);

        if (uploadError) {
          upozorenjeSlike =
            "Oglas je objavljen, ali upload neke od slika nije uspio: " +
            uploadError.message;
          continue;
        }

        const {
          data: { publicUrl },
        } = supabase.storage.from("oglasi-slike").getPublicUrl(fileName);

        redoviZaUpis.push({
          oglas_id: noviOglas.id,
          slika_url: publicUrl,
          redoslijed: redoviZaUpis.length,
        });
      }

      if (redoviZaUpis.length > 0) {
        const { error: slikeInsertError } = await supabase
          .from("oglasi_slike")
          .insert(redoviZaUpis);

        if (slikeInsertError) {
          upozorenjeSlike =
            "Oglas je objavljen, ali slike nisu sačuvane u bazi: " +
            slikeInsertError.message;
        }
      }
    }

    if (upozorenjeSlike) {
      setToast({ message: upozorenjeSlike, type: "info" });
    } else {
      setToast({ message: "Oglas uspješno objavljen!", type: "success" });
    }

    router.refresh();
    setTimeout(() => {
      router.push("/svioglasi");
    }, 1500);
  };

  if (loadingUloga)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje...
      </div>
    );

  return (
    <>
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
        style={{ padding: "20px", maxWidth: "1200px", margin: "0 auto" }}
      >
        <div
          className="hero-section"
          style={{
            textAlign: "center",
            marginBottom: "30px",
            marginTop: "20px",
          }}
        >
          <div className="hero-text">
            <h2
              style={{
                fontSize: "32px",
                marginBottom: "10px",
                background: "linear-gradient(to right, #fff, #B0B0C0)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Objavi nešto novo
            </h2>
            <p style={{ color: "var(--text-gray)", fontSize: "16px" }}>
              Podijeli sa studentima ono što tražiš ili nudiš.
            </p>
          </div>
        </div>

        <div
          style={{
            background: "var(--glass-bg)",
            backdropFilter: "var(--glass-blur)",
            border: "1px solid var(--glass-border)",
            borderRadius: "24px",
            padding: "30px",
            maxWidth: "700px",
            margin: "0 auto",
            boxShadow: "var(--glass-shadow)",
          }}
        >
          <form
            onSubmit={handleSubmit}
            style={{ display: "flex", flexDirection: "column", gap: "20px" }}
          >
            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              <label
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  fontWeight: "500",
                }}
              >
                Šta želiš objaviti?
              </label>
              <select
                value={tipOglasa}
                onChange={(e) => setTipOglasa(e.target.value)}
                required
                style={{
                  width: "100%",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  color: "white",
                  fontSize: "15px",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                <option value="" disabled>
                  Izaberi kategoriju...
                </option>
                {jeFirma ? (
                  <option value="poslovi">Posao / Praksa</option>
                ) : (
                  <>
                    <option value="stanovi">Stan</option>
                    <option value="skripte">Skripta / Materijal</option>
                  </>
                )}
              </select>
            </div>

            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              <label
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  fontWeight: "500",
                }}
              >
                Naslov oglasa
              </label>
              <input
                name="naslov"
                type="text"
                placeholder="npr. Tražimo junior frontend developera"
                required
                style={{
                  width: "100%",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  color: "white",
                  fontSize: "15px",
                  outline: "none",
                }}
              />
            </div>

            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              <label
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  fontWeight: "500",
                }}
              >
                Opis
              </label>
              <textarea
                name="opis"
                placeholder="Opiši detaljnije..."
                required
                style={{
                  width: "100%",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  color: "white",
                  fontSize: "15px",
                  outline: "none",
                  resize: "vertical",
                  minHeight: "120px",
                }}
              />
            </div>

            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              <label
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  fontWeight: "500",
                }}
              >
                {tipOglasa === "poslovi" ? "Lokacija firme" : "Lokacija"}
              </label>
              <input
                name="lokacija"
                type="text"
                placeholder="npr. Sarajevo"
                required
                style={{
                  width: "100%",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  color: "white",
                  fontSize: "15px",
                  outline: "none",
                }}
              />
            </div>

            {tipOglasa === "poslovi" && (
              <>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    animation: "fadeIn 0.4s ease",
                  }}
                >
                  <label
                    style={{
                      fontSize: "14px",
                      color: "var(--text-gray)",
                      fontWeight: "500",
                    }}
                  >
                    Nivo iskustva
                  </label>
                  <select
                    value={nivoIskustva}
                    onChange={(e) => setNivoIskustva(e.target.value)}
                    style={{
                      width: "100%",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      padding: "14px 16px",
                      borderRadius: "12px",
                      color: "white",
                      fontSize: "15px",
                      outline: "none",
                      cursor: "pointer",
                    }}
                  >
                    <option value="bilo_ko">Bilo ko</option>
                    <option value="pocetnik">Početnik</option>
                    <option value="iskusan">Iskusan</option>
                  </select>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    animation: "fadeIn 0.4s ease",
                  }}
                >
                  <label
                    style={{
                      fontSize: "14px",
                      color: "var(--text-gray)",
                      fontWeight: "500",
                    }}
                  >
                    Vrsta angažmana
                  </label>
                  <select
                    value={vrstaAngazmana}
                    onChange={(e) => setVrstaAngazmana(e.target.value)}
                    style={{
                      width: "100%",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      padding: "14px 16px",
                      borderRadius: "12px",
                      color: "white",
                      fontSize: "15px",
                      outline: "none",
                      cursor: "pointer",
                    }}
                  >
                    <option value="praksa">Praksa</option>
                    <option value="honorarno">Honorarno</option>
                    <option value="puno">Puno radno vrijeme</option>
                  </select>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    background: "rgba(255,255,255,0.03)",
                    padding: "15px",
                    borderRadius: "12px",
                    border: "1px solid rgba(255,255,255,0.05)",
                  }}
                >
                  <input
                    type="checkbox"
                    id="remoteCheck"
                    checked={jeRemote}
                    onChange={(e) => setJeRemote(e.target.checked)}
                    style={{
                      width: "20px",
                      height: "20px",
                      cursor: "pointer",
                      accentColor: "var(--primary-orange)",
                    }}
                  />
                  <label
                    htmlFor="remoteCheck"
                    style={{
                      cursor: "pointer",
                      fontSize: "14px",
                      color: "white",
                    }}
                  >
                    <i
                      className="fa-solid fa-laptop-house"
                      style={{
                        marginRight: "8px",
                        color: "var(--primary-orange)",
                      }}
                    ></i>
                    Moguć rad na daljinu (Remote)
                  </label>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "15px",
                    animation: "fadeIn 0.4s ease",
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <label
                      style={{
                        fontSize: "14px",
                        color: "var(--text-gray)",
                        fontWeight: "500",
                      }}
                    >
                      Period isplate
                    </label>
                    <select
                      value={periodPlate}
                      onChange={(e) => setPeriodPlate(e.target.value)}
                      style={{
                        width: "100%",
                        background: "rgba(255, 255, 255, 0.05)",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                        padding: "14px 16px",
                        borderRadius: "12px",
                        color: "white",
                        fontSize: "15px",
                        outline: "none",
                        cursor: "pointer",
                      }}
                    >
                      <option value="mjesecno">Mjesečno</option>
                      <option value="sedmicno">Sedmično</option>
                      <option value="dnevno">Dnevno</option>
                      <option value="po_satu">Po satu</option>
                    </select>
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <label
                      style={{
                        fontSize: "14px",
                        color: "var(--text-gray)",
                        fontWeight: "500",
                      }}
                    >
                      Sati rada dnevno
                    </label>
                    <select
                      value={satiDnevno}
                      onChange={(e) => setSatiDnevno(e.target.value)}
                      style={{
                        width: "100%",
                        background: "rgba(255, 255, 255, 0.05)",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                        padding: "14px 16px",
                        borderRadius: "12px",
                        color: "white",
                        fontSize: "15px",
                        outline: "none",
                        cursor: "pointer",
                      }}
                    >
                      <option value="2">2 sata</option>
                      <option value="4">4 sata</option>
                      <option value="6">6 sati</option>
                      <option value="8">8 sati</option>
                    </select>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    animation: "fadeIn 0.4s ease",
                  }}
                >
                  <label
                    style={{
                      fontSize: "14px",
                      color: "var(--text-gray)",
                      fontWeight: "500",
                    }}
                  >
                    Iznos plate (KM)
                  </label>
                  <input
                    name="cijena"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="npr. 800"
                    style={{
                      width: "100%",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      padding: "14px 16px",
                      borderRadius: "12px",
                      color: "white",
                      fontSize: "15px",
                      outline: "none",
                    }}
                  />
                </div>
              </>
            )}

            {tipOglasa === "stanovi" && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  animation: "fadeIn 0.4s ease",
                }}
              >
                <label
                  style={{
                    fontSize: "14px",
                    color: "var(--text-gray)",
                    fontWeight: "500",
                  }}
                >
                  Cijena (KM/mj)
                </label>
                <input
                  name="cijena"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="npr. 250"
                  style={{
                    width: "100%",
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    padding: "14px 16px",
                    borderRadius: "12px",
                    color: "white",
                    fontSize: "15px",
                    outline: "none",
                  }}
                />
              </div>
            )}

            {tipOglasa === "skripte" && (
              <>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    animation: "fadeIn 0.4s ease",
                  }}
                >
                  <label
                    style={{
                      fontSize: "14px",
                      color: "var(--text-gray)",
                      fontWeight: "500",
                    }}
                  >
                    Cijena (KM)
                  </label>
                  <input
                    name="cijena"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="npr. 15"
                    style={{
                      width: "100%",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      padding: "14px 16px",
                      borderRadius: "12px",
                      color: "white",
                      fontSize: "15px",
                      outline: "none",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    animation: "fadeIn 0.4s ease",
                  }}
                >
                  <label
                    style={{
                      fontSize: "14px",
                      color: "var(--text-gray)",
                      fontWeight: "500",
                    }}
                  >
                    Fakultet / Predmet
                  </label>
                  <input
                    name="predmet"
                    type="text"
                    placeholder="npr. ETF, Analiza 2"
                    style={{
                      width: "100%",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      padding: "14px 16px",
                      borderRadius: "12px",
                      color: "white",
                      fontSize: "15px",
                      outline: "none",
                    }}
                  />
                </div>
              </>
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                background: "rgba(255, 215, 0, 0.08)",
                padding: "15px",
                borderRadius: "12px",
                border: "1px solid rgba(255, 215, 0, 0.3)",
              }}
            >
              <input
                type="checkbox"
                id="premiumCheck"
                checked={jePremium}
                onChange={(e) => setJePremium(e.target.checked)}
                style={{
                  width: "20px",
                  height: "20px",
                  cursor: "pointer",
                  accentColor: "#FFD700",
                }}
              />
              <label
                htmlFor="premiumCheck"
                style={{
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <span
                  style={{
                    color: "#FFD700",
                    fontWeight: "700",
                    fontSize: "15px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <i className="fa-solid fa-crown"></i> Istakni ovaj oglas
                  (Premium)
                </span>
                <span style={{ color: "var(--text-gray)", fontSize: "12px" }}>
                  Oglas će biti prikazan na vrhu liste narednih 7 dana.
                </span>
              </label>
            </div>

            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <label
                  style={{
                    fontSize: "14px",
                    color: "var(--text-gray)",
                    fontWeight: "500",
                  }}
                >
                  {podrzavaViseSlika ? "Slike (Opciono, više slika)" : "Slika (Opciono)"}
                </label>
                {podrzavaViseSlika && (
                  <span
                    style={{
                      fontSize: "12px",
                      color: "var(--primary-orange)",
                      fontWeight: "600",
                    }}
                  >
                    {slike.length} / {MAX_SLIKA_PO_OGLASU} odabrano
                  </span>
                )}
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: "2px dashed var(--glass-border)",
                  borderRadius: "16px",
                  padding: "26px",
                  textAlign: "center",
                  cursor: "pointer",
                  background: "rgba(255, 255, 255, 0.02)",
                  transition: "border-color 0.2s ease, background 0.2s ease",
                }}
              >
                <i
                  className="fa-solid fa-cloud-arrow-up"
                  style={{
                    fontSize: "30px",
                    color: "var(--primary-orange)",
                    marginBottom: "10px",
                  }}
                ></i>
                <p style={{ color: "white", marginBottom: "4px" }}>
                  {slike.length > 0
                    ? podrzavaViseSlika
                      ? "Klikni da dodaš još slika"
                      : slike[0].file.name
                    : podrzavaViseSlika
                      ? "Klikni da dodaš jednu ili više slika"
                      : "Klikni da dodaš sliku"}
                </p>
                <span style={{ color: "var(--text-gray)", fontSize: "12px" }}>
                  {podrzavaViseSlika
                    ? `Prva slika je naslovna • JPG, PNG, WEBP • max 5 MB po slici`
                    : "JPG, PNG, WEBP • max 5 MB"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple={podrzavaViseSlika}
                  style={{ display: "none" }}
                  ref={fileInputRef}
                  onChange={(e) => handleDodajSlike(e.target.files)}
                />
              </div>

              {slike.length > 0 && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
                    gap: "12px",
                    marginTop: "6px",
                  }}
                >
                  {slike.map((stavka, index) => (
                    <div
                      key={stavka.id}
                      style={{
                        position: "relative",
                        borderRadius: "12px",
                        overflow: "hidden",
                        aspectRatio: "1 / 1",
                        border:
                          index === 0
                            ? "2px solid var(--primary-orange)"
                            : "1px solid var(--glass-border)",
                        background: "rgba(255, 255, 255, 0.04)",
                      }}
                    >
                      <img
                        src={stavka.previewUrl}
                        alt={`Odabrana slika ${index + 1}`}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                      {index === 0 && (
                        <span
                          style={{
                            position: "absolute",
                            bottom: "6px",
                            left: "6px",
                            background: "var(--primary-orange)",
                            color: "white",
                            fontSize: "10px",
                            fontWeight: "700",
                            padding: "2px 7px",
                            borderRadius: "999px",
                          }}
                        >
                          Naslovna
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUkloniSliku(stavka.id);
                        }}
                        aria-label={`Ukloni sliku ${index + 1}`}
                        title="Ukloni sliku"
                        style={{
                          position: "absolute",
                          top: "6px",
                          right: "6px",
                          width: "24px",
                          height: "24px",
                          borderRadius: "999px",
                          border: "1px solid rgba(255,255,255,0.2)",
                          background: "rgba(18, 20, 34, 0.85)",
                          color: "white",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          fontSize: "12px",
                        }}
                      >
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                background:
                  "linear-gradient(135deg, var(--gradient-start), var(--gradient-end))",
                color: "white",
                border: "none",
                padding: "16px",
                borderRadius: "12px",
                fontWeight: "700",
                fontSize: "16px",
                cursor: loading ? "not-allowed" : "pointer",
                boxShadow: "0 4px 20px rgba(255, 87, 34, 0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                marginTop: "10px",
                opacity: loading ? 0.7 : 1,
              }}
            >
              <i className="fa-solid fa-paper-plane"></i>{" "}
              {loading ? "Objavljivanje..." : "Objavi oglas"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}