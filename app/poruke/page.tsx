"use client";

import { useState, useEffect, useRef, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import { posaljiChatNotifikaciju } from "../../lib/chat";
import Header from "../Header";
import Toast from "../components/Toast";
import EmptyState from "../components/EmptyState";

function PorukeContent() {
  const supabase = useMemo(() => createClient(), []);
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
  const [openMessageMenuId, setOpenMessageMenuId] = useState<number | null>(
    null,
  );
  const [openRoomMenuId, setOpenRoomMenuId] = useState<number | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Zatvaranje kontekstnih menija klikom van njih ili na Escape
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest("[data-chat-menu]")) {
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
          .eq("korisnik_id", korisnik.id)
          .eq("sakriveno", false);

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
              const jeDirektniChat = !sobaObj.oglas_id;

              return {
                id: sobaObj.id,
                jeDirektniChat,
                oglasNaslov: jeDirektniChat
                  ? "Cimer match"
                  : sobaObj.oglas?.naslov || "Oglas",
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
            setPoruke((prev) =>
              prev.some((p) => p.id === payload.new.id)
                ? prev
                : [...prev, payload.new],
            );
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

  const handleNazadNaListu = () => {
    setAktivnaSoba(null);
    setOpenMessageMenuId(null);
    setHeaderMenuOpen(false);
    setEditingPorukaId(null);
    router.replace("/poruke", { scroll: false });
  };

  // 3. Slanje poruke
  const handlePosalji = async () => {
    if (novaPoruka.trim() === "" || !aktivnaSoba || !userId) return;

    const tekst = novaPoruka.trim();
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
      return;
    }

    await posaljiChatNotifikaciju(aktivnaSoba, userId, tekst);
  };

  // Brisanje cijele sobe
  const handleObrisiChat = async (sobaId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (
      !confirm("Da li ste sigurni da želite ukloniti ovaj razgovor iz prikaza?")
    )
      return;

    if (!userId) return;

    const { error } = await supabase
      .from("chat_ucesnici")
      .update({ sakriveno: true, sakriveno_u: new Date().toISOString() })
      .eq("chat_soba_id", sobaId)
      .eq("korisnik_id", userId);

    if (error) {
      console.error("Greška pri uklanjanju razgovora:", error);
      setToast({ message: "Greška: " + error.message, type: "error" });
    } else {
      setSobe(sobe.filter((s) => s.id !== sobaId));
      if (aktivnaSoba === sobaId) setAktivnaSoba(null);
      setToast({ message: "Razgovor uklonjen iz prikaza.", type: "success" });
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
        .dots-trigger {
          width: 28px;
          height: 28px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.75);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.16s ease;
          flex-shrink: 0;
        }
        .dots-trigger:hover,
        .dots-trigger.active {
          background: rgba(255, 87, 34, 0.18);
          border-color: rgba(255, 87, 34, 0.45);
          color: #ffffff;
        }
        .pill-action-bar {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 4px;
          border-radius: 999px;
          background: rgba(15, 15, 32, 0.96);
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
          animation: pillPop 0.14s ease-out;
        }
        @keyframes pillPop {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .pill-btn {
          border: none;
          background: transparent;
          color: #f3f4f6;
          padding: 5px 10px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 500;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          white-space: nowrap;
          transition:
            background 0.15s ease,
            color 0.15s ease;
        }
        .pill-btn:hover {
          background: rgba(255, 255, 255, 0.1);
          color: #ffffff;
        }
        .pill-btn.delete {
          color: #ff6b63;
        }
        .pill-btn.delete:hover {
          background: rgba(255, 59, 48, 0.18);
          color: #ff8a84;
        }
        .soba-row {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 14px 18px;
          cursor: pointer;
          border-bottom: 1px solid rgba(255, 255, 255, 0.03);
          transition:
            background 0.16s ease,
            border-color 0.16s ease;
          position: relative;
        }
        .soba-row:hover {
          background: rgba(255, 255, 255, 0.05);
        }
        .poruka-wrapper {
          display: flex;
          flex-direction: column;
          gap: 6px;
          max-width: 78%;
        }
        .inline-editor {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 220px;
        }
        .inline-editor-field {
          width: 100%;
          background: rgba(12, 12, 26, 0.65);
          border: 1.5px solid rgba(255, 255, 255, 0.45);
          border-radius: 12px;
          padding: 8px 12px;
          color: #ffffff;
          font-size: 13.5px;
          outline: none;
        }
        .inline-editor-field:focus {
          border-color: #ffd166;
        }
        .inline-editor-footer {
          display: flex;
          justify-content: flex-end;
          gap: 6px;
        }
        .btn-editor-save {
          background: #10b981;
          color: #ffffff;
          border: none;
          border-radius: 999px;
          padding: 5px 12px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        .btn-editor-cancel {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
          border: none;
          border-radius: 999px;
          padding: 5px 11px;
          font-size: 12px;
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
            display: inline-flex !important;
          }
          main.main-content {
            padding-left: 10px !important;
            padding-right: 10px !important;
            padding-top: 16px !important;
            padding-bottom: 92px !important;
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
          className="chat-shell"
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
              background: "rgba(0,0,0,0.12)",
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
                  color: "#ffb088",
                  background: "rgba(255, 87, 34, 0.14)",
                  border: "1px solid rgba(255, 87, 34, 0.28)",
                  padding: "3px 9px",
                  borderRadius: "999px",
                  fontWeight: 600,
                }}
              >
                {sobe.length}
              </span>
            </div>

            <div style={{ overflowY: "auto", flex: 1 }}>
              {sobe.length === 0 ? (
                <EmptyState
                  icon="fa-comments"
                  title="Još nema poruka"
                  description="Otvori neki oglas ili se spoji s cimerom i započni razgovor."
                  compact
                  actionLabel="Istraži oglase"
                  actionHref="/svioglasi"
                />
              ) : (
                sobe.map((soba) => {
                  const isSelected = aktivnaSoba === soba.id;
                  const isRoomMenuOpen = openRoomMenuId === soba.id;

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
                      className="soba-row"
                      style={{
                        background: isSelected
                          ? "rgba(255, 87, 34, 0.12)"
                          : "transparent",
                        borderLeft: isSelected
                          ? "3px solid var(--primary-orange)"
                          : "3px solid transparent",
                      }}
                    >
                      <div
                        style={{
                          width: "44px",
                          height: "44px",
                          borderRadius: "14px",
                          background: soba.sagovornikSlika
                            ? `url(${soba.sagovornikSlika}) center/cover`
                            : "linear-gradient(135deg, #ff5722, #ff8a50)",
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
                            margin: "0 0 3px 0",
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
                            color: soba.jeDirektniChat
                              ? "#ffb088"
                              : "var(--text-gray)",
                            margin: 0,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {soba.oglasNaslov}
                        </p>
                      </div>

                      {/* TRI TAČKE + PILULA ZA BRISANJE CHATA */}
                      <div
                        data-chat-menu
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        {isRoomMenuOpen && (
                          <div className="pill-action-bar">
                            <button
                              type="button"
                              onClick={(e) => handleObrisiChat(soba.id, e)}
                              className="pill-btn delete"
                            >
                              <i className="fa-solid fa-trash"></i>
                              <span>Obriši</span>
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMessageMenuId(null);
                            setHeaderMenuOpen(false);
                            setOpenRoomMenuId(isRoomMenuOpen ? null : soba.id);
                          }}
                          className={`dots-trigger ${isRoomMenuOpen ? "active" : ""}`}
                          title="Opcije razgovora"
                          aria-label="Opcije razgovora"
                        >
                          <i className="fa-solid fa-ellipsis-vertical"></i>
                        </button>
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
            }}
          >
            {aktivnaSoba ? (
              <>
                {/* ZAGLAVLJE CHATA SA STRELICOM NAZAD I PILULA MENIJEM */}
                <div
                  className="chat-header"
                  style={{
                    padding: "14px 20px",
                    borderBottom: "1px solid var(--glass-border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    background: "rgba(0,0,0,0.14)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      minWidth: 0,
                    }}
                  >
                    <button
                      type="button"
                      onClick={handleNazadNaListu}
                      className="mobile-back-btn"
                      aria-label="Nazad na listu poruka"
                      title="Nazad na listu poruka"
                      style={{
                        color: "white",
                        display: "none",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "34px",
                        height: "34px",
                        borderRadius: "999px",
                        border: "1px solid rgba(255,255,255,0.12)",
                        background: "rgba(255,255,255,0.06)",
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      <i className="fa-solid fa-arrow-left"></i>
                    </button>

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
                          color: aktivnaSobaObj?.jeDirektniChat
                            ? "#ffb088"
                            : "var(--text-gray)",
                          margin: "2px 0 0 0",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {aktivnaSobaObj?.oglasNaslov || "Cimer match"}
                      </p>
                    </div>
                  </div>

                  <div
                    data-chat-menu
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    {headerMenuOpen && (
                      <div className="pill-action-bar">
                        <button
                          type="button"
                          onClick={(e) => handleObrisiChat(aktivnaSoba, e)}
                          className="pill-btn delete"
                        >
                          <i className="fa-solid fa-trash"></i>
                          <span>Obriši cijeli chat</span>
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMessageMenuId(null);
                        setOpenRoomMenuId(null);
                        setHeaderMenuOpen((prev) => !prev);
                      }}
                      className={`dots-trigger ${headerMenuOpen ? "active" : ""}`}
                      title="Opcije razgovora"
                      aria-label="Opcije razgovora"
                    >
                      <i className="fa-solid fa-ellipsis-vertical"></i>
                    </button>
                  </div>
                </div>

                {/* LISTA PORUKA */}
                <div
                  className="chat-messages"
                  style={{
                    flex: 1,
                    padding: "20px",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  {poruke.length === 0 ? (
                    <div
                      style={{
                        flex: 1,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <EmptyState
                        icon="fa-paper-plane"
                        title="Započnite razgovor"
                        description={`Pošaljite prvu poruku korisniku ${aktivnaSobaObj?.sagovornikIme || "sagovorniku"}.`}
                        compact
                      />
                    </div>
                  ) : (
                    poruke.map((poruka) => {
                      const jeMoja = poruka.posiljalac_id === userId;
                      const jeUredjivanje = editingPorukaId === poruka.id;
                      const isMsgMenuOpen = openMessageMenuId === poruka.id;

                      return (
                        <div
                          key={poruka.id}
                          className="poruka-wrapper"
                          style={{
                            alignItems: jeMoja ? "flex-end" : "flex-start",
                            alignSelf: jeMoja ? "flex-end" : "flex-start",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              flexDirection: jeMoja ? "row" : "row-reverse",
                            }}
                          >
                            {/* TRI TAČKE ZA PORUKU */}
                            {jeMoja && !jeUredjivanje && (
                              <div data-chat-menu>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenRoomMenuId(null);
                                    setHeaderMenuOpen(false);
                                    setOpenMessageMenuId(
                                      isMsgMenuOpen ? null : poruka.id,
                                    );
                                  }}
                                  className={`dots-trigger ${isMsgMenuOpen ? "active" : ""}`}
                                  title="Opcije poruke"
                                  aria-label="Opcije poruke"
                                >
                                  <i className="fa-solid fa-ellipsis-vertical"></i>
                                </button>
                              </div>
                            )}

                            {/* BALON PORUKE ILI INLINE UREĐIVANJE */}
                            <div
                              style={{
                                padding: "11px 16px",
                                borderRadius: "18px",
                                fontSize: "14px",
                                lineHeight: "1.45",
                                background: jeMoja
                                  ? "var(--primary-orange)"
                                  : "rgba(255,255,255,0.08)",
                                border: jeUredjivanje
                                  ? "1.5px solid #ffd166"
                                  : "1px solid transparent",
                                color: "white",
                                borderBottomLeftRadius: jeMoja ? "18px" : "4px",
                                borderBottomRightRadius: jeMoja
                                  ? "4px"
                                  : "18px",
                                boxShadow: jeMoja
                                  ? "0 4px 15px rgba(255, 87, 34, 0.28)"
                                  : "none",
                                wordBreak: "break-word",
                              }}
                            >
                              {jeUredjivanje ? (
                                <div className="inline-editor">
                                  <input
                                    type="text"
                                    value={editTekst}
                                    autoFocus
                                    onChange={(e) =>
                                      setEditTekst(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleUrediPoruku(poruka.id);
                                      } else if (e.key === "Escape") {
                                        setEditingPorukaId(null);
                                        setEditTekst("");
                                      }
                                    }}
                                    className="inline-editor-field"
                                  />
                                  <div className="inline-editor-footer">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPorukaId(null);
                                        setEditTekst("");
                                      }}
                                      className="btn-editor-cancel"
                                    >
                                      Otkaži
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUrediPoruku(poruka.id)
                                      }
                                      className="btn-editor-save"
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
                                      opacity: 0.72,
                                      marginTop: "4px",
                                      display: "block",
                                      textAlign: "right",
                                    }}
                                  >
                                    {new Date(
                                      poruka.poslano_u,
                                    ).toLocaleTimeString("bs-BA", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* PILULASTI MENI SA UREDI / OBRIŠI ISPOD PORUKE */}
                          {jeMoja && !jeUredjivanje && isMsgMenuOpen && (
                            <div data-chat-menu className="pill-action-bar">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMessageMenuId(null);
                                  setEditingPorukaId(poruka.id);
                                  setEditTekst(poruka.sadrzaj);
                                }}
                                className="pill-btn"
                              >
                                <i className="fa-solid fa-pen"></i>
                                <span>Uredi</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleObrisiPoruku(poruka.id)}
                                className="pill-btn delete"
                              >
                                <i className="fa-solid fa-trash"></i>
                                <span>Obriši</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* UNOS NOVE PORUKE */}
                <div
                  className="chat-input-bar"
                  style={{
                    padding: "14px 18px",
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
                      padding: "12px 18px",
                      color: "white",
                      outline: "none",
                      fontSize: "14px",
                      minWidth: 0,
                    }}
                  />
                  <button
                    type="button"
                    onClick={handlePosalji}
                    aria-label="Pošalji poruku"
                    style={{
                      width: "44px",
                      height: "44px",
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
                  padding: "20px",
                }}
              >
                <EmptyState
                  icon="fa-message"
                  title="Izaberi razgovor"
                  description="Odaberi neki razgovor sa lijeve strane da vidiš poruke."
                  compact
                />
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

export default function PorukePage() {
  return (
    <Suspense
      fallback={
        <div
          style={{ color: "white", textAlign: "center", marginTop: "100px" }}
        >
          Učitavanje poruka...
        </div>
      }
    >
      <PorukeContent />
    </Suspense>
  );
}
