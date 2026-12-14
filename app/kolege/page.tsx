"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import { otvoriKolegaChatSobu } from "../../lib/chat";
import Header, { openAuthModal } from "../Header";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";

interface Fakultet {
  id: number | string;
  naziv: string;
}

interface Kolega {
  id: number;
  ime: string;
  prezime?: string | null;
  grad?: string | null;
  slika_url?: string | null;
  godina_studija?: string | number | null;
  fakultet_id?: number | string | null;
  fakulteti?: { naziv?: string | null } | { naziv?: string | null }[] | null;
}

export default function KolegePage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const authModalOpenedRef = useRef(false);

  const [kolege, setKolege] = useState<Kolega[]>([]);
  const [fakulteti, setFakulteti] = useState<Fakultet[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [currentKorisnikId, setCurrentKorisnikId] = useState<number | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [otvaranjeChatId, setOtvaranjeChatId] = useState<number | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  // Filteri
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFakultet, setSelectedFakultet] = useState("");
  const [selectedGodina, setSelectedGodina] = useState("");
  const [selectedGrad, setSelectedGrad] = useState("");

  const ucitajPodatke = useCallback(async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    const authenticated = Boolean(session?.user);
    setIsAuthenticated(authenticated);

    let mojId: number | null = null;
    if (session?.user) {
      const { data: mojProfil } = await supabase
        .from("korisnici")
        .select("id")
        .eq("auth_user_id", session.user.id)
        .single();

      if (mojProfil?.id) {
        mojId = mojProfil.id;
        setCurrentKorisnikId(mojProfil.id);
      }
    } else {
      setCurrentKorisnikId(null);
    }

    const [{ data: studentiData }, { data: fakultetiData }] = await Promise.all(
      [
        supabase
          .from("korisnici")
          .select(
            "id, ime, prezime, grad, slika_url, godina_studija, fakultet_id, fakulteti(naziv)",
          )
          .eq("uloga", "student")
          .order("ime", { ascending: true }),
        supabase.from("fakulteti").select("id, naziv").order("naziv", {
          ascending: true,
        }),
      ],
    );

    if (studentiData) {
      const sviStudenti = studentiData as Kolega[];
      const filtriraniStudenti = mojId
        ? sviStudenti.filter((s: Kolega) => s.id !== mojId)
        : sviStudenti;
      setKolege(filtriraniStudenti);
    }

    if (fakultetiData) {
      setFakulteti(fakultetiData as Fakultet[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    ucitajPodatke();
  }, [ucitajPodatke]);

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
          "Prijavi se ili napravi studentski nalog da vidiš i kontaktiraš kolege.",
        onClose: () => router.push("/"),
      });
    }, 50);

    return () => clearTimeout(timer);
  }, [isAuthenticated, router]);

  const gradovi = useMemo(() => {
    const lista = kolege
      .map((k) => k.grad?.trim())
      .filter((g): g is string => Boolean(g));
    return Array.from(new Set(lista)).sort((a, b) => a.localeCompare(b, "bs"));
  }, [kolege]);

  const getFakultetNaziv = useCallback(
    (kolega: Kolega) => {
      if (Array.isArray(kolega.fakulteti) && kolega.fakulteti[0]?.naziv) {
        return kolega.fakulteti[0].naziv;
      }
      if (
        kolega.fakulteti &&
        !Array.isArray(kolega.fakulteti) &&
        kolega.fakulteti.naziv
      ) {
        return kolega.fakulteti.naziv;
      }
      if (kolega.fakultet_id !== null && kolega.fakultet_id !== undefined) {
        const pronadjen = fakulteti.find(
          (f) => String(f.id) === String(kolega.fakultet_id),
        );
        if (pronadjen?.naziv) return pronadjen.naziv;
      }
      return "Fakultet nije naveden";
    },
    [fakulteti],
  );

  const formatGodinaStudija = (godina?: string | number | null) => {
    if (!godina) return "Godina nije navedena";
    const tekst = String(godina).trim();
    if (tekst.toLowerCase() === "master") return "Master studij";
    if (tekst.includes("god")) return tekst;
    return `${tekst}. godina`;
  };

  const getInicijali = (ime?: string | null, prezime?: string | null) => {
    const prvo = ime?.trim()?.charAt(0)?.toUpperCase() || "";
    const drugo = prezime?.trim()?.charAt(0)?.toUpperCase() || "";
    return `${prvo}${drugo}` || "S";
  };

  const filtriraneKolege = useMemo(() => {
    return kolege.filter((kolega) => {
      const punoIme = `${kolega.ime || ""} ${kolega.prezime || ""}`
        .toLowerCase()
        .trim();
      const nazivFakulteta = getFakultetNaziv(kolega).toLowerCase();
      const gradKolege = (kolega.grad || "").toLowerCase();

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const poklapanje =
          punoIme.includes(q) ||
          nazivFakulteta.includes(q) ||
          gradKolege.includes(q);
        if (!poklapanje) return false;
      }

      if (selectedFakultet) {
        const poId =
          kolega.fakultet_id !== null &&
          kolega.fakultet_id !== undefined &&
          String(kolega.fakultet_id) === selectedFakultet;
        const fakultetObj = fakulteti.find(
          (f) => String(f.id) === selectedFakultet,
        );
        const poNazivu =
          fakultetObj &&
          getFakultetNaziv(kolega).toLowerCase() ===
            fakultetObj.naziv.toLowerCase();
        if (!poId && !poNazivu) return false;
      }

      if (selectedGodina) {
        if (String(kolega.godina_studija || "") !== selectedGodina) {
          return false;
        }
      }

      if (selectedGrad) {
        if ((kolega.grad || "").toLowerCase() !== selectedGrad.toLowerCase()) {
          return false;
        }
      }

      return true;
    });
  }, [
    kolege,
    searchQuery,
    selectedFakultet,
    selectedGodina,
    selectedGrad,
    fakulteti,
    getFakultetNaziv,
  ]);

  const resetFiltera = () => {
    setSearchQuery("");
    setSelectedFakultet("");
    setSelectedGodina("");
    setSelectedGrad("");
  };

  const imaAktivnihFiltera = Boolean(
    searchQuery.trim() || selectedFakultet || selectedGodina || selectedGrad,
  );

  const handlePosaljiPoruku = async (kolegaId: number) => {
    if (!currentKorisnikId) {
      openAuthModal({
        tab: "login",
        message: "Prijavi se ili napravi nalog da pošalješ poruku kolegi.",
        onClose: () => router.push("/"),
      });
      return;
    }

    setOtvaranjeChatId(kolegaId);
    const { sobaId, error } = await otvoriKolegaChatSobu(kolegaId);
    setOtvaranjeChatId(null);

    if (error || !sobaId) {
      setToast({
        message: error || "Nije moguće otvoriti chat sobu.",
        type: "error",
      });
      return;
    }

    router.push(`/poruke?soba=${sobaId}`);
  };

  const jeZakljucano = isAuthenticated === false;

  return (
    <>
      <style jsx>{`
        .kolege-page-wrap {
          max-width: 1180px;
          margin: 0 auto;
          padding: 28px 20px 96px 20px;
          position: relative;
          z-index: 2;
        }

        .kolege-content-shell {
          position: relative;
        }

        .kolege-content-blurred {
          filter: blur(14px) saturate(0.7);
          opacity: 0.28;
          pointer-events: none;
          user-select: none;
        }

        .kolege-lock-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(8, 8, 18, 0.58);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 900;
          pointer-events: none;
        }

        .kolege-hero {
          text-align: center;
          margin-bottom: 26px;
        }

        .kolege-hero h2 {
          color: #ffffff;
          font-size: 30px;
          font-weight: 700;
          margin: 0 0 8px 0;
          letter-spacing: -0.02em;
        }

        .kolege-hero p {
          color: var(--text-gray, #b0b0c0);
          font-size: 14.5px;
          margin: 0 auto;
          max-width: 540px;
        }

        .kolege-filter-bar {
          background: var(--glass-bg, rgba(22, 22, 42, 0.72));
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.1));
          border-radius: 20px;
          padding: 18px;
          margin-bottom: 28px;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.25);
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .kolege-filter-top {
          display: grid;
          grid-template-columns: 1.6fr 1fr 1fr 1fr;
          gap: 12px;
          align-items: center;
        }

        .kolege-input,
        .kolege-select {
          width: 100%;
          padding: 11px 14px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(14, 14, 28, 0.72);
          color: #ffffff;
          font-size: 13.5px;
          outline: none;
          transition:
            border-color 0.16s ease,
            box-shadow 0.16s ease;
        }

        .kolege-input:focus,
        .kolege-select:focus {
          border-color: var(--primary-orange, #ff5722);
          box-shadow: 0 0 0 3px rgba(255, 87, 34, 0.16);
        }

        .kolege-input::placeholder {
          color: rgba(176, 176, 192, 0.68);
        }

        .kolege-filter-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          padding-top: 4px;
        }

        .kolege-count {
          color: var(--text-gray, #b0b0c0);
          font-size: 13px;
        }

        .kolege-count strong {
          color: #ffffff;
        }

        .kolege-reset-btn {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #ffffff;
          padding: 7px 14px;
          border-radius: 10px;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: all 0.16s ease;
        }

        .kolege-reset-btn:hover {
          background: rgba(255, 87, 34, 0.16);
          border-color: rgba(255, 87, 34, 0.45);
        }

        .kolege-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 20px;
        }

        .kolega-card {
          background: var(--glass-bg, rgba(22, 22, 42, 0.72));
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.1));
          border-radius: 22px;
          padding: 22px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 18px;
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.24);
          transition:
            transform 0.2s ease,
            border-color 0.2s ease,
            box-shadow 0.2s ease;
        }

        .kolega-card:hover {
          transform: translateY(-4px);
          border-color: rgba(255, 87, 34, 0.42);
          box-shadow: 0 20px 44px rgba(0, 0, 0, 0.36);
        }

        .kolega-top {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .kolega-avatar {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          flex-shrink: 0;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 19px;
          color: #ffffff;
          background: linear-gradient(
            135deg,
            var(--primary-orange, #ff5722),
            #ff8a50
          );
          border: 2px solid rgba(255, 255, 255, 0.16);
        }

        .kolega-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .kolega-name-wrap h3 {
          color: #ffffff;
          font-size: 17px;
          font-weight: 700;
          margin: 0 0 4px 0;
          line-height: 1.25;
        }

        .kolega-city {
          color: var(--text-gray, #b0b0c0);
          font-size: 13px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        .kolega-city i {
          color: var(--primary-orange, #ff5722);
        }

        .kolega-meta {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 12px 14px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.06);
        }

        .kolega-meta-row {
          display: flex;
          align-items: center;
          gap: 9px;
          color: rgba(255, 255, 255, 0.88);
          font-size: 13px;
          line-height: 1.35;
        }

        .kolega-meta-row i {
          width: 16px;
          text-align: center;
          color: var(--primary-orange, #ff5722);
          font-size: 13px;
          flex-shrink: 0;
        }

        .kolega-msg-btn {
          width: 100%;
          padding: 11px 16px;
          border-radius: 12px;
          border: none;
          background: var(--primary-orange, #ff5722);
          color: #ffffff;
          font-size: 13.5px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition:
            opacity 0.16s ease,
            transform 0.16s ease;
        }

        .kolega-msg-btn:hover {
          opacity: 0.92;
          transform: translateY(-1px);
        }

        @media (max-width: 980px) {
          .kolege-filter-top {
            grid-template-columns: 1fr 1fr;
          }

          .kolege-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 640px) {
          .kolege-page-wrap {
            padding: 20px 14px 96px 14px;
          }

          .kolege-hero h2 {
            font-size: 24px;
          }

          .kolege-filter-top {
            grid-template-columns: 1fr;
          }

          .kolege-grid {
            grid-template-columns: 1fr;
          }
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
        <div className="kolege-lock-backdrop" aria-hidden="true"></div>
      )}

      <main className="main-content kolege-page-wrap">
        <div
          className={`kolege-content-shell ${jeZakljucano ? "kolege-content-blurred" : ""}`}
          aria-hidden={jeZakljucano}
        >
          <div className="kolege-hero">
            <h2>Kolege</h2>
            <p>
              Pronađi studente sa svog ili drugih fakulteta, filtriraj po gradu i
              godini studija i započni razgovor.
            </p>
          </div>

          <section
            className="kolege-filter-bar"
            aria-label="Filteri za kolege"
          >
            <div className="kolege-filter-top">
              <input
                type="text"
                className="kolege-input"
                placeholder="Pretraži po imenu, prezimenu, fakultetu ili gradu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                disabled={jeZakljucano}
              />

              <select
                className="kolege-select"
                value={selectedFakultet}
                onChange={(e) => setSelectedFakultet(e.target.value)}
                aria-label="Fakultet"
                disabled={jeZakljucano}
              >
                <option value="">Svi fakulteti</option>
                {fakulteti.map((f) => (
                  <option key={f.id} value={String(f.id)}>
                    {f.naziv}
                  </option>
                ))}
              </select>

              <select
                className="kolege-select"
                value={selectedGodina}
                onChange={(e) => setSelectedGodina(e.target.value)}
                aria-label="Godina studija"
                disabled={jeZakljucano}
              >
                <option value="">Sve godine studija</option>
                <option value="1">1. godina</option>
                <option value="2">2. godina</option>
                <option value="3">3. godina</option>
                <option value="4">4. godina</option>
                <option value="master">Master</option>
              </select>

              <select
                className="kolege-select"
                value={selectedGrad}
                onChange={(e) => setSelectedGrad(e.target.value)}
                aria-label="Grad"
                disabled={jeZakljucano}
              >
                <option value="">Svi gradovi</option>
                {gradovi.map((grad) => (
                  <option key={grad} value={grad}>
                    {grad}
                  </option>
                ))}
              </select>
            </div>

            <div className="kolege-filter-footer">
              <span className="kolege-count">
                Pronađeno kolega: <strong>{filtriraneKolege.length}</strong>
              </span>

              {imaAktivnihFiltera && (
                <button
                  type="button"
                  className="kolege-reset-btn"
                  onClick={resetFiltera}
                  disabled={jeZakljucano}
                >
                  <i className="fa-solid fa-rotate-left"></i>
                  <span>Resetuj filtere</span>
                </button>
              )}
            </div>
          </section>

          {loading ? (
            <div
              style={{
                color: "#ffffff",
                textAlign: "center",
                padding: "60px 20px",
                fontSize: "15px",
              }}
            >
              <i
                className="fa-solid fa-spinner fa-spin"
                style={{
                  color: "var(--primary-orange, #ff5722)",
                  marginRight: "8px",
                }}
              ></i>
              Učitavanje kolega...
            </div>
          ) : filtriraneKolege.length === 0 ? (
            <div
              style={{
                maxWidth: "480px",
                margin: "20px auto",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "14px",
              }}
            >
              <EmptyState
                icon="fa-user-group"
                title={
                  imaAktivnihFiltera
                    ? "Nema kolega za odabrane filtere"
                    : "Trenutno nema prikazanih kolega"
                }
                description={
                  imaAktivnihFiltera
                    ? "Pokušaj promijeniti pretragu ili resetovati filtere."
                    : "Kad se novi studenti pridruže, pojaviće se ovdje."
                }
              />
              {imaAktivnihFiltera && (
                <button
                  type="button"
                  className="kolege-reset-btn"
                  onClick={resetFiltera}
                  disabled={jeZakljucano}
                >
                  <i className="fa-solid fa-rotate-left"></i>
                  <span>Resetuj filtere</span>
                </button>
              )}
            </div>
          ) : (
            <section className="kolege-grid" aria-label="Lista kolega">
              {filtriraneKolege.map((kolega) => {
                const punoIme = `${kolega.ime || "Student"} ${
                  kolega.prezime || ""
                }`.trim();
                const fakultetNaziv = getFakultetNaziv(kolega);
                const godinaTekst = formatGodinaStudija(kolega.godina_studija);
                const gradTekst = kolega.grad || "Grad nije naveden";
                const jeOtvaranje = otvaranjeChatId === kolega.id;

                return (
                  <article key={kolega.id} className="kolega-card">
                    <div className="kolega-top">
                      <div className="kolega-avatar">
                        {kolega.slika_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={kolega.slika_url} alt={punoIme} />
                        ) : (
                          <span>
                            {getInicijali(kolega.ime, kolega.prezime)}
                          </span>
                        )}
                      </div>

                      <div className="kolega-name-wrap">
                        <h3>{punoIme}</h3>
                        <span className="kolega-city">
                          <i className="fa-solid fa-location-dot"></i>
                          <span>{gradTekst}</span>
                        </span>
                      </div>
                    </div>

                    <div className="kolega-meta">
                      <div className="kolega-meta-row">
                        <i className="fa-solid fa-graduation-cap"></i>
                        <span>{fakultetNaziv}</span>
                      </div>
                      <div className="kolega-meta-row">
                        <i className="fa-solid fa-book-open"></i>
                        <span>{godinaTekst}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="kolega-msg-btn"
                      disabled={jeOtvaranje || jeZakljucano}
                      onClick={() => handlePosaljiPoruku(kolega.id)}
                    >
                      <i
                        className={
                          jeOtvaranje
                            ? "fa-solid fa-spinner fa-spin"
                            : "fa-regular fa-comment-dots"
                        }
                      ></i>
                      <span>
                        {jeOtvaranje ? "Otvaranje..." : "Pošalji poruku"}
                      </span>
                    </button>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      </main>
    </>
  );
}