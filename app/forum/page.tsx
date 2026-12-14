"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase";
import Header, { openAuthModal } from "../Header";
import Toast from "../components/Toast";
import EmptyState from "../components/EmptyState";

export default function ForumPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [teme, setTeme] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Stanja za pretragu i filtere
  const [pretraga, setPretraga] = useState("");
  const [aktivniFilter, setAktivniFilter] = useState("Sve");

  // Stanje za Toast
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const supabase = createClient();

  // 1. Učitavamo teme iz baze pomoću SQL funkcije
  const fetchTeme = async () => {
    const { data } = await supabase.rpc("pretrazi_forum_teme", {
      p_pretraga: null,
      p_kategorija_id: null,
    });

    if (data) setTeme(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchTeme();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const otvoriModalZaNovuTemu = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      openAuthModal({
        tab: "login",
        message:
          "Prijavi se ili napravi nalog da pokreneš novu temu ili komentarišeš na forumu.",
      });
      return;
    }

    setIsModalOpen(true);
  };

  // 2. Logika za dodavanje nove teme
  const handleNovaTema = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);

    const form = e.currentTarget;
    const naslov = (form.elements.namedItem("naslov") as HTMLInputElement)
      .value.trim();
    const kategorijaNaziv = (
      form.elements.namedItem("kategorija") as HTMLSelectElement
    ).value;
    const sadrzaj = (
      form.elements.namedItem("sadrzaj") as HTMLTextAreaElement
    ).value.trim();

    if (!naslov || !sadrzaj) {
      setToast({
        message: "Unesi naslov i sadržaj teme.",
        type: "error",
      });
      setSaving(false);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setIsModalOpen(false);
      setSaving(false);
      openAuthModal({
        tab: "login",
        message:
          "Prijavi se ili napravi nalog da pokreneš novu temu ili komentarišeš na forumu.",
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
      setSaving(false);
      return;
    }

    const { data: kategorija } = await supabase
      .from("forum_kategorije")
      .select("id")
      .eq("naziv", kategorijaNaziv)
      .single();

    const { error } = await supabase.from("forum_teme").insert({
      naslov: naslov,
      sadrzaj: sadrzaj,
      kategorija_id: kategorija?.id || null,
      autor_id: korisnik.id,
      prikaceno: false,
    });

    if (error) {
      setToast({
        message: "Greška pri objavi: " + error.message,
        type: "error",
      });
      setSaving(false);
    } else {
      setToast({ message: "Tema uspješno objavljena!", type: "success" });
      setIsModalOpen(false);
      form.reset();
      fetchTeme();
      setSaving(false);
    }
  };

  // Čist datum bez M12 formata
  const formatirajDatum = (datum: string) => {
    const d = new Date(datum);
    if (Number.isNaN(d.getTime())) return "";
    const dan = String(d.getDate()).padStart(2, "0");
    const mjesec = String(d.getMonth() + 1).padStart(2, "0");
    const godina = d.getFullYear();
    const sati = String(d.getHours()).padStart(2, "0");
    const minute = String(d.getMinutes()).padStart(2, "0");
    return `${dan}.${mjesec}.${godina}. ${sati}:${minute}`;
  };

  // Filtriranje tema
  const filtriraneTeme = teme.filter((tema) => {
    const upit = pretraga.toLowerCase();
    const odgovaraPretrazi =
      tema.naslov?.toLowerCase().includes(upit) ||
      tema.sadrzaj?.toLowerCase().includes(upit);
    const kategorijaNaziv = tema.forum_kategorije?.naziv || "Općenito";
    const odgovaraFilteru =
      aktivniFilter === "Sve" || kategorijaNaziv === aktivniFilter;
    return odgovaraPretrazi && odgovaraFilteru;
  });

  // Broj tema po kategoriji (za prikaz u filterima)
  const brojTemaPoKategoriji = (kategorija: string) => {
    if (kategorija === "Sve") return teme.length;
    return teme.filter(
      (t) => (t.forum_kategorije?.naziv || "Općenito") === kategorija,
    ).length;
  };

  const filteri = [
    "Sve",
    "Općenito",
    "ETF Sarajevo",
    "Ekonomski fakultet",
    "Pravni fakultet",
    "Stanovi i cimeri",
    "Sport",
    "Ispiti i skripte",
  ];

  const imaAktivneFiltere = pretraga.trim() !== "" || aktivniFilter !== "Sve";

  const resetFiltereIPretragu = () => {
    setPretraga("");
    setAktivniFilter("Sve");
  };

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje foruma...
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
        style={{
          padding: "20px",
          maxWidth: "1200px",
          margin: "0 auto",
          paddingBottom: "100px",
        }}
      >
        {/* HEADER SEKCIJA */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "30px",
            flexWrap: "wrap",
            gap: "15px",
          }}
        >
          <div>
            <h2
              style={{
                fontSize: "32px",
                marginBottom: "10px",
                background: "linear-gradient(to right, #fff, #B0B0C0)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Studentski Forum
            </h2>
            <p style={{ color: "var(--text-gray)", fontSize: "16px" }}>
              Pitaj, diskutuj i podijeli iskustva sa kolegama.
            </p>
          </div>
          <button
            type="button"
            onClick={otvoriModalZaNovuTemu}
            style={{
              background: "var(--primary-orange)",
              color: "white",
              border: "none",
              padding: "12px 20px",
              borderRadius: "12px",
              fontWeight: "600",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              boxShadow: "0 4px 15px rgba(255, 87, 34, 0.4)",
            }}
          >
            <i className="fa-solid fa-plus"></i> Nova tema
          </button>
        </div>

        {/* PRETRAGA I FILTERI */}
        <div
          style={{
            marginBottom: "30px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          {/* Search Bar */}
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              background: "var(--glass-bg)",
              backdropFilter: "var(--glass-blur)",
              border: "1px solid var(--glass-border)",
              borderRadius: "16px",
              padding: "5px",
              maxWidth: "700px",
              boxShadow: "var(--glass-shadow)",
            }}
          >
            <i
              className="fa-solid fa-magnifying-glass"
              style={{
                position: "absolute",
                left: "20px",
                color: "var(--text-gray)",
              }}
            ></i>
            <input
              type="text"
              placeholder="Pretraži teme po naslovu ili sadržaju..."
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                padding: "15px 15px 15px 50px",
                color: "white",
                fontSize: "15px",
                outline: "none",
              }}
            />
            {pretraga && (
              <button
                type="button"
                onClick={() => setPretraga("")}
                style={{
                  background: "transparent",
                  color: "var(--text-gray)",
                  border: "none",
                  padding: "10px",
                  cursor: "pointer",
                  fontSize: "16px",
                }}
                title="Očisti pretragu"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            )}
            <button
              type="button"
              style={{
                background: "var(--primary-orange)",
                color: "white",
                border: "none",
                padding: "12px 25px",
                borderRadius: "12px",
                fontWeight: "600",
                cursor: "pointer",
                marginLeft: "5px",
                whiteSpace: "nowrap",
              }}
            >
              Pretraži
            </button>
          </div>

          {/* Filteri (Tagovi) sa brojem tema */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              gap: "12px",
              overflowX: "auto",
              paddingBottom: "10px",
              scrollbarWidth: "none",
            }}
          >
            {filteri.map((filter) => (
              <div
                key={filter}
                onClick={() => setAktivniFilter(filter)}
                style={{
                  background:
                    aktivniFilter === filter
                      ? "var(--primary-orange)"
                      : "var(--glass-bg)",
                  border: `1px solid ${aktivniFilter === filter ? "var(--primary-orange)" : "var(--glass-border)"}`,
                  color:
                    aktivniFilter === filter ? "white" : "var(--text-gray)",
                  padding: "8px 18px",
                  borderRadius: "50px",
                  fontSize: "13px",
                  fontWeight: "500",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                  transition: "var(--transition)",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {filter}
                {brojTemaPoKategoriji(filter) > 0 && (
                  <span
                    style={{
                      background:
                        aktivniFilter === filter
                          ? "rgba(255,255,255,0.25)"
                          : "rgba(255,255,255,0.1)",
                      padding: "1px 6px",
                      borderRadius: "10px",
                      fontSize: "11px",
                    }}
                  >
                    {brojTemaPoKategoriji(filter)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* LISTA TEMA */}
        <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
          {filtriraneTeme.length === 0 ? (
            <EmptyState
              icon="fa-comments"
              title={
                imaAktivneFiltere
                  ? "Nema pronađenih tema za ovaj izbor"
                  : "Još nema objavljenih tema"
              }
              description={
                imaAktivneFiltere
                  ? "Trenutno nema tema koje odgovaraju odabranoj kategoriji ili pretrazi. Vrati se na sve teme ili pokreni novu raspravu."
                  : "Budi prva osoba koja će započeti diskusiju i podijeliti pitanje sa ostalim studentima."
              }
              actionLabel={
                imaAktivneFiltere ? "Prikaži sve teme" : "Započni novu temu"
              }
              onAction={
                imaAktivneFiltere ? resetFiltereIPretragu : otvoriModalZaNovuTemu
              }
            />
          ) : (
            filtriraneTeme.map((tema) => (
              <Link
                key={tema.id}
                href={`/tema/${tema.id}`}
                style={{ textDecoration: "none" }}
              >
                <div
                  style={{
                    background: "var(--glass-bg)",
                    backdropFilter: "var(--glass-blur)",
                    border: "1px solid var(--glass-border)",
                    borderRadius: "16px",
                    padding: "20px",
                    display: "flex",
                    gap: "20px",
                    alignItems: "center",
                    transition: "var(--transition)",
                  }}
                >
                  <div
                    style={{
                      width: "50px",
                      height: "50px",
                      borderRadius: "12px",
                      background:
                        "linear-gradient(135deg, var(--primary-orange), var(--gradient-end))",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "24px",
                      color: "white",
                      flexShrink: 0,
                    }}
                  >
                    <i className="fa-solid fa-comment-dots"></i>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "18px",
                        fontWeight: "600",
                        marginBottom: "5px",
                        color: "white",
                      }}
                    >
                      {tema.naslov}
                    </div>
                    {tema.sadrzaj && (
                      <p
                        style={{
                          fontSize: "14px",
                          color: "var(--text-gray)",
                          margin: "0 0 8px 0",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {tema.sadrzaj}
                      </p>
                    )}
                    <div
                      style={{
                        fontSize: "13px",
                        color: "var(--text-gray)",
                        display: "flex",
                        gap: "15px",
                        alignItems: "center",
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        <i className="fa-regular fa-user"></i>{" "}
                        {tema.korisnici?.ime} {tema.korisnici?.prezime}
                      </span>
                      <span
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        <i className="fa-regular fa-clock"></i>{" "}
                        {formatirajDatum(tema.kreirano_u)}
                      </span>
                      <span
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        <i className="fa-solid fa-tag"></i>{" "}
                        {tema.forum_kategorije?.naziv || "Općenito"}
                      </span>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "20px",
                      alignItems: "center",
                      marginLeft: "auto",
                      paddingLeft: "20px",
                      borderLeft: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    <div style={{ textAlign: "center" }}>
                      <h4
                        style={{
                          fontSize: "18px",
                          color: "var(--primary-orange)",
                          marginBottom: "2px",
                        }}
                      >
                        {tema.broj_odgovora || 0}
                      </h4>
                      <p
                        style={{
                          fontSize: "11px",
                          color: "var(--text-gray)",
                          textTransform: "uppercase",
                        }}
                      >
                        Odgovora
                      </p>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </main>

      {/* MODAL ZA NOVU TEMU */}
      {isModalOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "rgba(0, 0, 0, 0.7)",
            backdropFilter: "blur(5px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              background: "rgba(18, 18, 36, 0.95)",
              border: "1px solid var(--glass-border)",
              borderRadius: "24px",
              padding: "30px",
              width: "100%",
              maxWidth: "500px",
              position: "relative",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.6)",
            }}
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              style={{
                position: "absolute",
                top: "15px",
                right: "15px",
                background: "var(--glass-bg)",
                border: "1px solid var(--glass-border)",
                color: "var(--text-gray)",
                width: "35px",
                height: "35px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div style={{ textAlign: "center", marginBottom: "25px" }}>
              <h2
                style={{
                  fontSize: "24px",
                  marginBottom: "5px",
                  background: "linear-gradient(to right, #fff, #B0B0C0)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Započni novu temu
              </h2>
              <p style={{ color: "var(--text-gray)", fontSize: "14px" }}>
                Podijeli pitanje ili diskusiju sa studentima.
              </p>
            </div>

            <form
              onSubmit={handleNovaTema}
              style={{ display: "flex", flexDirection: "column", gap: "15px" }}
            >
              <div>
                <label
                  htmlFor="nova-tema-naslov"
                  style={{
                    display: "block",
                    fontSize: "13px",
                    color: "var(--text-gray)",
                    marginBottom: "5px",
                  }}
                >
                  Naslov teme
                </label>
                <input
                  id="nova-tema-naslov"
                  name="naslov"
                  type="text"
                  placeholder="npr. Gdje kupiti skripte za prvu godinu?"
                  required
                  style={{
                    width: "100%",
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    padding: "12px 15px",
                    borderRadius: "10px",
                    color: "white",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="nova-tema-kategorija"
                  style={{
                    display: "block",
                    fontSize: "13px",
                    color: "var(--text-gray)",
                    marginBottom: "5px",
                  }}
                >
                  Kategorija
                </label>
                <select
                  id="nova-tema-kategorija"
                  name="kategorija"
                  required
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
                  {filteri
                    .filter((f) => f !== "Sve")
                    .map((f) => (
                      <option
                        key={f}
                        value={f}
                        style={{ background: "#1E1E32" }}
                      >
                        {f}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="nova-tema-sadrzaj"
                  style={{
                    display: "block",
                    fontSize: "13px",
                    color: "var(--text-gray)",
                    marginBottom: "5px",
                  }}
                >
                  Sadržaj / opis teme
                </label>
                <textarea
                  id="nova-tema-sadrzaj"
                  name="sadrzaj"
                  placeholder="Napiši detaljnije pitanje, iskustvo ili ono o čemu želiš diskutovati..."
                  rows={4}
                  required
                  style={{
                    width: "100%",
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    padding: "12px 15px",
                    borderRadius: "10px",
                    color: "white",
                    outline: "none",
                    resize: "vertical",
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
                  padding: "14px",
                  borderRadius: "12px",
                  fontWeight: "600",
                  fontSize: "16px",
                  cursor: saving ? "not-allowed" : "pointer",
                  boxShadow: "0 4px 15px rgba(255, 87, 34, 0.4)",
                  marginTop: "10px",
                  opacity: saving ? 0.7 : 1,
                }}
              >
                {saving ? "Objavljivanje..." : "Objavi temu"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}