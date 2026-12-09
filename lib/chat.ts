// lib/chat.ts
import { createClient } from "./supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";

export type ChatSoba = {
  id: number;
  oglas_id: number | null;
  korisnik_id: number | null;
  kreirano_u: string;
};

export type Poruka = {
  id: number;
  chat_soba_id: number;
  posiljalac_id: number;
  sadrzaj: string;
  poslano_u: string;
  procitano: boolean;
};

/**
 * Kreira ili vraća postojeću chat sobu između trenutnog korisnika
 * i sagovornika za dati oglas.
 */
export async function kreirajChatSobu(
  oglasId: number,
  sagovornikId: number,
): Promise<{ sobaId: number | null; error: string | null }> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("kreiraj_chat_sobu", {
    p_oglas_id: oglasId,
    p_sagovornik_id: sagovornikId,
  });

  if (error) return { sobaId: null, error: error.message };
  return { sobaId: data as number, error: null };
}

/**
 * Kreira ili vraća postojeću chat sobu za match cimera
 * između trenutnog prijavljenog korisnika i sagovornika.
 */
export async function kreirajCimerChatSobu(
  sagovornikId: number,
): Promise<{ sobaId: number | null; error: string | null }> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      sobaId: null,
      error: authError?.message || "Korisnik nije prijavljen.",
    };
  }

  const { data: trenutniKorisnik, error: korisnikError } = await supabase
    .from("korisnici")
    .select("id")
    .eq("auth_user_id", user.id)
    .single();

  if (korisnikError || !trenutniKorisnik) {
    return {
      sobaId: null,
      error: korisnikError?.message || "Profil korisnika nije pronađen.",
    };
  }

  const mojId = trenutniKorisnik.id;

  const { data: postojeceSobe, error: pretragaError } = await supabase
    .from("chat_sobe")
    .select("id, korisnik_id, sagovornik_id, oglas_id")
    .is("oglas_id", null)
    .or(
      `and(korisnik_id.eq.${mojId},sagovornik_id.eq.${sagovornikId}),and(korisnik_id.eq.${sagovornikId},sagovornik_id.eq.${mojId})`,
    )
    .limit(1);

  if (!pretragaError && postojeceSobe && postojeceSobe.length > 0) {
    return { sobaId: postojeceSobe[0].id as number, error: null };
  }

  const { data: novaSoba, error: insertError } = await supabase
    .from("chat_sobe")
    .insert({
      oglas_id: null,
      korisnik_id: mojId,
      sagovornik_id: sagovornikId,
    })
    .select("id")
    .single();

  if (!insertError && novaSoba?.id) {
    return { sobaId: novaSoba.id as number, error: null };
  }

  const rpcFallback = await kreirajChatSobu(0, sagovornikId);
  if (rpcFallback.sobaId) {
    return rpcFallback;
  }

  return {
    sobaId: null,
    error:
      insertError?.message ||
      rpcFallback.error ||
      "Greška pri kreiranju chat sobe.",
  };
}

/**
 * Pronalazi ili kreira chat sobu između prijavljenog korisnika i odabranog kolege.
 */
export async function otvoriKolegaChatSobu(
  sagovornikId: number,
): Promise<{ sobaId: number | null; error: string | null }> {
  return kreirajCimerChatSobu(sagovornikId);
}

/**
 * Šalje poruku u sobu. Vraća grešku ako nije uspjelo.
 */
export async function posaljiPoruku(
  sobaId: number,
  posiljalacId: number,
  sadrzaj: string,
): Promise<{ error: string | null }> {
  const supabase = createClient();
  const { error } = await supabase.from("poruke").insert({
    chat_soba_id: sobaId,
    posiljalac_id: posiljalacId,
    sadrzaj: sadrzaj.trim(),
  });
  return { error: error?.message ?? null };
}

/**
 * Označava sve primljene poruke u sobi kao pročitane.
 */
export async function oznaciKaoProcitano(
  sobaId: number,
  mojId: number,
): Promise<void> {
  const supabase = createClient();
  await supabase
    .from("poruke")
    .update({ procitano: true })
    .eq("chat_soba_id", sobaId)
    .neq("posiljalac_id", mojId)
    .eq("procitano", false);
}

/**
 * Pretplata na nove poruke u sobi (Realtime).
 * Vraća channel koji treba unsubscribe-ovati u cleanup-u.
 */
export function pretplatiSeNaPoruke(
  sobaId: number,
  onNovaPoruka: (poruka: Poruka) => void,
): RealtimeChannel {
  const supabase = createClient();
  return supabase
    .channel(`chat_soba_${sobaId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "poruke",
        filter: `chat_soba_id=eq.${sobaId}`,
      },
      (payload) => {
        onNovaPoruka(payload.new as Poruka);
      },
    )
    .subscribe();
}
