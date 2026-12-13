import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

type ChatRole = "user" | "assistant";

interface ChatMessage {
  role: ChatRole;
  content: string;
}

interface SazetakOglasa {
  id: number;
  naslov: string;
  tip: string | null;
  lokacija: string | null;
  grad: string | null;
  cijena: number | null;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

async function dohvatiAktivneOglase(
  kategorija?: string,
): Promise<SazetakOglasa[]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return [];
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let query = supabase
      .from("oglas")
      .select("id, naslov, tip, lokacija, grad, cijena")
      .eq("status", "aktivan")
      .order("datum_objave", { ascending: false })
      .limit(12);

    if (kategorija && kategorija !== "svi") {
      const normalizovana = kategorija.toLowerCase();
      if (normalizovana === "stanovi" || normalizovana === "stan") {
        query = query.eq("tip", "stan");
      } else if (normalizovana === "poslovi" || normalizovana === "posao") {
        query = query.eq("tip", "posao");
      } else if (normalizovana === "skripte" || normalizovana === "skripta") {
        query = query.eq("tip", "skripta");
      }
    }

    const { data, error } = await query;
    if (error || !data) {
      return [];
    }

    return data as SazetakOglasa[];
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Nedostaje GEMINI_API_KEY u environment varijablama." },
        { status: 500, headers: CORS_HEADERS },
      );
    }

    const body = await req.json().catch(() => null);
    const pitanjeRaw =
      body?.poruka ?? body?.pitanje ?? body?.prompt ?? body?.message ?? "";
    const pitanje = typeof pitanjeRaw === "string" ? pitanjeRaw.trim() : "";
    const kategorija =
      typeof body?.kategorija === "string" ? body.kategorija.trim() : undefined;
    const ukljuciOglase = body?.ukljuciOglase !== false;

    const istorija: ChatMessage[] = Array.isArray(body?.istorija)
      ? body.istorija
          .filter(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (item: any) =>
              item &&
              (item.role === "user" || item.role === "assistant") &&
              typeof item.content === "string" &&
              item.content.trim().length > 0,
          )
          .slice(-8)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((item: any) => ({
            role: item.role as ChatRole,
            content: item.content.trim(),
          }))
      : [];

    if (!pitanje) {
      return NextResponse.json(
        { error: "Polje 'poruka' je obavezno." },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const oglasi = ukljuciOglase ? await dohvatiAktivneOglase(kategorija) : [];

    const kontekstOglasa =
      oglasi.length > 0
        ? oglasi
            .map(
              (o) =>
                `- [ID: ${o.id}] "${o.naslov}" | tip: ${o.tip || "opšte"} | lokacija: ${o.grad || o.lokacija || "nije navedeno"} | cijena: ${o.cijena !== null ? `${o.cijena} KM` : "po dogovoru"}`,
            )
            .join("\n")
        : "Trenutno nema učitanih aktivnih oglasa iz baze.";

    const systemInstruction = [
      "Ti si AI asistent za studentsku platformu StudentHub (bosanski jezik, prijatan, jasan i praktičan ton).",
      "Pomažeš studentima i korisnicima oko: pisanja oglasa (cimera, stan, skripte, poslovi), studentskih savjeta i preporuka aktivnih oglasa.",
      "Kada preporučuješ oglase, oslanjaj se isključivo na priloženi sažetak aktivnih oglasa i jasno navedi naziv i lokaciju/cijenu oglasa.",
      "Ako korisnik traži tekst oglasa, napiši spreman nacrt sa jasnim stavkama (naslov, lokacija/budžet, opis, stil života/uslovi).",
      "",
      "SAŽETAK AKTIVNIH OGLASA:",
      kontekstOglasa,
    ].join("\n");

    const contents = [
      ...istorija.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      })),
      {
        role: "user",
        parts: [{ text: pitanje }],
      },
    ];

    const envModel = process.env.GEMINI_MODEL?.trim();
    const modeliZaPokusaj = Array.from(
      new Set([envModel].filter((m): m is string => Boolean(m))),
    );

    if (modeliZaPokusaj.length === 0) {
      return NextResponse.json(
        {
          error:
            "Nije podešen GEMINI_MODEL. Postavi naziv aktivnog modela u GEMINI_MODEL varijabli okruženja.",
        },
        { status: 500, headers: CORS_HEADERS },
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let geminiData: any = null;
    let korisceniModel = modeliZaPokusaj[0];
    let zadnjaGreska = "";

    for (const kandidatModel of modeliZaPokusaj) {
      const geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(kandidatModel)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
            contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 1024,
            },
          }),
        },
      );

      if (geminiResponse.ok) {
        geminiData = await geminiResponse.json();
        korisceniModel = kandidatModel;
        break;
      }

      zadnjaGreska = await geminiResponse.text();
    }

    if (!geminiData) {
      return NextResponse.json(
        {
          error: "AI servis trenutno nije uspio obraditi zahtjev.",
          detalji: zadnjaGreska,
        },
        { status: 503, headers: CORS_HEADERS },
      );
    }

    const odgovorTekst =
      geminiData?.candidates?.[0]?.content?.parts
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ?.map((p: any) => (typeof p?.text === "string" ? p.text : ""))
        .join("")
        .trim() || "";

    if (!odgovorTekst) {
      return NextResponse.json(
        { error: "AI model nije vratio tekstualni odgovor." },
        { status: 502, headers: CORS_HEADERS },
      );
    }

    return NextResponse.json(
      {
        odgovor: odgovorTekst,
        oglasi,
        model: korisceniModel,
      },
      { status: 200, headers: CORS_HEADERS },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: "Neočekivana greška na serveru.",
        detalji: err instanceof Error ? err.message : "Nepoznata greška",
      },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}