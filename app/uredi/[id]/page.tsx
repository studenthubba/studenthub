"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase";
import Header from "../../Header";
import Toast from "../../Toast";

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

interface StavkaSlikeUredi {
  id: string;
  dbId?: number;
  url: string;
  file?: File;
  isNew?: boolean;
}

function parsirajLokaciju(rawLokacija: string): {
  opcina: string;
  adresa: string;
} {
  const cisto = (rawLokacija || "").trim();
  if (!cisto) return { opcina: "", adresa: "" };

  let adresa = "";
  let ostatak = cisto;

  const crticaMatch = cisto.match(/\s+—\s+(.+)$/);
  if (crticaMatch) {
    adresa = crticaMatch[1].trim();
    ostatak = cisto.slice(0, crticaMatch.index).trim();
  }

  const pronadjenaOpcina =
    OPCINE_SARAJEVO.find((op) =>
      ostatak.toLowerCase().includes(op.toLowerCase()),
    ) || "";

  if (!pronadjenaOpcina && !crticaMatch) {
    const dijelovi = cisto.split(",").map((d) => d.trim());
    if (dijelovi.length > 2) {
      adresa = dijelovi.slice(2).join(", ");
    }
  }

  return { opcina: pronadjenaOpcina, adresa };
}

function parsirajOpisPoTipu(rawOpis: string, tip: string): {
  cistiOpis: string;
  fakultet: string;
  tagovi: string[];
  nivoIskustva: string;
  vrstaAngazmana: string;
  jeRemote: boolean;
  periodPlate: string;
  satiDnevno: string;
} {
  let tekst = rawOpis || "";
  let fakultet = "";
  let tagovi: string[] = [];

  let nivoIskustva = "bilo_ko";
  let vrstaAngazmana = "honorarno";
  let jeRemote = false;
  let periodPlate = "mjesecno";
  let satiDnevno = "8";

  if (tip === "posao") {
    const marker = "--- Detalji posla ---";
    const idx = tekst.indexOf(marker);
    if (idx !== -1) {
      const blok = tekst.slice(idx + marker.length);
      tekst = tekst.slice(0, idx).trim();

      if (blok.includes("Nivo iskustva: Početnik")) nivoIskustva = "pocetnik";
      else if (blok.includes("Nivo iskustva: Iskusan")) nivoIskustva = "iskusan";
      else if (blok.includes("Nivo iskustva: Bilo ko")) nivoIskustva = "bilo_ko";

      if (blok.includes("Vrsta angažmana: Praksa")) vrstaAngazmana = "praksa";
      else if (blok.includes("Vrsta angažmana: Honorarno"))
        vrstaAngazmana = "honorarno";
      else if (blok.includes("Vrsta angažmana: Puno radno vrijeme"))
        vrstaAngazmana = "puno";

      if (blok.includes("Remote: Da")) jeRemote = true;
      else if (blok.includes("Remote: Ne")) jeRemote = false;

      if (blok.includes("Period isplate: Mjesečno")) periodPlate = "mjesecno";
      else if (blok.includes("Period isplate: Sedmično"))
        periodPlate = "sedmicno";
      else if (blok.includes("Period isplate: Dnevno")) periodPlate = "dnevno";
      else if (blok.includes("Period isplate: Po satu")) periodPlate = "po_satu";

      const satiMatch = blok.match(/Sati rada dnevno:\s*(\d+)h/);
      if (satiMatch) satiDnevno = satiMatch[1];
    }
  }

  if (tip === "skripta") {
    const linije = tekst.split("\n");
    const preostaleLinije: string[] = [];

    for (const linija of linije) {
      const trimmed = linija.trim();
      if (trimmed.startsWith("Fakultet:")) {
        fakultet = trimmed.replace("Fakultet:", "").trim();
      } else if (trimmed.startsWith("Tagovi:")) {
        const rawTagovi = trimmed.replace("Tagovi:", "").trim();
        if (rawTagovi) {
          tagovi = rawTagovi
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
        }
      } else {
        preostaleLinije.push(linija);
      }
    }

    tekst = preostaleLinije.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  return {
    cistiOpis: tekst,
    fakultet,
    tagovi,
    nivoIskustva,
    vrstaAngazmana,
    jeRemote,
    periodPlate,
    satiDnevno,
  };
}

export default function UrediOglasPage() {
  const { id } = useParams();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const oglasId = Array.isArray(id) ? id[0] : id;

  const [korisnikId, setKorisnikId] = useState<string | number | null>(null);
  const [tipOglasa, setTipOglasa] = useState<string>("stan");
  const [naslov, setNaslov] = useState("");
  const [opis, setOpis] = useState("");
  const [opcina, setOpcina] = useState("");
  const [adresa, setAdresa] = useState("");
  const [prikaziPrijedloge, setPrikaziPrijedloge] = useState(false);
  const [aktivniIndeks, setAktivniIndeks] = useState(-1);
  const [cijena, setCijena] = useState("");

  // Slike oglasa
  const [slike, setSlike] = useState<StavkaSlikeUredi[]>([]);
  const [obrisaneDbIds, setObrisaneDbIds] = useState<number[]>([]);
  const [zamjenaId, setZamjenaId] = useState<string | null>(null);

  // Skripta polja
  const [fakultet, setFakultet] = useState("");
  const [odabraniTagovi, setOdabraniTagovi] = useState<string[]>([]);
  const [noviTag, setNoviTag] = useState("");

  // Posao polja
  const [nivoIskustva, setNivoIskustva] = useState("bilo_ko");
  const [vrstaAngazmana, setVrstaAngazmana] = useState("honorarno");
  const [jeRemote, setJeRemote] = useState(false);
  const [periodPlate, setPeriodPlate] = useState("mjesecno");
  const [satiDnevno, setSatiDnevno] = useState("8");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const adresaBoxRef = useRef<HTMLDivElement>(null);
  const dodajSlikeInputRef = useRef<HTMLInputElement>(null);
  const zamijeniSlikuInputRef = useRef<HTMLInputElement>(null);
  const slikeRef = useRef<StavkaSlikeUredi[]>([]);

  const podrzavaViseSlika = tipOglasa === "skripta" || tipOglasa === "stan";

  const ponudjeniPrijedlozi = useMemo(() => {
    const baza = opcina ? NASELJA_PO_OPCINI[opcina] || [] : SVA_NASELJA;
    const upit = adresa.trim().toLowerCase();

    if (!upit) return baza.slice(0, 8);

    return baza
      .filter((item) => item.toLowerCase().includes(upit))
      .slice(0, 8);
  }, [opcina, adresa]);

  const ponudjeniTagovi = useMemo(() => {
    const tekst = `${naslov} ${opis} ${fakultet}`.toLowerCase();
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
  }, [naslov, opis, fakultet]);

  useEffect(() => {
    slikeRef.current = slike;
  }, [slike]);

  useEffect(() => {
    return () => {
      slikeRef.current.forEach((item) => {
        if (item.isNew && item.url.startsWith("blob:")) {
          URL.revokeObjectURL(item.url);
        }
      });
    };
  }, []);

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
    if (!oglasId) {
      setLoading(false);
      return;
    }

    const ucitajOglas = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/");
        return;
      }

      const { data, error } = await supabase
        .from("oglas")
        .select("*")
        .eq("id", oglasId)
        .single();

      if (error) {
        setToast({
          message: "Greška pri učitavanju oglasa: " + error.message,
          type: "error",
        });
      } else if (data) {
        const tip = data.tip || "stan";
        setTipOglasa(tip);
        setKorisnikId(data.korisnik_id ?? null);
        setNaslov(data.naslov ?? "");

        const lok = parsirajLokaciju(data.lokacija ?? "");
        setOpcina(lok.opcina);
        setAdresa(lok.adresa);

        const parsirano = parsirajOpisPoTipu(data.opis ?? "", tip);
        setOpis(parsirano.cistiOpis);
        setFakultet(parsirano.fakultet);
        setOdabraniTagovi(parsirano.tagovi);
        setNivoIskustva(parsirano.nivoIskustva);
        setVrstaAngazmana(parsirano.vrstaAngazmana);
        setJeRemote(parsirano.jeRemote);
        setPeriodPlate(parsirano.periodPlate);
        setSatiDnevno(parsirano.satiDnevno);

        setCijena(
          data.cijena !== null && data.cijena !== undefined
            ? String(data.cijena)
            : "",
        );

        const { data: slikeIzBaze } = await supabase
          .from("oglasi_slike")
          .select("id, slika_url, redoslijed")
          .eq("oglas_id", oglasId)
          .order("redoslijed", { ascending: true });

        if (slikeIzBaze && slikeIzBaze.length > 0) {
          setSlike(
            slikeIzBaze.map((s) => ({
              id: `db-${s.id}`,
              dbId: s.id,
              url: s.slika_url,
              isNew: false,
            })),
          );
        } else if (data.slika_url) {
          setSlike([
            {
              id: "legacy-0",
              url: data.slika_url,
              isNew: false,
            },
          ]);
        }
      }

      setLoading(false);
    };

    ucitajOglas();
  }, [oglasId, supabase, router]);

  const validirajFajl = (file: File): boolean => {
    if (!file.type.startsWith("image/")) {
      setToast({
        message: "Dozvoljeni su samo slikovni fajlovi (JPG, PNG, WEBP...).",
        type: "error",
      });
      return false;
    }
    if (file.size > MAX_SLIKA_BAJTOVA) {
      setToast({
        message: "Svaka slika mora biti manja od 5 MB.",
        type: "error",
      });
      return false;
    }
    return true;
  };

  const handleDodajNoveSlike = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const kandidati = Array.from(fileList);
    const nove: StavkaSlikeUredi[] = [];
    let odbijenoLimit = false;

    const bazaCount = podrzavaViseSlika ? slike.length : 0;

    for (const file of kandidati) {
      if (!validirajFajl(file)) continue;
      if (bazaCount + nove.length >= MAX_SLIKA_PO_OGLASU) {
        odbijenoLimit = true;
        break;
      }
      nove.push({
        id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        url: URL.createObjectURL(file),
        file,
        isNew: true,
      });
    }

    if (nove.length > 0) {
      if (podrzavaViseSlika) {
        setSlike((prev) => [...prev, ...nove]);
      } else {
        setSlike((prev) => {
          prev.forEach((item) => {
            if (item.dbId) {
              setObrisaneDbIds((ids) =>
                ids.includes(item.dbId!) ? ids : [...ids, item.dbId!],
              );
            }
            if (item.isNew && item.url.startsWith("blob:")) {
              URL.revokeObjectURL(item.url);
            }
          });
          return [nove[0]];
        });
      }
    }

    if (dodajSlikeInputRef.current) dodajSlikeInputRef.current.value = "";
    if (odbijenoLimit) {
      setToast({
        message: `Možeš imati najviše ${MAX_SLIKA_PO_OGLASU} slika po oglasu.`,
        type: "info",
      });
    }
  };

  const pokreniZamjenuSlike = (stavkaId: string) => {
    setZamjenaId(stavkaId);
    zamijeniSlikuInputRef.current?.click();
  };

  const handleZamijeniSliku = (fileList: FileList | null) => {
    const file = fileList?.[0];
    const targetId = zamjenaId;
    setZamjenaId(null);
    if (zamijeniSlikuInputRef.current) zamijeniSlikuInputRef.current.value = "";

    if (!file || !targetId) return;
    if (!validirajFajl(file)) return;

    const noviUrl = URL.createObjectURL(file);

    setSlike((prev) =>
      prev.map((item) => {
        if (item.id !== targetId) return item;
        if (item.dbId) {
          setObrisaneDbIds((ids) =>
            ids.includes(item.dbId!) ? ids : [...ids, item.dbId!],
          );
        }
        if (item.isNew && item.url.startsWith("blob:")) {
          URL.revokeObjectURL(item.url);
        }
        return {
          id: `replaced-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: noviUrl,
          file,
          isNew: true,
        };
      }),
    );
  };

  const handleObrisiSliku = (stavkaId: string) => {
    setSlike((prev) => {
      const pronadjena = prev.find((item) => item.id === stavkaId);
      if (pronadjena) {
        if (pronadjena.dbId) {
          setObrisaneDbIds((ids) =>
            ids.includes(pronadjena.dbId!) ? ids : [...ids, pronadjena.dbId!],
          );
        }
        if (pronadjena.isNew && pronadjena.url.startsWith("blob:")) {
          URL.revokeObjectURL(pronadjena.url);
        }
      }
      return prev.filter((item) => item.id !== stavkaId);
    });
  };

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

  const handleSacuvaj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oglasId) return;

    if (!naslov.trim()) {
      setToast({
        message: "Naslov je obavezan.",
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

    const cijenaTrimmed = cijena.trim();
    const cijenaBroj = cijenaTrimmed === "" ? null : Number(cijenaTrimmed);
    if (
      cijenaBroj !== null &&
      (Number.isNaN(cijenaBroj) || cijenaBroj < 0)
    ) {
      setToast({
        message: "Unesi ispravnu cijenu (0 ili veći broj).",
        type: "error",
      });
      return;
    }

    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const ownerFolder = korisnikId ?? user?.id ?? "oglas";
    const cistaAdresa = adresa.trim();
    const punaLokacija = cistaAdresa
      ? `${opcina}, Sarajevo — ${cistaAdresa}`
      : `${opcina}, Sarajevo`;

    let finalniOpis = opis.trim();

    if (tipOglasa === "skripta") {
      const dodatniRedovi: string[] = [];
      if (fakultet) dodatniRedovi.push(`Fakultet: ${fakultet}`);
      if (odabraniTagovi.length > 0) {
        dodatniRedovi.push(`Tagovi: ${odabraniTagovi.join(", ")}`);
      }
      if (dodatniRedovi.length > 0) {
        finalniOpis = `${finalniOpis}\n\n${dodatniRedovi.join("\n")}`;
      }
    }

    if (tipOglasa === "posao") {
      const detalji = `
--- Detalji posla ---
Nivo iskustva: ${nivoIskustva === "pocetnik" ? "Početnik" : nivoIskustva === "iskusan" ? "Iskusan" : "Bilo ko"}
Vrsta angažmana: ${vrstaAngazmana === "praksa" ? "Praksa" : vrstaAngazmana === "honorarno" ? "Honorarno" : "Puno radno vrijeme"}
Remote: ${jeRemote ? "Da" : "Ne"}
Period isplate: ${periodPlate === "mjesecno" ? "Mjesečno" : periodPlate === "sedmicno" ? "Sedmično" : periodPlate === "dnevno" ? "Dnevno" : "Po satu"}
Sati rada dnevno: ${satiDnevno}h
      `.trim();
      finalniOpis = `${finalniOpis}\n\n${detalji}`;
    }

    const { error } = await supabase
      .from("oglas")
      .update({
        naslov: naslov.trim(),
        opis: finalniOpis,
        lokacija: punaLokacija,
        grad: "Sarajevo",
        cijena: cijenaBroj,
      })
      .eq("id", oglasId);

    if (error) {
      setSaving(false);
      setToast({
        message: "Greška pri čuvanju: " + error.message,
        type: "error",
      });
      return;
    }

    // Upravljanje slikama u oglasi_slike
    let upozorenjeSlike: string | null = null;

    if (obrisaneDbIds.length > 0) {
      const { error: deleteErr } = await supabase
        .from("oglasi_slike")
        .delete()
        .in("id", obrisaneDbIds);

      if (deleteErr) {
        upozorenjeSlike =
          "Oglas je sačuvan, ali neke stare slike nisu obrisane: " +
          deleteErr.message;
      }
    }

    const finalneSlikeZaRedoslijed: {
      dbId?: number;
      slika_url: string;
    }[] = [];

    for (let i = 0; i < slike.length; i++) {
      const stavka = slike[i];
      if (!stavka.isNew || !stavka.file) {
        finalneSlikeZaRedoslijed.push({
          dbId: stavka.dbId,
          slika_url: stavka.url,
        });
        continue;
      }

      const fileExt =
        stavka.file.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${ownerFolder}/${Date.now()}-${i}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("oglasi-slike")
        .upload(fileName, stavka.file);

      if (uploadError) {
        upozorenjeSlike =
          "Oglas je sačuvan, ali upload neke slike nije uspio: " +
          uploadError.message;
        continue;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("oglasi-slike").getPublicUrl(fileName);

      const { data: insertedRow, error: insertErr } = await supabase
        .from("oglasi_slike")
        .insert({
          oglas_id: Number(oglasId),
          slika_url: publicUrl,
          redoslijed: i,
        })
        .select("id, slika_url")
        .single();

      if (insertErr || !insertedRow) {
        upozorenjeSlike =
          "Oglas je sačuvan, ali nova slika nije upisana u bazu: " +
          (insertErr?.message || "");
      } else {
        finalneSlikeZaRedoslijed.push({
          dbId: insertedRow.id,
          slika_url: insertedRow.slika_url,
        });
      }
    }

    for (let idx = 0; idx < finalneSlikeZaRedoslijed.length; idx++) {
      const item = finalneSlikeZaRedoslijed[idx];
      if (item.dbId) {
        await supabase
          .from("oglasi_slike")
          .update({ redoslijed: idx })
          .eq("id", item.dbId);
      }
    }

    setSaving(false);

    if (upozorenjeSlike) {
      setToast({
        message: upozorenjeSlike,
        type: "info",
      });
    } else {
      setToast({
        message: "Oglas je uspješno ažuriran.",
        type: "success",
      });
    }

    setTimeout(() => {
      router.push(`/oglas/${oglasId}`);
    }, 700);
  };

  if (loading) {
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "120px" }}>
        Učitavanje oglasa...
      </div>
    );
  }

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
        style={{
          maxWidth: "720px",
          margin: "0 auto",
          padding: "100px 20px 120px",
        }}
      >
        <div
          style={{
            background: "var(--glass-bg)",
            backdropFilter: "var(--glass-blur)",
            border: "1px solid var(--glass-border)",
            borderRadius: "24px",
            padding: "28px",
            boxShadow: "var(--glass-shadow)",
            color: "white",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              marginBottom: "22px",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "22px" }}>Uredi oglas</h2>
            <Link
              href={oglasId ? `/oglas/${oglasId}` : "/svioglasi"}
              style={{
                color: "var(--text-gray)",
                textDecoration: "none",
                fontSize: "14px",
              }}
            >
              ← Nazad
            </Link>
          </div>

          {!oglasId ? (
            <p style={{ color: "var(--text-gray)", margin: 0 }}>
              Nedostaje ID oglasa u putanji.
            </p>
          ) : (
            <form
              onSubmit={handleSacuvaj}
              style={{ display: "flex", flexDirection: "column", gap: "18px" }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontSize: "14px",
                    color: "var(--text-gray)",
                  }}
                >
                  Naslov
                </label>
                <input
                  type="text"
                  value={naslov}
                  onChange={(e) => setNaslov(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontSize: "14px",
                    color: "var(--text-gray)",
                  }}
                >
                  Opis
                </label>
                <textarea
                  rows={5}
                  value={opis}
                  onChange={(e) => setOpis(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                    resize: "vertical",
                  }}
                />
              </div>

              {/* LOKACIJA: GRAD SARAJEVO + OBAVEZNA OPĆINA + AUTOCOMPLETE NASELJE/ADRESA */}
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <label
                  style={{
                    display: "block",
                    fontSize: "14px",
                    color: "var(--text-gray)",
                  }}
                >
                  Lokacija *
                </label>

                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <div
                    style={{
                      flex: "1 1 160px",
                      background: "rgba(255, 255, 255, 0.03)",
                      border: "1px solid rgba(255,255,255,0.14)",
                      padding: "12px 14px",
                      borderRadius: "14px",
                      color: "var(--text-gray)",
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <i
                      className="fa-solid fa-location-dot"
                      style={{ color: "var(--primary-orange)" }}
                    ></i>
                    <span>Sarajevo</span>
                  </div>

                  <select
                    value={opcina}
                    onChange={(e) => {
                      setOpcina(e.target.value);
                      setAdresa("");
                    }}
                    required
                    style={{
                      flex: "2 1 220px",
                      padding: "12px 14px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255,255,255,0.14)",
                      background: "rgba(255,255,255,0.05)",
                      color: opcina ? "white" : "var(--text-gray)",
                      fontSize: "14px",
                      outline: "none",
                      cursor: "pointer",
                    }}
                  >
                    <option value="" disabled>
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
                        : "Naselje ili ulica (opciono, npr. Soukbunar)"
                    }
                    style={{
                      width: "100%",
                      padding: "12px 14px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255,255,255,0.14)",
                      background: "rgba(255,255,255,0.05)",
                      color: "white",
                      fontSize: "14px",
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
                            padding: "10px 14px",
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

              {/* DODATNE OPCIJE ZA SKRIPTE */}
              {tipOglasa === "skripta" && (
                <>
                  <div>
                    <label
                      style={{
                        display: "block",
                        marginBottom: "6px",
                        fontSize: "14px",
                        color: "var(--text-gray)",
                      }}
                    >
                      Fakultet
                    </label>
                    <select
                      value={fakultet}
                      onChange={(e) => setFakultet(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        borderRadius: "14px",
                        border: "1px solid rgba(255,255,255,0.14)",
                        background: "rgba(255,255,255,0.05)",
                        color: fakultet ? "white" : "var(--text-gray)",
                        fontSize: "14px",
                        outline: "none",
                        cursor: "pointer",
                      }}
                    >
                      <option value="">Izaberi fakultet (opciono)...</option>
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
                      padding: "14px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255, 255, 255, 0.08)",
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

                    {ponudjeniTagovi.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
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
                              }}
                            >
                              {aktivan ? "✓ " : "+ "}
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: "flex", gap: "8px" }}>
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
                        placeholder="Dodaj svoj tag..."
                        style={{
                          flex: 1,
                          padding: "10px 12px",
                          borderRadius: "10px",
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: "rgba(255,255,255,0.05)",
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
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: "rgba(255,255,255,0.08)",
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
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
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

              {/* DODATNE OPCIJE ZA POSLOVE */}
              {tipOglasa === "posao" && (
                <>
                  <div>
                    <label
                      style={{
                        display: "block",
                        marginBottom: "6px",
                        fontSize: "14px",
                        color: "var(--text-gray)",
                      }}
                    >
                      Nivo iskustva
                    </label>
                    <select
                      value={nivoIskustva}
                      onChange={(e) => setNivoIskustva(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        borderRadius: "14px",
                        border: "1px solid rgba(255,255,255,0.14)",
                        background: "rgba(255,255,255,0.05)",
                        color: "white",
                        fontSize: "14px",
                        outline: "none",
                        cursor: "pointer",
                      }}
                    >
                      <option value="bilo_ko">Bilo ko</option>
                      <option value="pocetnik">Početnik</option>
                      <option value="iskusan">Iskusan</option>
                    </select>
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        marginBottom: "6px",
                        fontSize: "14px",
                        color: "var(--text-gray)",
                      }}
                    >
                      Vrsta angažmana
                    </label>
                    <select
                      value={vrstaAngazmana}
                      onChange={(e) => setVrstaAngazmana(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        borderRadius: "14px",
                        border: "1px solid rgba(255,255,255,0.14)",
                        background: "rgba(255,255,255,0.05)",
                        color: "white",
                        fontSize: "14px",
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
                      padding: "12px 14px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <input
                      type="checkbox"
                      id="urediRemoteCheck"
                      checked={jeRemote}
                      onChange={(e) => setJeRemote(e.target.checked)}
                      style={{
                        width: "18px",
                        height: "18px",
                        cursor: "pointer",
                        accentColor: "var(--primary-orange)",
                      }}
                    />
                    <label
                      htmlFor="urediRemoteCheck"
                      style={{ cursor: "pointer", fontSize: "14px" }}
                    >
                      Moguć rad na daljinu (Remote)
                    </label>
                  </div>

                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: "160px" }}>
                      <label
                        style={{
                          display: "block",
                          marginBottom: "6px",
                          fontSize: "14px",
                          color: "var(--text-gray)",
                        }}
                      >
                        Period isplate
                      </label>
                      <select
                        value={periodPlate}
                        onChange={(e) => setPeriodPlate(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "12px 14px",
                          borderRadius: "14px",
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: "rgba(255,255,255,0.05)",
                          color: "white",
                          fontSize: "14px",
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

                    <div style={{ flex: 1, minWidth: "160px" }}>
                      <label
                        style={{
                          display: "block",
                          marginBottom: "6px",
                          fontSize: "14px",
                          color: "var(--text-gray)",
                        }}
                      >
                        Sati rada dnevno
                      </label>
                      <select
                        value={satiDnevno}
                        onChange={(e) => setSatiDnevno(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "12px 14px",
                          borderRadius: "14px",
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: "rgba(255,255,255,0.05)",
                          color: "white",
                          fontSize: "14px",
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
                </>
              )}

              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontSize: "14px",
                    color: "var(--text-gray)",
                  }}
                >
                  {tipOglasa === "posao" ? "Iznos plate (KM)" : "Cijena (KM)"}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  autoComplete="off"
                  value={cijena}
                  onChange={(e) => setCijena(e.target.value)}
                  onWheel={(e) => e.currentTarget.blur()}
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              {/* UPRAVLJANJE SLIKAMA: DODAJ / PROMIJENI / OBRIŠI */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  background: "rgba(255, 255, 255, 0.03)",
                  padding: "14px",
                  borderRadius: "14px",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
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
                    {podrzavaViseSlika ? "Slike oglasa" : "Slika oglasa"}
                  </label>
                  <span
                    style={{
                      fontSize: "12px",
                      color: "var(--primary-orange)",
                      fontWeight: "600",
                    }}
                  >
                    {slike.length} / {MAX_SLIKA_PO_OGLASU}
                  </span>
                </div>

                <div
                  onClick={() => dodajSlikeInputRef.current?.click()}
                  style={{
                    border: "2px dashed var(--glass-border)",
                    borderRadius: "14px",
                    padding: "18px",
                    textAlign: "center",
                    cursor: "pointer",
                    background: "rgba(255, 255, 255, 0.02)",
                  }}
                >
                  <i
                    className="fa-solid fa-plus"
                    style={{
                      color: "var(--primary-orange)",
                      marginRight: "8px",
                    }}
                  ></i>
                  <span style={{ fontSize: "13px", color: "white" }}>
                    {podrzavaViseSlika
                      ? "Klikni da dodaš nove slike"
                      : slike.length > 0
                        ? "Klikni da postaviš drugu sliku"
                        : "Klikni da dodaš sliku"}
                  </span>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--text-gray)",
                      marginTop: "4px",
                    }}
                  >
                    JPG, PNG, WEBP • max 5 MB po slici
                  </div>
                </div>

                <input
                  ref={dodajSlikeInputRef}
                  type="file"
                  accept="image/*"
                  multiple={podrzavaViseSlika}
                  style={{ display: "none" }}
                  onChange={(e) => handleDodajNoveSlike(e.target.files)}
                />

                <input
                  ref={zamijeniSlikuInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => handleZamijeniSliku(e.target.files)}
                />

                {slike.length > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill, minmax(135px, 1fr))",
                      gap: "12px",
                      marginTop: "4px",
                    }}
                  >
                    {slike.map((stavka, index) => (
                      <div
                        key={stavka.id}
                        style={{
                          position: "relative",
                          borderRadius: "12px",
                          overflow: "hidden",
                          border:
                            index === 0
                              ? "2px solid var(--primary-orange)"
                              : "1px solid rgba(255,255,255,0.12)",
                          background: "rgba(255,255,255,0.04)",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <div
                          style={{
                            position: "relative",
                            aspectRatio: "1 / 1",
                            width: "100%",
                          }}
                        >
                          <img
                            src={stavka.url}
                            alt={`Slika ${index + 1}`}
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
                                top: "6px",
                                left: "6px",
                                background: "var(--primary-orange)",
                                color: "white",
                                fontSize: "10px",
                                fontWeight: 700,
                                padding: "2px 7px",
                                borderRadius: "999px",
                              }}
                            >
                              Naslovna
                            </span>
                          )}
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            padding: "8px",
                            background: "rgba(15, 16, 28, 0.85)",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => pokreniZamjenuSlike(stavka.id)}
                            style={{
                              flex: 1,
                              padding: "6px 8px",
                              borderRadius: "8px",
                              border: "1px solid rgba(255,255,255,0.14)",
                              background: "rgba(255,255,255,0.07)",
                              color: "white",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Promijeni
                          </button>
                          <button
                            type="button"
                            onClick={() => handleObrisiSliku(stavka.id)}
                            aria-label={`Obriši sliku ${index + 1}`}
                            style={{
                              padding: "6px 8px",
                              borderRadius: "8px",
                              border: "1px solid rgba(255, 87, 34, 0.4)",
                              background: "rgba(255, 87, 34, 0.16)",
                              color: "#FF9E7D",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Obriši
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding: "12px 22px",
                    borderRadius: "14px",
                    border: "none",
                    background: "var(--primary-orange)",
                    color: "white",
                    fontWeight: 600,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  {saving ? "Čuvanje..." : "Sačuvaj izmjene"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </>
  );
}