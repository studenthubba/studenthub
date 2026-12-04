"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import Header from "../Header";
import Toast from "../Toast";

export default function PorukePage() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const router = useRouter();

  const sobaIdIzUrl = searchParams.get("soba");

  // Stanja
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sobe, setSobe] = useState<any[]>([]);
  const [aktivnaSoba, setAktivnaSoba] = useState<number | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [poruke, setPoruke] = useState<any[]>([]);
  const [novaPoruka, setNovaPoruka] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // NOVO: Stanja za uređivanje i Toast
  const [editingPorukaId, setEditingPorukaId] = useState<number | null>(null);
  const [editTekst, setEditTekst] = useState("");
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // 1. Inicijalizacija
  useEffect(() => {
    const init = async () => {
      let mojeSobe: any[] | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push("/");
        return;
      }

      const { data: korisnik } = await supabase
        .from("korisnici")
        .select("id")
        .eq("auth_user_id", session.user.id)
        .single();

      if (korisnik) {
        setUserId(korisnik.id);

        const { data } = await supabase
          .from("chat_ucesnici")
          .select(
            `
            chat_soba_id,
            chat_sobe (
              id,
              oglas_id,
              oglas (naslov, tip)
            )
          `,
          )
          .eq("korisnik_id", korisnik.id);

        mojeSobe = data;

        if (mojeSobe) {
          const sobeSaDetaljima = await Promise.all(
            mojeSobe.map(async (item) => {
              const soba = item.chat_sobe;
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const sobaObj = soba as any;

              const { data: ostaliUcesnici } = await supabase
                .from("chat_ucesnici")
                .select("korisnik_id, korisnici(ime, prezime, slika_url)")
                .eq("chat_soba_id", sobaObj.id)
                .neq("korisnik_id", korisnik.id)
                .maybeSingle();

              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const sagovornik = ostaliUcesnici?.korisnici as any;

              return {
                id: sobaObj.id,
                oglasNaslov: sobaObj.oglas?.naslov || "Nepoznat oglas",
                sagovornikIme: sagovornik
                  ? `${sagovornik.ime} ${sagovornik.prezime}`
                  : "Nepoznat korisnik",
                sagovornikSlika: sagovornik?.slika_url || null,
              };
            }),
          );
          setSobe(sobeSaDetaljima);
        }
      }

      if (sobaIdIzUrl) {
        setAktivnaSoba(Number(sobaIdIzUrl));
      } else if (mojeSobe && mojeSobe.length > 0) {
        setAktivnaSoba(mojeSobe[0].chat_soba_id);
      }

      setLoading(false);
    };

    init();
  }, [supabase, router, sobaIdIzUrl]);

  // 2. Učitavanje poruka + Realtime
  useEffect(() => {
    if (!aktivnaSoba) return;

    const fetchPoruke = async () => {
      const { data } = await supabase
        .from("poruke")
        .select("*")
        .eq("chat_soba_id", aktivnaSoba)
        .order("poslano_u", { ascending: true });

      if (data) setPoruke(data);
    };

    fetchPoruke();

    const channel = supabase
      .channel(`soba_${aktivnaSoba}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "poruke",
          filter: `chat_soba_id=eq.${aktivnaSoba}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setPoruke((prev) => [...prev, payload.new]);
          } else if (payload.eventType === "UPDATE") {
            setPoruke((prev) =>
              prev.map((p) => (p.id === payload.new.id ? payload.new : p)),
            );
          } else if (payload.eventType === "DELETE") {
            setPoruke((prev) => prev.filter((p) => p.id !== payload.old.id));
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [aktivnaSoba, supabase]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [poruke]);

  // 3. Slanje poruke
  const handlePosalji = async () => {
    if (novaPoruka.trim() === "" || !aktivnaSoba || !userId) return;

    const tekst = novaPoruka;
    setNovaPoruka("");

    const { error } = await supabase.from("poruke").insert({
      chat_soba_id: aktivnaSoba,
      posiljalac_id: userId,
      sadrzaj: tekst,
    });

    if (error) {
      setToast({
        message: "Greška pri slanju: " + error.message,
        type: "error",
      });
      setNovaPoruka(tekst);
    }
  };

  // NOVO: Brisanje cijele sobe
  const handleObrisiChat = async (sobaId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Da li ste sigurni da želite obrisati cijeli razgovor?"))
      return;

    const { error } = await supabase
      .from("chat_sobe")
      .delete()
      .eq("id", sobaId);

    if (error) {
      console.error("Greška pri brisanju sobe:", error);
      setToast({
        message: "Greška pri brisanju: " + error.message,
        type: "error",
      });
    } else {
      setSobe(sobe.filter((s) => s.id !== sobaId));
      if (aktivnaSoba === sobaId) setAktivnaSoba(null);
      setToast({ message: "Razgovor obrisan.", type: "success" });
    }
  };

  // NOVO: Brisanje pojedinačne poruke
  const handleObrisiPoruku = async (porukaId: number) => {
    const { error } = await supabase.from("poruke").delete().eq("id", porukaId);
    if (error) {
      console.error("Greška pri brisanju:", error);
      setToast({ message: "Greška: " + error.message, type: "error" });
    } else {
      // RUČNO UKLANJAMO PORUKU IZ LISTE
      setPoruke((prev) => prev.filter((p) => p.id !== porukaId));
      setToast({ message: "Poruka obrisana.", type: "success" });
    }
  };

  // NOVO: Uređivanje poruke
  const handleUrediPoruku = async (porukaId: number) => {
    if (!editTekst.trim()) return;

    const { error } = await supabase
      .from("poruke")
      .update({ sadrzaj: editTekst })
      .eq("id", porukaId);

    if (error) {
      console.error("Greška pri uređivanju:", error);
      setToast({
        message: "Greška pri uređivanju: " + error.message,
        type: "error",
      });
    } else {
      // RUČNO AŽURIRAMO PORUKU U LISTI
      setPoruke((prev) =>
        prev.map((p) => (p.id === porukaId ? { ...p, sadrzaj: editTekst } : p)),
      );
      setEditingPorukaId(null);
      setEditTekst("");
      setToast({ message: "Poruka uspješno uređena.", type: "success" });
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handlePosalji();
  };

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje poruka...
      </div>
    );

  return (
    <>
      <style jsx>{`
        @media (max-width: 768px) {
          .chat-sidebar {
            display: ${aktivnaSoba ? "none" : "flex"} !important;
            width: 100% !important;
            border-right: none !important;
          }
          .chat-main {
            display: ${aktivnaSoba ? "flex" : "none"} !important;
            width: 100% !important;
          }
          .mobile-back-btn {
            display: flex !important;
          }
          main.main-content {
            padding-left: 10px !important;
            padding-right: 10px !important;
            padding-top: 80px !important;
            padding-bottom: 100px !important;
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

      <main
        className="main-content"
        style={{
          padding: "20px",
          maxWidth: "1200px",
          margin: "0 auto",
          paddingBottom: "120px",
          paddingTop: "100px",
        }}
      >
        <div
          style={{
            display: "flex",
            height: "calc(100dvh - 240px)",
            minHeight: "500px",
            background: "var(--glass-bg)",
            backdropFilter: "var(--glass-blur)",
            borderRadius: "24px",
            border: "1px solid var(--glass-border)",
            overflow: "hidden",
            maxWidth: "1000px",
            margin: "0 auto",
            boxShadow: "var(--glass-shadow)",
          }}
        >
          {/* SIDEBAR */}
          <div
            className="chat-sidebar"
            style={{
              width: "320px",
              borderRight: "1px solid var(--glass-border)",
              display: "flex",
              flexDirection: "column",
              background: "rgba(0,0,0,0.1)",
            }}
          >
            <div
              style={{
                padding: "20px",
                borderBottom: "1px solid var(--glass-border)",
              }}
            >
              <h3 style={{ fontSize: "18px", color: "white" }}>Poruke</h3>
            </div>
            <div style={{ overflowY: "auto", flex: 1 }}>
              {sobe.length === 0 ? (
                <p
                  style={{
                    padding: "20px",
                    color: "var(--text-gray)",
                    fontSize: "14px",
                    textAlign: "center",
                  }}
                >
                  Nemate još uvijek nijednu aktivnu komunikaciju.
                </p>
              ) : (
                sobe.map((soba) => (
                  <div
                    key={soba.id}
                    onClick={() => {
                      setAktivnaSoba(soba.id);
                      router.push(`/poruke?soba=${soba.id}`, { scroll: false });
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "15px",
                      padding: "15px 20px",
                      cursor: "pointer",
                      background:
                        aktivnaSoba === soba.id
                          ? "rgba(255,255,255,0.1)"
                          : "transparent",
                      borderLeft:
                        aktivnaSoba === soba.id
                          ? "3px solid var(--primary-orange)"
                          : "3px solid transparent",
                      borderBottom: "1px solid rgba(255,255,255,0.02)",
                      transition: "all 0.2s",
                      position: "relative",
                    }}
                  >
                    <div
                      style={{
                        width: "45px",
                        height: "45px",
                        borderRadius: "50%",
                        background: soba.sagovornikSlika
                          ? `url(${soba.sagovornikSlika}) center/cover`
                          : "var(--primary-orange)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: "bold",
                        color: "white",
                        flexShrink: 0,
                      }}
                    >
                      {!soba.sagovornikSlika && soba.sagovornikIme.charAt(0)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4
                        style={{
                          fontSize: "14px",
                          color: "white",
                          margin: 0,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {soba.sagovornikIme}
                      </h4>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "var(--text-gray)",
                          margin: 0,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {soba.oglasNaslov}
                      </p>
                    </div>
                    {/* DUGME ZA BRISANJE CHATA */}
                    <button
                      onClick={(e) => handleObrisiChat(soba.id, e)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#FF3B30",
                        cursor: "pointer",
                        fontSize: "16px",
                        padding: "5px",
                      }}
                      title="Obriši razgovor"
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* CHAT MAIN */}
          <div
            className="chat-main"
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
            }}
          >
            {aktivnaSoba ? (
              <>
                <div
                  style={{
                    padding: "15px 20px",
                    borderBottom: "1px solid var(--glass-border)",
                    display: "flex",
                    alignItems: "center",
                    gap: "15px",
                    background: "rgba(0,0,0,0.1)",
                  }}
                >
                  <Link
                    href="/poruke"
                    className="mobile-back-btn"
                    onClick={() => setAktivnaSoba(null)}
                    style={{
                      color: "white",
                      textDecoration: "none",
                      marginRight: "10px",
                      display: "none",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      background: "rgba(255,255,255,0.05)",
                    }}
                  >
                    <i className="fa-solid fa-arrow-left"></i>
                  </Link>
                  <div>
                    <h3 style={{ fontSize: "16px", color: "white", margin: 0 }}>
                      Razgovor
                    </h3>
                    <p
                      style={{ fontSize: "12px", color: "#4CAF50", margin: 0 }}
                    >
                      Aktivan razgovor
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    flex: 1,
                    padding: "20px",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "15px",
                  }}
                >
                  {poruke.map((poruka) => {
                    const jeMoja = poruka.posiljalac_id === userId;
                    const jeUredjivanje = editingPorukaId === poruka.id;

                    return (
                      <div
                        key={poruka.id}
                        style={{
                          maxWidth: "70%",
                          padding: "12px 18px",
                          borderRadius: "18px",
                          fontSize: "14px",
                          lineHeight: "1.4",
                          position: "relative",
                          background: jeMoja
                            ? "var(--primary-orange)"
                            : "rgba(255,255,255,0.08)",
                          color: "white",
                          alignSelf: jeMoja ? "flex-end" : "flex-start",
                          borderBottomLeftRadius: jeMoja ? "18px" : "4px",
                          borderBottomRightRadius: jeMoja ? "4px" : "18px",
                          boxShadow: jeMoja
                            ? "0 4px 15px rgba(255, 87, 34, 0.3)"
                            : "none",
                        }}
                      >
                        {jeUredjivanje ? (
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "10px",
                            }}
                          >
                            <input
                              type="text"
                              value={editTekst}
                              onChange={(e) => setEditTekst(e.target.value)}
                              style={{
                                background: "rgba(0,0,0,0.2)",
                                border: "none",
                                color: "white",
                                padding: "5px",
                                borderRadius: "5px",
                                outline: "none",
                              }}
                            />
                            <div
                              style={{
                                display: "flex",
                                gap: "5px",
                                justifyContent: "flex-end",
                              }}
                            >
                              <button
                                onClick={() => handleUrediPoruku(poruka.id)}
                                style={{
                                  background: "#4CAF50",
                                  border: "none",
                                  color: "white",
                                  padding: "5px 10px",
                                  borderRadius: "5px",
                                  cursor: "pointer",
                                }}
                              >
                                Sačuvaj
                              </button>
                              <button
                                onClick={() => setEditingPorukaId(null)}
                                style={{
                                  background: "rgba(255,255,255,0.2)",
                                  border: "none",
                                  color: "white",
                                  padding: "5px 10px",
                                  borderRadius: "5px",
                                  cursor: "pointer",
                                }}
                              >
                                Otkaži
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {poruka.sadrzaj}
                            <span
                              style={{
                                fontSize: "10px",
                                opacity: 0.6,
                                marginTop: "5px",
                                display: "block",
                                textAlign: "right",
                              }}
                            >
                              {new Date(poruka.poslano_u).toLocaleTimeString(
                                "bs-BA",
                                { hour: "2-digit", minute: "2-digit" },
                              )}
                            </span>

                            {/* DUGMIĆI ZA UREĐIVANJE/BRISANJE */}
                            {jeMoja && (
                              <div
                                style={{
                                  display: "flex",
                                  gap: "5px",
                                  marginTop: "5px",
                                  justifyContent: "flex-end",
                                }}
                              >
                                <button
                                  onClick={() => {
                                    setEditingPorukaId(poruka.id);
                                    setEditTekst(poruka.sadrzaj);
                                  }}
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    color: "rgba(255,255,255,0.6)",
                                    cursor: "pointer",
                                    fontSize: "12px",
                                  }}
                                  title="Uredi"
                                >
                                  <i className="fa-solid fa-pen"></i>
                                </button>
                                <button
                                  onClick={() => handleObrisiPoruku(poruka.id)}
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    color: "rgba(255,255,255,0.6)",
                                    cursor: "pointer",
                                    fontSize: "12px",
                                  }}
                                  title="Obriši"
                                >
                                  <i className="fa-solid fa-trash"></i>
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                <div
                  style={{
                    padding: "15px 20px",
                    borderTop: "1px solid var(--glass-border)",
                    display: "flex",
                    gap: "10px",
                    alignItems: "center",
                    background: "rgba(0,0,0,0.1)",
                  }}
                >
                  <input
                    type="text"
                    value={novaPoruka}
                    onChange={(e) => setNovaPoruka(e.target.value)}
                    onKeyDown={handleKeyPress}
                    placeholder="Napiši poruku..."
                    style={{
                      flex: 1,
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "20px",
                      padding: "12px 20px",
                      color: "white",
                      outline: "none",
                      fontSize: "14px",
                    }}
                  />
                  <button
                    onClick={handlePosalji}
                    style={{
                      width: "45px",
                      height: "45px",
                      borderRadius: "50%",
                      background: "var(--primary-orange)",
                      color: "white",
                      border: "none",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      boxShadow: "0 4px 15px rgba(255, 87, 34, 0.3)",
                    }}
                  >
                    <i className="fa-solid fa-paper-plane"></i>
                  </button>
                </div>
              </>
            ) : (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-gray)",
                }}
              >
                <p>Izaberi razgovor sa lijeve strane.</p>
              </div>
            )}
          </div>
        </div>
      </main>

      <nav className="mobile-bottom-nav">
        <Link href="/" className="nav-item">
          <i className="fa-solid fa-house"></i>
          <span>Početna</span>
        </Link>
        <Link href="/svioglasi" className="nav-item">
          <i className="fa-solid fa-magnifying-glass"></i>
          <span>Istraži</span>
        </Link>
        <Link href="/dodaj" className="nav-item">
          <i className="fa-solid fa-plus-circle"></i>
          <span>Dodaj</span>
        </Link>
        <Link href="/poruke" className="nav-item active">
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
