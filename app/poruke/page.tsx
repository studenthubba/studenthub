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

  // Stanja za uređivanje, kontekstne menije (tri tačke) i Toast
  const [editingPorukaId, setEditingPorukaId] = useState<number | null>(null);
  const [editTekst, setEditTekst] = useState("");
  const [openMessageMenuId, setOpenMessageMenuId] = useState<number | null>(null);
  const [openRoomMenuId, setOpenRoomMenuId] = useState<number | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Zatvaranje kontekstnih menija klikom van njih ili na Escape
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest("[data-context-menu]")) {
        setOpenMessageMenuId(null);
        setOpenRoomMenuId(null);
        setHeaderMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMessageMenuId(null);
        setOpenRoomMenuId(null);
        setHeaderMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // 1. Inicijalizacija
  useEffect(() => {
    const init = async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let mojeSobe: any[] | null = null;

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
    if (editingPorukaId === null) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [poruke, editingPorukaId]);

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

  // Brisanje cijele sobe
  const handleObrisiChat = async (sobaId: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setOpenRoomMenuId(null);
    setHeaderMenuOpen(false);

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
      setSobe((prev) => prev.filter((s) => s.id !== sobaId));
      if (aktivnaSoba === sobaId) {
        setAktivnaSoba(null);
        setPoruke([]);
      }
      setToast({ message: "Razgovor obrisan.", type: "success" });
    }
  };

  // Brisanje pojedinačne poruke
  const handleObrisiPoruku = async (porukaId: number) => {
    setOpenMessageMenuId(null);

    const { error } = await supabase.from("poruke").delete().eq("id", porukaId);
    if (error) {
      console.error("Greška pri brisanju:", error);
      setToast({ message: "Greška: " + error.message, type: "error" });
    } else {
      setPoruke((prev) => prev.filter((p) => p.id !== porukaId));
      setToast({ message: "Poruka obrisana.", type: "success" });
    }
  };

  // Uređivanje poruke
  const handleUrediPoruku = async (porukaId: number) => {
    const trimmed = editTekst.trim();
    if (!trimmed) return;

    const { error } = await supabase
      .from("poruke")
      .update({ sadrzaj: trimmed })
      .eq("id", porukaId);

    if (error) {
      console.error("Greška pri uređivanju:", error);
      setToast({
        message: "Greška pri uređivanju: " + error.message,
        type: "error",
      });
    } else {
      setPoruke((prev) =>
        prev.map((p) => (p.id === porukaId ? { ...p, sadrzaj: trimmed } : p)),
      );
      setEditingPorukaId(null);
      setEditTekst("");
      setToast({ message: "Poruka uspješno uređena.", type: "success" });
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handlePosalji();
  };

  const aktivnaSobaObj = sobe.find((s) => s.id === aktivnaSoba) || null;

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje poruka...
      </div>
    );

  return (
    <>
      <style jsx>{`
        .context-dots-btn {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          border: 1px solid transparent;
          background: transparent;
          color: rgba(255, 255, 255, 0.72);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.18s ease;
          flex-shrink: 0;
        }
        .context-dots-btn:hover,
        .context-dots-btn.open {
          background: rgba(255, 255, 255, 0.12);
          border-color: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }
        .context-dropdown {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          min-width: 175px;
          background: rgba(18, 18, 36, 0.98);
          backdrop-filter: blur(18px);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 14px;
          padding: 6px;
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.55);
          z-index: 60;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .context-menu-item {
          width: 100%;
          border: none;
          background: transparent;
          color: #f3f4f6;
          padding: 9px 12px;
          border-radius: 10px;
          font-size: 13px;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 9px;
          cursor: pointer;
          text-align: left;
          transition: background 0.16s ease, color 0.16s ease;
        }
        .context-menu-item:hover {
          background: rgba(255, 255, 255, 0.08);
          color: #ffffff;
        }
        .context-menu-item.danger {
          color: #ff5c52;
        }
        .context-menu-item.danger:hover {
          background: rgba(255, 59, 48, 0.14);
          color: #ff736a;
        }
        .inline-edit-box {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 220px;
        }
        .inline-edit-input {
          width: 100%;
          background: rgba(10, 10, 22, 0.45);
          border: 1px solid rgba(255, 255, 255, 0.35);
          color: #ffffff;
          padding: 8px 11px;
          border-radius: 10px;
          font-size: 13.5px;
          line-height: 1.35;
          outline: none;
          transition: border-color 0.18s ease, box-shadow 0.18s ease;
        }
        .inline-edit-input:focus {
          border-color: #ffffff;
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.16);
        }
        .inline-edit-actions {
          display: flex;
          gap: 6px;
          justify-content: flex-end;
        }
        .inline-save-btn {
          background: #ffffff;
          color: #141428;
          border: none;
          padding: 5px 11px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        .inline-cancel-btn {
          background: rgba(0, 0, 0, 0.25);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.22);
          padding: 5px 10px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
        }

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
          ref={chatContainerRef}
          style={{
            display: "flex",
            height: "calc(100dvh - 240px)",
            minHeight: "500px",
            background: "var(--glass-bg)",
            backdropFilter: "var(--glass-blur)",
            borderRadius: "24px",
            border: "1px solid var(--glass-border)",
            overflow: "visible",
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
              borderTopLeftRadius: "24px",
              borderBottomLeftRadius: "24px",
            }}
          >
            <div
              style={{
                padding: "20px",
                borderBottom: "1px solid var(--glass-border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <h3 style={{ fontSize: "18px", color: "white", margin: 0 }}>
                Poruke
              </h3>
              <span
                style={{
                  fontSize: "12px",
                  color: "var(--text-gray)",
                  background: "rgba(255,255,255,0.05)",
                  padding: "3px 9px",
                  borderRadius: "999px",
                }}
              >
                {sobe.length}
              </span>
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
                sobe.map((soba) => {
                  const isSelected = aktivnaSoba === soba.id;
                  const isMenuOpen = openRoomMenuId === soba.id;

                  return (
                    <div
                      key={soba.id}
                      onClick={() => {
                        setAktivnaSoba(soba.id);
                        setOpenRoomMenuId(null);
                        setHeaderMenuOpen(false);
                        router.push(`/poruke?soba=${soba.id}`, {
                          scroll: false,
                        });
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                        padding: "14px 18px",
                        cursor: "pointer",
                        background: isSelected
                          ? "rgba(255,255,255,0.1)"
                          : "transparent",
                        borderLeft: isSelected
                          ? "3px solid var(--primary-orange)"
                          : "3px solid transparent",
                        borderBottom: "1px solid rgba(255,255,255,0.03)",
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
                        {!soba.sagovornikSlika &&
                          soba.sagovornikIme.charAt(0)}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4
                          style={{
                            fontSize: "14px",
                            color: "white",
                            margin: "0 0 2px 0",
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

                      {/* KONTEKSTNI MENI (TRI TAČKE) ZA SOBU */}
                      <div
                        data-context-menu
                        style={{ position: "relative" }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMessageMenuId(null);
                            setHeaderMenuOpen(false);
                            setOpenRoomMenuId(isMenuOpen ? null : soba.id);
                          }}
                          className={`context-dots-btn ${isMenuOpen ? "open" : ""}`}
                          title="Opcije razgovora"
                          aria-label="Opcije razgovora"
                        >
                          <i className="fa-solid fa-ellipsis-vertical"></i>
                        </button>

                        {isMenuOpen && (
                          <div className="context-dropdown">
                            <button
                              type="button"
                              onClick={(e) => handleObrisiChat(soba.id, e)}
                              className="context-menu-item danger"
                            >
                              <i className="fa-solid fa-trash"></i>
                              <span>Obriši chat</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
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
              borderTopRightRadius: "24px",
              borderBottomRightRadius: "24px",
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
                    justifyContent: "space-between",
                    gap: "15px",
                    background: "rgba(0,0,0,0.12)",
                    borderTopRightRadius: "24px",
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
                    <Link
                      href="/poruke"
                      className="mobile-back-btn"
                      onClick={() => setAktivnaSoba(null)}
                      style={{
                        color: "white",
                        textDecoration: "none",
                        display: "none",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "32px",
                        height: "32px",
                        borderRadius: "50%",
                        background: "rgba(255,255,255,0.05)",
                        flexShrink: 0,
                      }}
                    >
                      <i className="fa-solid fa-arrow-left"></i>
                    </Link>

                    <div style={{ minWidth: 0 }}>
                      <h3
                        style={{
                          fontSize: "16px",
                          color: "white",
                          margin: 0,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {aktivnaSobaObj?.sagovornikIme || "Razgovor"}
                      </h3>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#4CAF50",
                          margin: 0,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {aktivnaSobaObj?.oglasNaslov
                          ? `${aktivnaSobaObj.oglasNaslov} • Aktivan razgovor`
                          : "Aktivan razgovor"}
                      </p>
                    </div>
                  </div>

                  {/* KONTEKSTNI MENI (TRI TAČKE) U ZAGLAVLJU CHATA */}
                  <div data-context-menu style={{ position: "relative" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMessageMenuId(null);
                        setOpenRoomMenuId(null);
                        setHeaderMenuOpen((prev) => !prev);
                      }}
                      className={`context-dots-btn ${headerMenuOpen ? "open" : ""}`}
                      title="Više opcija za razgovor"
                      aria-label="Više opcija za razgovor"
                    >
                      <i className="fa-solid fa-ellipsis-vertical"></i>
                    </button>

                    {headerMenuOpen && (
                      <div className="context-dropdown">
                        <button
                          type="button"
                          onClick={(e) => handleObrisiChat(aktivnaSoba, e)}
                          className="context-menu-item danger"
                        >
                          <i className="fa-solid fa-trash"></i>
                          <span>Obriši cijeli chat</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    flex: 1,
                    padding: "20px",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  {poruke.map((poruka) => {
                    const jeMoja = poruka.posiljalac_id === userId;
                    const jeUredjivanje = editingPorukaId === poruka.id;
                    const isMenuOpen = openMessageMenuId === poruka.id;

                    return (
                      <div
                        key={poruka.id}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "6px",
                          alignSelf: jeMoja ? "flex-end" : "flex-start",
                          flexDirection: jeMoja ? "row" : "row-reverse",
                          maxWidth: "78%",
                        }}
                      >
                        {/* KONTEKSTNI MENI (TRI TAČKE) NA PORUCI */}
                        {jeMoja && !jeUredjivanje && (
                          <div
                            data-context-menu
                            style={{ position: "relative", marginTop: "6px" }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenRoomMenuId(null);
                                setHeaderMenuOpen(false);
                                setOpenMessageMenuId(
                                  isMenuOpen ? null : poruka.id,
                                );
                              }}
                              className={`context-dots-btn ${isMenuOpen ? "open" : ""}`}
                              title="Opcije poruke"
                              aria-label="Opcije poruke"
                            >
                              <i className="fa-solid fa-ellipsis-vertical"></i>
                            </button>

                            {isMenuOpen && (
                              <div
                                className="context-dropdown"
                                style={{
                                  right: jeMoja ? 0 : "auto",
                                  left: jeMoja ? "auto" : 0,
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMessageMenuId(null);
                                    setEditingPorukaId(poruka.id);
                                    setEditTekst(poruka.sadrzaj);
                                  }}
                                  className="context-menu-item"
                                >
                                  <i className="fa-solid fa-pen"></i>
                                  <span>Uredi poruku</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleObrisiPoruku(poruka.id)}
                                  className="context-menu-item danger"
                                >
                                  <i className="fa-solid fa-trash"></i>
                                  <span>Obriši poruku</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        <div
                          style={{
                            padding: "12px 16px",
                            borderRadius: "18px",
                            fontSize: "14px",
                            lineHeight: "1.45",
                            position: "relative",
                            background: jeMoja
                              ? "var(--primary-orange)"
                              : "rgba(255,255,255,0.08)",
                            color: "white",
                            borderBottomLeftRadius: jeMoja ? "18px" : "4px",
                            borderBottomRightRadius: jeMoja ? "4px" : "18px",
                            boxShadow: jeMoja
                              ? "0 4px 15px rgba(255, 87, 34, 0.3)"
                              : "none",
                            wordBreak: "break-word",
                          }}
                        >
                          {jeUredjivanje ? (
                            <div className="inline-edit-box">
                              <input
                                type="text"
                                value={editTekst}
                                autoFocus
                                onChange={(e) => setEditTekst(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleUrediPoruku(poruka.id);
                                  } else if (e.key === "Escape") {
                                    setEditingPorukaId(null);
                                    setEditTekst("");
                                  }
                                }}
                                className="inline-edit-input"
                              />
                              <div className="inline-edit-actions">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPorukaId(null);
                                    setEditTekst("");
                                  }}
                                  className="inline-cancel-btn"
                                >
                                  Otkaži
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUrediPoruku(poruka.id)}
                                  className="inline-save-btn"
                                >
                                  <i className="fa-solid fa-check"></i>
                                  <span>Sačuvaj</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div>{poruka.sadrzaj}</div>
                              <span
                                style={{
                                  fontSize: "10px",
                                  opacity: 0.68,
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
                            </>
                          )}
                        </div>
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
                    borderBottomRightRadius: "24px",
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