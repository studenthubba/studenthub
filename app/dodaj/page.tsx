"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import Toast from "../components/Toast";
import Header from "../Header";

const MAX_SLIKA_BAJTOVA = 5 * 1024 * 1024; // 5 MB po slici
const MAX_SLIKA_PO_OGLASU = 8;

const OPCINE_SARAJEVO = [
  "Stari Grad",
  "Centar",
  "Novo Sarajevo",
  "Novi Grad",
  "Ilidža",
  "Vogošća",
  "Hadžići",
  "Ilijaš",
  "Trnovo",
];

const NASELJA_PO_OPCINI: Record<string, string[]> = {
  "Stari Grad": [
    "Baščaršija",
    "Bistrik",
    "Kovači",
    "Vratnik",
    "Sedrenik",
    "Logavina",
    "Mejtaš",
    "Komatin",
    "Boguševac",
    "Hrid",
    "Bostarići",
    "Alifakovac",
    "Mahmutovac",
    "Jarčedoli",
    "Mošćanica",
    "Zlatni Do",
    "Mijatovića Kosa",
  ],
  Centar: [
    "Marijin Dvor",
    "Skenderija",
    "Ciglane",
    "Koševo",
    "Koševsko Brdo",
    "Breka",
    "Bjelave",
    "Grdonj",
    "Crni Vrh",
    "Soukbunar",
    "Gornji Velešići",
    "Donji Velešići",
    "Pionirska Dolina",
    "Nahorevo",
    "Poljine",
    "Slatina",
    "Sutjeska",
    "Park-šuma Betanija",
  ],
  "Novo Sarajevo": [
    "Grbavica",
    "Kovačići",
    "Hrasno",
    "Čengić Vila",
    "Pofalići",
    "Dolac Malta",
    "Vraca",
    "Gornji Kovačići",
    "Trg Heroja",
    "Malta",
    "Hrasno Brdo",
    "Željeznički",
  ],
  "Novi Grad": [
    "Alipašino Polje",
    "Otoka",
    "Čengić Vila II",
    "Dobrinja",
    "Mojmilo",
    "Švrakino Selo",
    "Briješće",
    "Boljakov Potok",
    "Buća Potok",
    "Reljevo",
    "Rajlovac",
    "Zabrđe",
    "Sokolje",
    "Nedžarići",
    "Aerodromsko Naselje",
    "Dobrinja I–V",
    "Alipašino Polje A–C",
  ],
  Ilidža: [
    "Ilidža centar",
    "Stup",
    "Lučani",
    "Butmir",
    "Hrasnica",
    "Sokolović Kolonija",
    "Otes",
    "Pejton",
    "Blažuj",
    "Vrelo Bosne",
    "Osijek",
    "Doglodi",
    "Rakovica",
    "Kobiljača",
    "Kiseljak / Ilidža",
  ],
  Vogošća: [
    "Vogošća centar",
    "Hotonj",
    "Semizovac",
    "Kobilja Glava",
    "Svrake",
    "Blagovac",
    "Uglješići",
    "Gora",
    "Tihovići",
  ],
  Hadžići: [
    "Hadžići centar",
    "Tarčin",
    "Pazarić",
    "Binježevo",
    "Drozgometva",
    "Košćan",
    "Mokrine",
    "Zovik",
  ],
  Ilijaš: [
    "Ilijaš centar",
    "Lješevo",
    "Misoča",
    "Srednje",
    "Podlugovi",
    "Breza / Ilijaš",
    "Malešići",
    "Dragoradi",
  ],
  Trnovo: [
    "Trnovo centar",
    "Bjelašnica",
    "Babin Do",
    "Kijevo",
    "Šabići",
    "Dejčići",
    "Umoljani",
    "Lukomir",
  ],
};

const SVA_NASELJA = Array.from(
  new Set(Object.values(NASELJA_PO_OPCINI).flat()),
);

const FAKULTETI_SARAJEVO = [
  "Elektrotehnički fakultet (ETF)",
  "Prirodno-matematički fakultet (PMF)",
  "Ekonomski fakultet (EFSA)",
  "Pravni fakultet",
  "Medicinski fakultet",
  "Filozofski fakultet",
  "Arhitektonski fakultet",
  "Građevinski fakultet",
  "Mašinski fakultet",
  "Fakultet elektrotehnike (FET Tuzla / ostalo)",
  "International Burch University (IBU)",
  "International University of Sarajevo (IUS)",
  "SSST",
  "Drugi fakultet",
];

interface PraviloTagova {
  kljucneRijeci: string[];
  tagovi: string[];
}

const PRAVILA_TAGOVA: PraviloTagova[] = [
  {
    kljucneRijeci: ["etf", "elektrotehn", "elektrotehnicki", "elektrotehnički"],
    tagovi: ["ETF", "Elektrotehnički fakultet"],
  },
  {
    kljucneRijeci: ["pmf", "prirodno-matematicki", "prirodno-matematički", "matemat"],
    tagovi: ["PMF", "matematika"],
  },
  {
    kljucneRijeci: ["efsa", "ekonom"],
    tagovi: ["EFSA", "ekonomija"],
  },
  {
    kljucneRijeci: ["pravn", "pravo"],
    tagovi: ["Pravni fakultet", "pravo"],
  },
  {
    kljucneRijeci: ["medicin", "mef"],
    tagovi: ["Medicinski fakultet", "medicina"],
  },
  {
    kljucneRijeci: ["filozof"],
    tagovi: ["Filozofski fakultet"],
  },
  {
    kljucneRijeci: ["arhitek"],
    tagovi: ["Arhitektonski fakultet"],
  },
  {
    kljucneRijeci: ["gradevin", "građevin"],
    tagovi: ["Građevinski fakultet"],
  },
  {
    kljucneRijeci: ["masin", "mašin"],
    tagovi: ["Mašinski fakultet"],
  },
  {
    kljucneRijeci: ["zbirka", "zbirke"],
    tagovi: ["zbirka"],
  },
  {
    kljucneRijeci: ["skripta", "skripte"],
    tagovi: ["skripta"],
  },
  {
    kljucneRijeci: ["ispit", "ispiti", "rok", "rokovi", "kolokvij"],
    tagovi: ["ispitni rokovi", "priprema za ispit"],
  },
  {
    kljucneRijeci: ["zadaci", "zadatak", "vjezbe", "vježbe"],
    tagovi: ["zadaci", "vježbe"],
  },
  {
    kljucneRijeci: ["predavanja", "biljeske", "bilješke", "sveska"],
    tagovi: ["predavanja", "bilješke"],
  },
  {
    kljucneRijeci: ["programir", "c++", "c#", "java", "python", "algoritm", "kod"],
    tagovi: ["programiranje", "algoritmi"],
  },
  {
    kljucneRijeci: ["analiza", "integrali", "derivacij", "linearna"],
    tagovi: ["analiza", "matematika"],
  },
  {
    kljucneRijeci: ["statistik", "vjerovatnoc", "vjerovatnoć"],
    tagovi: ["statistika", "vjerovatnoća"],
  },
];

interface OdabranaSlika {
  id: string;
  file: File;
  previewUrl: string;
}

export default function DodajOglasPage() {
  const [loading, setLoading] = useState(false);
  const [tipOglasa, setTipOglasa] = useState("");
  const [opcina, setOpcina] = useState("");
  const [adresa, setAdresa] = useState("");
  const [prikaziPrijedloge, setPrikaziPrijedloge] = useState(false);
  const [aktivniIndeks, setAktivniIndeks] = useState(-1);

  const [naslovVrijednost, setNaslovVrijednost] = useState("");
  const [opisVrijednost, setOpisVrijednost] = useState("");
  const [fakultet, setFakultet] = useState("");
  const [odabraniTagovi, setOdabraniTagovi] = useState<string[]>([]);
  const [noviTag, setNoviTag] = useState("");

  const [slike, setSlike] = useState<OdabranaSlika[]>([]);
  const [jePremium, setJePremium] = useState(false);
  const [jeFirma, setJeFirma] = useState(false);
  const [loadingUloga, setLoadingUloga] = useState(true);

  const [nivoIskustva, setNivoIskustva] = useState("bilo_ko");
  const [vrstaAngazmana, setVrstaAngazmana] = useState("honorarno");
  const [jeRemote, setJeRemote] = useState(false);
  const [periodPlate, setPeriodPlate] = useState("mjesecno");
  const [satiDnevno, setSatiDnevno] = useState("8");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const slikeRef = useRef<OdabranaSlika[]>([]);
  const adresaBoxRef = useRef<HTMLDivElement>(null);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const supabase = createClient();
  const router = useRouter();

  const ponudjeniPrijedlozi = useMemo(() => {
    const baza = opcina ? NASELJA_PO_OPCINI[opcina] || [] : SVA_NASELJA;
    const upit = adresa.trim().toLowerCase();

    if (!upit) return baza.slice(0, 8);

    return baza
      .filter((item) => item.toLowerCase().includes(upit))
      .slice(0, 8);
  }, [opcina, adresa]);

  const ponudjeniTagovi = useMemo(() => {
    const tekst = `${naslovVrijednost} ${opisVrijednost} ${fakultet}`.toLowerCase();
    const pogodjeni: string[] = [];

    for (const pravilo of PRAVILA_TAGOVA) {
      const poklapaSe = pravilo.kljucneRijeci.some((kljuc) =>
        tekst.includes(kljuc),
      );
      if (poklapaSe) {
        for (const t of pravilo.tagovi) {
          if (!pogodjeni.includes(t)) pogodjeni.push(t);
        }
      }
    }

    if (fakultet && fakultet !== "Drugi fakultet") {
      const kratkiNaziv = fakultet.split(" (")[0];
      if (kratkiNaziv && !pogodjeni.includes(kratkiNaziv)) {
        pogodjeni.unshift(kratkiNaziv);
      }
    }

    return pogodjeni.slice(0, 10);
  }, [naslovVrijednost, opisVrijednost, fakultet]);

  useEffect(() => {
    setAktivniIndeks(-1);
  }, [ponudjeniPrijedlozi]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        adresaBoxRef.current &&
        !adresaBoxRef.current.contains(event.target as Node)
      ) {
        setPrikaziPrijedloge(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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

  const naslovPlaceholder = useMemo(() => {
    if (tipOglasa === "poslovi") {
      return "npr. Tražimo junior frontend developera";
    }
    if (tipOglasa === "skripte") {
      return "npr. ETF zbirka zadataka — Analiza 2";
    }
    if (tipOglasa === "stanovi") {
      return "npr. Jednosoban stan na Grbavici";
    }
    return "npr. Skripta, zbirka ili stan...";
  }, [tipOglasa]);

  const toggleTag = (tag: string) => {
    const cistTag = tag.trim();
    if (!cistTag) return;
    setOdabraniTagovi((prev) =>
      prev.some((t) => t.toLowerCase() === cistTag.toLowerCase())
        ? prev.filter((t) => t.toLowerCase() !== cistTag.toLowerCase())
        : [...prev, cistTag],
    );
  };

  const handleDodajCustomTag = () => {
    const cistTag = noviTag.trim().replace(/^#+/, "");
    if (!cistTag) return;
    if (!odabraniTagovi.some((t) => t.toLowerCase() === cistTag.toLowerCase())) {
      setOdabraniTagovi((prev) => [...prev, cistTag]);
    }
    setNoviTag("");
  };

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

  const handleAdresaKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!prikaziPrijedloge || ponudjeniPrijedlozi.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAktivniIndeks((prev) =>
        prev < ponudjeniPrijedlozi.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktivniIndeks((prev) =>
        prev > 0 ? prev - 1 : ponudjeniPrijedlozi.length - 1,
      );
    } else if (e.key === "Enter" && aktivniIndeks >= 0) {
      e.preventDefault();
      setAdresa(ponudjeniPrijedlozi[aktivniIndeks]);
      setPrikaziPrijedloge(false);
    } else if (e.key === "Escape") {
      setPrikaziPrijedloge(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!tipOglasa) {
      setToast({
        message: "Molimo izaberi kategoriju oglasa.",
        type: "error",
      });
      return;
    }

    if (!opcina) {
      setToast({
        message: "Molimo izaberi općinu u Sarajevu.",
        type: "error",
      });
      return;
    }

    setLoading(true);

    const naslov = naslovVrijednost.trim();
    const cistaAdresa = adresa.trim();
    const lokacija = cistaAdresa
      ? `${opcina}, Sarajevo — ${cistaAdresa}`
      : `${opcina}, Sarajevo`;

    let opis = opisVrijednost;

    if (tipOglasa === "skripte") {
      const dodatniRedovi: string[] = [];
      if (fakultet) {
        dodatniRedovi.push(`Fakultet: ${fakultet}`);
      }
      if (odabraniTagovi.length > 0) {
        dodatniRedovi.push(`Tagovi: ${odabraniTagovi.join(", ")}`);
      }
      if (dodatniRedovi.length > 0) {
        opis = `${opis}\n\n${dodatniRedovi.join("\n")}`;
      }
    }

    const cijenaElement = e.currentTarget.elements.namedItem(
      "cijena",
    ) as HTMLInputElement | null;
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
        grad: "Sarajevo",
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
                  color: tipOglasa ? "white" : "var(--text-gray)",
                  fontSize: "15px",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                <option
                  value=""
                  disabled
                  style={{ background: "#141428", color: "#B0B0C0" }}
                >
                  Izaberi kategoriju...
                </option>
                {jeFirma ? (
                  <option
                    value="poslovi"
                    style={{ background: "#141428", color: "white" }}
                  >
                    Posao / Praksa
                  </option>
                ) : (
                  <>
                    <option
                      value="stanovi"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Stan
                    </option>
                    <option
                      value="skripte"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Skripta / Materijal
                    </option>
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
                value={naslovVrijednost}
                onChange={(e) => setNaslovVrijednost(e.target.value)}
                placeholder={naslovPlaceholder}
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
                value={opisVrijednost}
                onChange={(e) => setOpisVrijednost(e.target.value)}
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
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <label
                style={{
                  fontSize: "14px",
                  color: "var(--text-gray)",
                  fontWeight: "500",
                }}
              >
                {tipOglasa === "poslovi" ? "Lokacija firme" : "Lokacija"} *
              </label>
              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    flex: "1 1 180px",
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    padding: "14px 16px",
                    borderRadius: "12px",
                    color: "var(--text-gray)",
                    fontSize: "15px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    userSelect: "none",
                  }}
                >
                  <i
                    className="fa-solid fa-location-dot"
                    style={{ color: "var(--primary-orange)" }}
                  ></i>
                  <span>Sarajevo</span>
                </div>

                <select
                  name="opcina"
                  value={opcina}
                  onChange={(e) => {
                    setOpcina(e.target.value);
                    setAdresa("");
                  }}
                  required
                  style={{
                    flex: "2 1 240px",
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    padding: "14px 16px",
                    borderRadius: "12px",
                    color: opcina ? "white" : "var(--text-gray)",
                    fontSize: "15px",
                    outline: "none",
                    cursor: "pointer",
                  }}
                >
                  <option
                    value=""
                    disabled
                    style={{ background: "#141428", color: "#B0B0C0" }}
                  >
                    Izaberi općinu...
                  </option>
                  {OPCINE_SARAJEVO.map((nazivOpcine) => (
                    <option
                      key={nazivOpcine}
                      value={nazivOpcine}
                      style={{ background: "#141428", color: "white" }}
                    >
                      {nazivOpcine}
                    </option>
                  ))}
                </select>
              </div>

              <div ref={adresaBoxRef} style={{ position: "relative" }}>
                <input
                  name="adresa"
                  type="text"
                  autoComplete="off"
                  value={adresa}
                  onFocus={() => setPrikaziPrijedloge(true)}
                  onKeyDown={handleAdresaKeyDown}
                  onChange={(e) => {
                    setAdresa(e.target.value);
                    setPrikaziPrijedloge(true);
                  }}
                  placeholder={
                    opcina
                      ? `Naselje ili ulica u općini ${opcina} (opciono)`
                      : "Naselje ili ulica (opciono, npr. Dobrinja, Koševo)"
                  }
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

                {prikaziPrijedloge && ponudjeniPrijedlozi.length > 0 && (
                  <div
                    style={{
                      position: "absolute",
                      top: "calc(100% + 6px)",
                      left: 0,
                      right: 0,
                      background: "#151629",
                      border: "1px solid rgba(255, 255, 255, 0.14)",
                      borderRadius: "12px",
                      overflow: "hidden",
                      zIndex: 25,
                      boxShadow: "0 12px 30px rgba(0, 0, 0, 0.45)",
                    }}
                  >
                    {ponudjeniPrijedlozi.map((prijedlog, idx) => (
                      <button
                        key={prijedlog}
                        type="button"
                        onMouseEnter={() => setAktivniIndeks(idx)}
                        onClick={() => {
                          setAdresa(prijedlog);
                          setPrikaziPrijedloge(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "11px 16px",
                          background:
                            idx === aktivniIndeks
                              ? "rgba(255, 87, 34, 0.18)"
                              : "transparent",
                          border: "none",
                          borderBottom:
                            "1px solid rgba(255, 255, 255, 0.05)",
                          color: "white",
                          fontSize: "14px",
                          textAlign: "left",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <i
                          className="fa-solid fa-location-crosshairs"
                          style={{
                            color: "var(--primary-orange)",
                            fontSize: "12px",
                          }}
                        ></i>
                        <span>{prijedlog}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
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
                    <option
                      value="bilo_ko"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Bilo ko
                    </option>
                    <option
                      value="pocetnik"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Početnik
                    </option>
                    <option
                      value="iskusan"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Iskusan
                    </option>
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
                    <option
                      value="praksa"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Praksa
                    </option>
                    <option
                      value="honorarno"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Honorarno
                    </option>
                    <option
                      value="puno"
                      style={{ background: "#141428", color: "white" }}
                    >
                      Puno radno vrijeme
                    </option>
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
                      <option
                        value="mjesecno"
                        style={{ background: "#141428", color: "white" }}
                      >
                        Mjesečno
                      </option>
                      <option
                        value="sedmicno"
                        style={{ background: "#141428", color: "white" }}
                      >
                        Sedmično
                      </option>
                      <option
                        value="dnevno"
                        style={{ background: "#141428", color: "white" }}
                      >
                        Dnevno
                      </option>
                      <option
                        value="po_satu"
                        style={{ background: "#141428", color: "white" }}
                      >
                        Po satu
                      </option>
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
                      <option
                        value="2"
                        style={{ background: "#141428", color: "white" }}
                      >
                        2 sata
                      </option>
                      <option
                        value="4"
                        style={{ background: "#141428", color: "white" }}
                      >
                        4 sata
                      </option>
                      <option
                        value="6"
                        style={{ background: "#141428", color: "white" }}
                      >
                        6 sati
                      </option>
                      <option
                        value="8"
                        style={{ background: "#141428", color: "white" }}
                      >
                        8 sati
                      </option>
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
                    Fakultet
                  </label>
                  <select
                    value={fakultet}
                    onChange={(e) => setFakultet(e.target.value)}
                    style={{
                      width: "100%",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      padding: "14px 16px",
                      borderRadius: "12px",
                      color: fakultet ? "white" : "var(--text-gray)",
                      fontSize: "15px",
                      outline: "none",
                      cursor: "pointer",
                    }}
                  >
                    <option
                      value=""
                      style={{ background: "#141428", color: "#B0B0C0" }}
                    >
                      Izaberi fakultet (opciono)...
                    </option>
                    {FAKULTETI_SARAJEVO.map((nazivFakulteta) => (
                      <option
                        key={nazivFakulteta}
                        value={nazivFakulteta}
                        style={{ background: "#141428", color: "white" }}
                      >
                        {nazivFakulteta}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    background: "rgba(255, 255, 255, 0.03)",
                    padding: "15px",
                    borderRadius: "12px",
                    border: "1px solid rgba(255, 255, 255, 0.07)",
                  }}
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
                      Tagovi (automatski ponuđeni na osnovu unosa)
                    </label>
                    <span
                      style={{ fontSize: "11px", color: "var(--text-gray)" }}
                    >
                      Klikni za izbor
                    </span>
                  </div>

                  {ponudjeniTagovi.length > 0 ? (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "8px",
                      }}
                    >
                      {ponudjeniTagovi.map((tag) => {
                        const aktivan = odabraniTagovi.some(
                          (t) => t.toLowerCase() === tag.toLowerCase(),
                        );
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "999px",
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                              border: aktivan
                                ? "1px solid var(--primary-orange)"
                                : "1px solid rgba(255, 255, 255, 0.14)",
                              background: aktivan
                                ? "rgba(255, 87, 34, 0.22)"
                                : "rgba(255, 255, 255, 0.04)",
                              color: aktivan ? "#FF9E7D" : "white",
                              transition: "all 0.15s ease",
                            }}
                          >
                            {aktivan ? "✓ " : "+ "}
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p
                      style={{
                        fontSize: "12px",
                        color: "var(--text-gray)",
                        margin: 0,
                      }}
                    >
                      Upiši naziv, opis ili izaberi fakultet (npr. „ETF zbirka“)
                      pa će se tagovi pojaviti ovdje.
                    </p>
                  )}

                  <div style={{ display: "flex", gap: "8px", marginTop: "2px" }}>
                    <input
                      type="text"
                      value={noviTag}
                      onChange={(e) => setNoviTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleDodajCustomTag();
                        }
                      }}
                      placeholder="Dodaj svoj tag (npr. analiza 2)..."
                      style={{
                        flex: 1,
                        background: "rgba(255, 255, 255, 0.05)",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                        padding: "10px 12px",
                        borderRadius: "10px",
                        color: "white",
                        fontSize: "13px",
                        outline: "none",
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleDodajCustomTag}
                      style={{
                        padding: "10px 14px",
                        borderRadius: "10px",
                        border: "1px solid rgba(255, 255, 255, 0.14)",
                        background: "rgba(255, 255, 255, 0.08)",
                        color: "white",
                        fontSize: "13px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Dodaj
                    </button>
                  </div>

                  {odabraniTagovi.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "6px",
                        marginTop: "4px",
                      }}
                    >
                      {odabraniTagovi.map((tag) => (
                        <span
                          key={tag}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 10px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 600,
                            background: "rgba(255, 87, 34, 0.16)",
                            border: "1px solid rgba(255, 87, 34, 0.45)",
                            color: "white",
                          }}
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() => toggleTag(tag)}
                            aria-label={`Ukloni tag ${tag}`}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "white",
                              cursor: "pointer",
                              padding: 0,
                              fontSize: "12px",
                              lineHeight: 1,
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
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
                  {podrzavaViseSlika
                    ? "Slike (Opciono, više slika)"
                    : "Slika (Opciono)"}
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
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(110px, 1fr))",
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