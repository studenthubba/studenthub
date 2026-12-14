"use client";

import VerifiedBadge from "../../components/VerifiedBadge";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase";
import Header, { openAuthModal } from "../../Header";

interface KorisnikProfil {
  id?: number | string | null;
  ime?: string;
  prezime?: string;
  is_verifikovan?: boolean | null;
  telefon?: string | null;
  fakultet_id?: number | string | null;
  fakultet?: string | { naziv?: string } | null;
  fakulteti?: { naziv?: string } | null;
  faks?: string;
  lokacija?: string;
  grad?: string;
  smjer?: string;
  godina_studija?: number | string;
}

export default function TemaDetaljiPage() {
  const { id } = useParams();
  const router = useRouter();
  const supabase = createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [tema, setTema] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [postovi, setPostovi] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [trenutniKorisnikId, setTrenutniKorisnikId] = useState<
    number | string | null
  >(null);
  const [noviKomentar, setNoviKomentar] = useState("");
  const [saving, setSaving] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [odgovorNaPost, setOdgovorNaPost] = useState<any>(null);
  const [tekstOdgovoraNaPost, setTekstOdgovoraNaPost] = useState("");
  const [savingReply, setSavingReply] = useState(false);

  const [selektovaniKorisnik, setSelektovaniKorisnik] =
    useState<KorisnikProfil | null>(null);
  const [nazivFaksa, setNazivFaksa] = useState<string>("");
  const [prikaziTelefonProfil, setPrikaziTelefonProfil] = useState(false);
  const [loadingProfil, setLoadingProfil] = useState(false);

  useEffect(() => {
    const provjeriSesiju = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setIsAuthenticated(Boolean(user));

      if (user) {
        const { data: profil } = await supabase
          .from("korisnici")
          .select("id")
          .eq("auth_user_id", user.id)
          .single();
        if (profil?.id) setTrenutniKorisnikId(profil.id);
      }
    };

    provjeriSesiju();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(Boolean(session?.user));
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!id) return;

    const fetchTema = async () => {
      const { data: temaData, error: temaError } = await supabase
        .from("forum_teme")
        .select(`
          id, naslov, sadrzaj, kreirano_u, autor_id,
          forum_kategorije (naziv),
          korisnici (id, ime, prezime, is_verifikovan)
        `)
        .eq("id", id)
        .single();

      if (!temaError && temaData) {
        setTema(temaData);
      } else {
        const { data: fallbackTema } = await supabase
          .from("forum_teme")
          .select(`
            id, naslov, kreirano_u, autor_id,
            forum_kategorije (naziv),
            korisnici (id, ime, prezime, is_verifikovan)
          `)
          .eq("id", id)
          .single();

        if (fallbackTema) setTema(fallbackTema);
      }

      const { data: postoviData } = await supabase
        .from("forum_postovi")
        .select(`
          id, sadrzaj, kreirano_u, autor_id,
          korisnici (id, ime, prezime, is_verifikovan)
        `)
        .eq("tema_id", id)
        .order("kreirano_u", { ascending: true });

      if (postoviData) setPostovi(postoviData);
      setLoading(false);
    };

    fetchTema();
  }, [id, supabase]);

  const traziPrijavu = (poruka: string) => {
    openAuthModal({
      tab: "login",
      message: poruka,
    });
  };

  const dohvatiNazivFaksa = async (
    profil: KorisnikProfil,
  ): Promise<string> => {
    if (typeof profil.fakultet === "string" && profil.fakultet.trim()) {
      return profil.fakultet.trim();
    }
    if (
      typeof profil.fakultet === "object" &&
      profil.fakultet?.naziv?.trim()
    ) {
      return profil.fakultet.naziv.trim();
    }
    if (profil.fakulteti?.naziv?.trim()) {
      return profil.fakulteti.naziv.trim();
    }
    if (profil.faks?.trim()) {
      return profil.faks.trim();
    }

    if (profil.fakultet_id) {
      const { data: faksData } = await supabase
        .from("fakulteti")
        .select("naziv")
        .eq("id", profil.fakultet_id)
        .single();
      if (faksData?.naziv) return faksData.naziv;
    }

    return "";
  };

  const otvoriProfilKorisnika = async (
    korisnikObj?: KorisnikProfil | null,
    fallbackId?: number | string | null,
  ) => {
    const targetId = korisnikObj?.id ?? fallbackId ?? null;

    setNazivFaksa("");
    setPrikaziTelefonProfil(false);
    setSelektovaniKorisnik({
      id: targetId,
      ime: korisnikObj?.ime || "Korisnik",
      prezime: korisnikObj?.prezime || "",
      is_verifikovan: korisnikObj?.is_verifikovan ?? null,
    });

    if (!targetId) return;

    setLoadingProfil(true);
    const { data, error } = await supabase
      .from("korisnici")
      .select("*")
      .eq("id", targetId)
      .single();

    if (!error && data) {
      setSelektovaniKorisnik(data);
      const faks = await dohvatiNazivFaksa(data);
      setNazivFaksa(faks);
    }
    setLoadingProfil(false);
  };

  const posaljiPorukuKorisniku = (korisnik?: KorisnikProfil | null) => {
    if (!korisnik?.id) return;

    if (!isAuthenticated) {
      setSelektovaniKorisnik(null);
      traziPrijavu("Prijavi se ili napravi nalog da pošalješ poruku.");
      return;
    }

    const imeParam = encodeURIComponent(
      `${korisnik.ime || ""} ${korisnik.prezime || ""}`.trim(),
    );
    setSelektovaniKorisnik(null);
    router.push(`/poruke?korisnik=${korisnik.id}&ime=${imeParam}`);
  };

  const handlePosalji = async (e: React.FormEvent) => {
    e.preventDefault();
    if (noviKomentar.trim() === "") return;
    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setIsAuthenticated(false);
      setSaving(false);
      traziPrijavu("Prijavi se ili napravi nalog da komentarišeš na forumu.");
      return;
    }

    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id, ime, prezime, is_verifikovan")
      .eq("auth_user_id", user.id)
      .single();

    if (!korisnik) {
      alert("Korisnik nije pronađen.");
      setSaving(false);
      return;
    }

    const { data: insertedPost, error } = await supabase
      .from("forum_postovi")
      .insert({
        tema_id: Number(id),
        autor_id: korisnik.id,
        sadrzaj: noviKomentar,
      })
      .select("id, sadrzaj, kreirano_u, autor_id")
      .single();

    if (error) {
      alert("Greška: " + error.message);
    } else {
      setPostovi([
        ...postovi,
        {
          id: insertedPost?.id ?? Date.now(),
          sadrzaj: noviKomentar,
          kreirano_u: insertedPost?.kreirano_u || new Date().toISOString(),
          autor_id: korisnik.id,
          korisnici: {
            id: korisnik.id,
            ime: korisnik.ime || "Vi",
            prezime: korisnik.prezime || "",
            is_verifikovan: korisnik.is_verifikovan,
          },
        },
      ]);
      setNoviKomentar("");
    }
    setSaving(false);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleToggleOdgovorNaPost = (post: any) => {
    if (isAuthenticated === false) {
      traziPrijavu("Prijavi se ili napravi nalog da odgovoriš na komentar.");
      return;
    }

    if (odgovorNaPost?.id === post.id) {
      setOdgovorNaPost(null);
      setTekstOdgovoraNaPost("");
      return;
    }

    const imeKorisnika = `${post.korisnici?.ime || "Korisnik"} ${
      post.korisnici?.prezime || ""
    }`.trim();
    setOdgovorNaPost(post);
    setTekstOdgovoraNaPost(`@${imeKorisnika} `);
  };

  const handlePosaljiOdgovorNaPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!odgovorNaPost || tekstOdgovoraNaPost.trim() === "") return;
    setSavingReply(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setIsAuthenticated(false);
      setSavingReply(false);
      traziPrijavu("Prijavi se ili napravi nalog da odgovoriš na komentar.");
      return;
    }

    const { data: korisnik } = await supabase
      .from("korisnici")
      .select("id, ime, prezime, is_verifikovan")
      .eq("auth_user_id", user.id)
      .single();

    if (!korisnik) {
      alert("Korisnik nije pronađen.");
      setSavingReply(false);
      return;
    }

    const cistUnos = tekstOdgovoraNaPost.trim();
    const sadrzajZaBazu = `[[reply:${odgovorNaPost.id}]] ${cistUnos}`;

    const { data: insertedReply, error } = await supabase
      .from("forum_postovi")
      .insert({
        tema_id: Number(id),
        autor_id: korisnik.id,
        sadrzaj: sadrzajZaBazu,
      })
      .select("id, sadrzaj, kreirano_u, autor_id")
      .single();

    if (error) {
      alert("Greška: " + error.message);
    } else {
      setPostovi([
        ...postovi,
        {
          id: insertedReply?.id ?? Date.now(),
          sadrzaj: sadrzajZaBazu,
          kreirano_u: insertedReply?.kreirano_u || new Date().toISOString(),
          autor_id: korisnik.id,
          korisnici: {
            id: korisnik.id,
            ime: korisnik.ime || "Vi",
            prezime: korisnik.prezime || "",
            is_verifikovan: korisnik.is_verifikovan,
          },
        },
      ]);
      setOdgovorNaPost(null);
      setTekstOdgovoraNaPost("");
    }

    setSavingReply(false);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parsirajKomentar = (post: any) => {
    const tekst = typeof post?.sadrzaj === "string" ? post.sadrzaj : "";
    const match = tekst.match(/^\[\[reply:([^\]]+)\]\]\s*([\s\S]*)$/);
    if (!match) {
      return {
        parentId: null as string | null,
        cistiTekst: tekst,
      };
    }
    return {
      parentId: String(match[1]).trim(),
      cistiTekst: match[2],
    };
  };

  const glavniPostovi = postovi.filter(
    (post) => parsirajKomentar(post).parentId === null,
  );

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

  if (loading)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Učitavanje teme...
      </div>
    );
  if (!tema)
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>
        Tema nije pronađena.
      </div>
    );

  const opisTeme =
    typeof tema.sadrzaj === "string" && tema.sadrzaj.trim().length > 0
      ? tema.sadrzaj.trim()
      : "Ova tema je započeta na forumu.";

  const autorTemeId = tema.korisnici?.id ?? tema.autor_id;

  const lokacijaKorisnika =
    selektovaniKorisnik?.lokacija || selektovaniKorisnik?.grad || "";
  const telefonKorisnika = selektovaniKorisnik?.telefon?.trim() || "";

  const imaDetaljeProfila = Boolean(
    nazivFaksa ||
      lokacijaKorisnika ||
      selektovaniKorisnik?.smjer ||
      selektovaniKorisnik?.godina_studija,
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderFormaZaOdgovor = (targetPost: any) => {
    const imeAutora = `${targetPost.korisnici?.ime || "Korisnik"} ${
      targetPost.korisnici?.prezime || ""
    }`.trim();

    return (
      <form
        onSubmit={handlePosaljiOdgovorNaPost}
        style={{
          marginTop: "12px",
          paddingTop: "12px",
          borderTop: "1px solid rgba(255,255,255,0.08)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ fontSize: "12px", color: "var(--text-gray)" }}>
          Odgovaraš korisniku{" "}
          <strong style={{ color: "white" }}>{imeAutora}</strong>
        </div>
        <textarea
          value={tekstOdgovoraNaPost}
          onChange={(e) => setTekstOdgovoraNaPost(e.target.value)}
          placeholder={`Odgovori korisniku ${imeAutora}...`}
          required
          rows={2}
          autoFocus
          style={{
            width: "100%",
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.12)",
            padding: "10px 12px",
            borderRadius: "10px",
            color: "white",
            outline: "none",
            fontFamily: "'Inter', sans-serif",
            fontSize: "13px",
          }}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <button
            type="button"
            onClick={() => {
              setOdgovorNaPost(null);
              setTekstOdgovoraNaPost("");
            }}
            style={{
              background: "transparent",
              border: "1px solid var(--glass-border)",
              color: "var(--text-gray)",
              padding: "6px 12px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Otkaži
          </button>
          <button
            type="submit"
            disabled={savingReply}
            style={{
              background: "var(--primary-orange)",
              color: "white",
              border: "none",
              padding: "6px 14px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: savingReply ? "not-allowed" : "pointer",
              opacity: savingReply ? 0.7 : 1,
            }}
          >
            {savingReply ? "Slanje..." : "Pošalji odgovor"}
          </button>
        </div>
      </form>
    );
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderUgnijezdeniOdgovor = (reply: any) => {
    const autorReplyId = reply.korisnici?.id ?? reply.autor_id;
    const { cistiTekst } = parsirajKomentar(reply);
    const jeAktivanOdgovor = odgovorNaPost?.id === reply.id;

    return (
      <div
        key={reply.id}
        style={{
          marginTop: "10px",
          marginLeft: "24px",
          paddingLeft: "14px",
          paddingTop: "10px",
          paddingBottom: "6px",
          borderLeft: "2px solid rgba(255, 87, 34, 0.55)",
          background: "rgba(255, 255, 255, 0.02)",
          borderRadius: "0 10px 10px 0",
          paddingRight: "10px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "6px",
            gap: "10px",
          }}
        >
          <button
            type="button"
            onClick={() => otvoriProfilKorisnika(reply.korisnici, autorReplyId)}
            style={{
              background: "transparent",
              border: "none",
              color: "white",
              fontWeight: "600",
              fontSize: "13.5px",
              padding: 0,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              textDecoration: "none",
            }}
            title="Pogledaj profil korisnika"
          >
            <span>
              {reply.korisnici?.ime} {reply.korisnici?.prezime}
            </span>
            <VerifiedBadge verified={reply.korisnici?.is_verifikovan} />
          </button>
          <span style={{ fontSize: "11.5px", color: "var(--text-gray)" }}>
            {formatirajDatum(reply.kreirano_u)}
          </span>
        </div>

        <p
          style={{
            color: "#ddd",
            fontSize: "13.5px",
            lineHeight: "1.5",
            whiteSpace: "pre-line",
            marginBottom: "6px",
          }}
        >
          {cistiTekst}
        </p>

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={() => handleToggleOdgovorNaPost(reply)}
            style={{
              background: "transparent",
              border: "none",
              color: jeAktivanOdgovor
                ? "var(--primary-orange)"
                : "var(--text-gray)",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              padding: "2px 4px",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <i className="fa-solid fa-reply"></i>
            <span>{jeAktivanOdgovor ? "Otkaži" : "Odgovori"}</span>
          </button>
        </div>

        {jeAktivanOdgovor && renderFormaZaOdgovor(reply)}
      </div>
    );
  };

  return (
    <>
      <div className="background-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      <Header />

      <main
        className="main-content"
        style={{
          padding: "20px",
          maxWidth: "1000px",
          margin: "0 auto",
          paddingBottom: "100px",
          paddingTop: "100px",
        }}
      >
        <Link
          href="/forum"
          className="see-all"
          style={{ marginBottom: "20px", display: "inline-flex" }}
        >
          <i className="fa-solid fa-arrow-left"></i> Nazad na forum
        </Link>

        <div
          style={{
            background: "var(--glass-bg)",
            borderRadius: "16px",
            padding: "30px",
            border: "1px solid var(--glass-border)",
            marginBottom: "20px",
          }}
        >
          <h1 style={{ fontSize: "24px", marginBottom: "10px", color: "white" }}>
            {tema.naslov}
          </h1>
          <div
            style={{
              fontSize: "13px",
              color: "var(--text-gray)",
              display: "flex",
              gap: "15px",
              flexWrap: "wrap",
              marginBottom: "20px",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              paddingBottom: "15px",
              alignItems: "center",
            }}
          >
            <button
              type="button"
              onClick={() => otvoriProfilKorisnika(tema.korisnici, autorTemeId)}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--text-gray)",
                padding: 0,
                fontSize: "13px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                textDecoration: "none",
              }}
              title="Pogledaj profil autora"
            >
              <i className="fa-regular fa-user"></i>
              <span>
                {tema.korisnici?.ime} {tema.korisnici?.prezime}
              </span>
              <VerifiedBadge verified={tema.korisnici?.is_verifikovan} />
            </button>
            <span>
              <i className="fa-regular fa-clock"></i>{" "}
              {formatirajDatum(tema.kreirano_u)}
            </span>
            <span>
              <i className="fa-solid fa-tag"></i>{" "}
              {tema.forum_kategorije?.naziv || "Općenito"}
            </span>
          </div>
          <p
            style={{
              color: "#ddd",
              fontSize: "15px",
              lineHeight: "1.6",
              whiteSpace: "pre-line",
            }}
          >
            {opisTeme}
          </p>
        </div>

        <h3 style={{ color: "white", marginBottom: "20px", fontSize: "20px" }}>
          Odgovori ({postovi.length})
        </h3>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "15px",
            marginBottom: "30px",
          }}
        >
          {postovi.length === 0 ? (
            <p style={{ color: "var(--text-gray)" }}>
              Još nema odgovora. Budi prvi!
            </p>
          ) : (
            glavniPostovi.map((post) => {
              const autorPostaId = post.korisnici?.id ?? post.autor_id;
              const { cistiTekst } = parsirajKomentar(post);
              const jeAktivanOdgovor = odgovorNaPost?.id === post.id;

              const djecaIds = new Set<string>([String(post.id)]);
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const sviOdgovoriUBoxu: any[] = [];
              let pronadjenoNovo = true;
              while (pronadjenoNovo) {
                pronadjenoNovo = false;
                for (const p of postovi) {
                  const pIdStr = String(p.id);
                  if (djecaIds.has(pIdStr)) continue;
                  const { parentId } = parsirajKomentar(p);
                  if (parentId && djecaIds.has(parentId)) {
                    djecaIds.add(pIdStr);
                    sviOdgovoriUBoxu.push(p);
                    pronadjenoNovo = true;
                  }
                }
              }

              return (
                <div
                  key={post.id}
                  style={{
                    background: "var(--glass-bg)",
                    padding: "20px",
                    borderRadius: "16px",
                    border: "1px solid var(--glass-border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "10px",
                      gap: "10px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        otvoriProfilKorisnika(post.korisnici, autorPostaId)
                      }
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "white",
                        fontWeight: "600",
                        fontSize: "15px",
                        padding: 0,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        textDecoration: "none",
                      }}
                      title="Pogledaj profil korisnika"
                    >
                      <span>
                        {post.korisnici?.ime} {post.korisnici?.prezime}
                      </span>
                      <VerifiedBadge verified={post.korisnici?.is_verifikovan} />
                    </button>
                    <span
                      style={{ fontSize: "12px", color: "var(--text-gray)" }}
                    >
                      {formatirajDatum(post.kreirano_u)}
                    </span>
                  </div>

                  <p
                    style={{
                      color: "#ddd",
                      fontSize: "14px",
                      lineHeight: "1.5",
                      whiteSpace: "pre-line",
                      marginBottom: "10px",
                    }}
                  >
                    {cistiTekst}
                  </p>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      onClick={() => handleToggleOdgovorNaPost(post)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: jeAktivanOdgovor
                          ? "var(--primary-orange)"
                          : "var(--text-gray)",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        cursor: "pointer",
                        padding: "2px 4px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <i className="fa-solid fa-reply"></i>
                      <span>{jeAktivanOdgovor ? "Otkaži" : "Odgovori"}</span>
                    </button>
                  </div>

                  {jeAktivanOdgovor && renderFormaZaOdgovor(post)}

                  {sviOdgovoriUBoxu.length > 0 && (
                    <div
                      style={{
                        marginTop: "12px",
                        paddingTop: "8px",
                        borderTop: "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      {sviOdgovoriUBoxu.map((reply) =>
                        renderUgnijezdeniOdgovor(reply),
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div
          style={{
            background: "var(--glass-bg)",
            padding: "20px",
            borderRadius: "16px",
            border: "1px solid var(--glass-border)",
          }}
        >
          <form
            onSubmit={handlePosalji}
            style={{ display: "flex", flexDirection: "column", gap: "15px" }}
          >
            <textarea
              value={noviKomentar}
              onFocus={(e) => {
                if (isAuthenticated === false) {
                  e.currentTarget.blur();
                  traziPrijavu(
                    "Prijavi se ili napravi nalog da komentarišeš na forumu.",
                  );
                }
              }}
              onChange={(e) => {
                if (isAuthenticated === false) {
                  traziPrijavu(
                    "Prijavi se ili napravi nalog da komentarišeš na forumu.",
                  );
                  return;
                }
                setNoviKomentar(e.target.value);
              }}
              placeholder="Napiši svoj odgovor..."
              required
              rows={4}
              style={{
                width: "100%",
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                padding: "15px",
                borderRadius: "10px",
                color: "white",
                outline: "none",
                fontFamily: "'Inter', sans-serif",
              }}
            />
            <button
              type="submit"
              disabled={saving}
              onClick={(e) => {
                if (isAuthenticated === false) {
                  e.preventDefault();
                  traziPrijavu(
                    "Prijavi se ili napravi nalog da komentarišeš na forumu.",
                  );
                }
              }}
              style={{
                alignSelf: "flex-end",
                background: "var(--primary-orange)",
                color: "white",
                border: "none",
                padding: "12px 25px",
                borderRadius: "10px",
                fontWeight: "600",
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Slanje..." : "Pošalji odgovor"}
            </button>
          </form>
        </div>
      </main>

      {selektovaniKorisnik && (
        <div
          onClick={() => setSelektovaniKorisnik(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.72)",
            backdropFilter: "blur(6px)",
            zIndex: 1100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "rgba(18, 18, 36, 0.97)",
              border: "1px solid var(--glass-border)",
              borderRadius: "20px",
              padding: "28px",
              width: "100%",
              maxWidth: "420px",
              position: "relative",
              color: "white",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.65)",
            }}
          >
            <button
              type="button"
              onClick={() => setSelektovaniKorisnik(null)}
              style={{
                position: "absolute",
                top: "14px",
                right: "14px",
                background: "var(--glass-bg)",
                border: "1px solid var(--glass-border)",
                color: "var(--text-gray)",
                width: "34px",
                height: "34px",
                borderRadius: "50%",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              aria-label="Zatvori profil"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                marginBottom: "20px",
              }}
            >
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "14px",
                  background:
                    "linear-gradient(135deg, var(--primary-orange), var(--gradient-end))",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "20px",
                  fontWeight: "700",
                  flexShrink: 0,
                }}
              >
                {(selektovaniKorisnik.ime?.[0] || "K").toUpperCase()}
                {(selektovaniKorisnik.prezime?.[0] || "").toUpperCase()}
              </div>
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: "20px",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  <span>
                    {selektovaniKorisnik.ime} {selektovaniKorisnik.prezime}
                  </span>
                  <VerifiedBadge verified={selektovaniKorisnik.is_verifikovan} />
                </h3>
                <p
                  style={{
                    margin: "4px 0 0 0",
                    fontSize: "13px",
                    color: "var(--text-gray)",
                  }}
                >
                  {loadingProfil
                    ? "Učitavanje profila..."
                    : "Član StudentHub zajednice"}
                </p>
              </div>
            </div>

            {!loadingProfil && imaDetaljeProfila && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  fontSize: "14px",
                  color: "#ddd",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "12px",
                  padding: "14px",
                  marginBottom: "16px",
                }}
              >
                {nazivFaksa && (
                  <div>
                    <strong style={{ color: "var(--text-gray)" }}>Faks:</strong>{" "}
                    {nazivFaksa}
                  </div>
                )}
                {lokacijaKorisnika && (
                  <div>
                    <strong style={{ color: "var(--text-gray)" }}>
                      Lokacija:
                    </strong>{" "}
                    {lokacijaKorisnika}
                  </div>
                )}
                {selektovaniKorisnik.smjer && (
                  <div>
                    <strong style={{ color: "var(--text-gray)" }}>Smjer:</strong>{" "}
                    {selektovaniKorisnik.smjer}
                  </div>
                )}
                {selektovaniKorisnik.godina_studija && (
                  <div>
                    <strong style={{ color: "var(--text-gray)" }}>
                      Godina:
                    </strong>{" "}
                    {selektovaniKorisnik.godina_studija}
                  </div>
                )}
              </div>
            )}

            {!loadingProfil && prikaziTelefonProfil && (
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: "12px",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid var(--glass-border)",
                  color: telefonKorisnika ? "white" : "var(--text-gray)",
                  fontSize: "14px",
                  fontWeight: telefonKorisnika ? 700 : 500,
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  marginBottom: "16px",
                }}
              >
                <i
                  className="fa-solid fa-phone"
                  style={{ color: "var(--primary-orange)" }}
                ></i>
                <span>
                  {telefonKorisnika
                    ? telefonKorisnika
                    : "Korisnik nije unio broj telefona."}
                </span>
              </div>
            )}

            {selektovaniKorisnik.id &&
            selektovaniKorisnik.id !== trenutniKorisnikId ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  onClick={() => posaljiPorukuKorisniku(selektovaniKorisnik)}
                  style={{
                    width: "100%",
                    background: "var(--primary-orange)",
                    color: "white",
                    border: "none",
                    padding: "13px 18px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    fontSize: "15px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                  }}
                >
                  <i className="fa-regular fa-paper-plane"></i> Pošalji poruku
                </button>
                <button
                  type="button"
                  onClick={() => setPrikaziTelefonProfil((prev) => !prev)}
                  style={{
                    width: "100%",
                    background: "var(--glass-bg)",
                    border: "1px solid var(--glass-border)",
                    color: "white",
                    padding: "12px 18px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    fontSize: "14px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                  }}
                >
                  <i className="fa-solid fa-phone"></i> Pozovi
                </button>
              </div>
            ) : (
              <div
                style={{
                  textAlign: "center",
                  fontSize: "13px",
                  color: "var(--text-gray)",
                }}
              >
                Ovo je tvoj profil.
              </div>
            )}
          </div>
        </div>
      )}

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