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

export type CimerSpoj = {
  korisnikId: number;
  ime: string;
  grad: string;
  slika: string;
  sobaId: number | null;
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
 * Kreira ili vraća postojeću direktnu chat sobu (bez oglasa)
 * između trenutnog prijavljenog korisnika i sagovornika preko `chat_ucesnici`.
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

  if (mojId === sagovornikId) {
    return {
      sobaId: null,
      error: "Ne možeš započeti chat sa samim sobom.",
    };
  }

  // 1. Pronađi sve direktne sobe (oglas_id IS NULL) u kojima učestvuje mojId
  const { data: mojeSobe, error: mojeSobeError } = await supabase
    .from("chat_ucesnici")
    .select("chat_soba_id, chat_sobe!inner(id, oglas_id)")
    .eq("korisnik_id", mojId)
    .is("chat_sobe.oglas_id", null);

  if (mojeSobeError) {
    return {
      sobaId: null,
      error: mojeSobeError.message || "Greška pri pretrazi postojećih soba.",
    };
  }

  const kandidatSobaIds = (mojeSobe ?? [])
    .map((red) => Number(red.chat_soba_id))
    .filter((id) => Number.isFinite(id) && id > 0);

  if (kandidatSobaIds.length > 0) {
    const { data: zajednickiUcesnici, error: ucesniciError } = await supabase
      .from("chat_ucesnici")
      .select("chat_soba_id")
      .in("chat_soba_id", kandidatSobaIds)
      .eq("korisnik_id", sagovornikId)
      .limit(1);

    if (!ucesniciError && zajednickiUcesnici && zajednickiUcesnici.length > 0) {
      return {
        sobaId: Number(zajednickiUcesnici[0].chat_soba_id),
        error: null,
      };
    }
  }

  // 2. Kreiraj novu chat sobu (bez sagovornik_id kolone)
  const { data: novaSoba, error: insertError } = await supabase
    .from("chat_sobe")
    .insert({
      oglas_id: null,
      korisnik_id: mojId,
    })
    .select("id")
    .single();

  if (insertError || !novaSoba?.id) {
    return {
      sobaId: null,
      error: insertError?.message || "Greška pri kreiranju chat sobe.",
    };
  }

  // 3. Dodaj oba učesnika u chat_ucesnici
  const { error: ucesniciInsertError } = await supabase
    .from("chat_ucesnici")
    .insert([
      { chat_soba_id: novaSoba.id, korisnik_id: mojId },
      { chat_soba_id: novaSoba.id, korisnik_id: sagovornikId },
    ]);

  if (ucesniciInsertError) {
    await supabase.from("chat_sobe").delete().eq("id", novaSoba.id);
    return {
      sobaId: null,
      error:
        ucesniciInsertError.message ||
        "Greška pri dodavanju učesnika u chat sobu.",
    };
  }

  return { sobaId: Number(novaSoba.id), error: null };
}

/**
 * Vraća sve korisnike sa kojima trenutni korisnik ima uzajamni `lajk`
 * u `swipe_odluke`, zajedno sa ID-jem direktne chat sobe ako već postoji.
 */
export async function dohvatiUzajamneCimerSpojeve(
  mojId: number,
): Promise<CimerSpoj[]> {
  const supabase = createClient();

  const { data: mojiLajkovi } = await supabase
    .from("swipe_odluke")
    .select("oglas_id")
    .eq("korisnik_id", mojId)
    .eq("odluka", "lajk");

  const lajkovaniIds = Array.from(
    new Set(
      (mojiLajkovi ?? [])
        .map((row) => Number(row.oglas_id))
        .filter((id) => Number.isFinite(id) && id > 0 && id !== mojId),
    ),
  );

  if (lajkovaniIds.length === 0) return [];

  const { data: uzajamniRedovi } = await supabase
    .from("swipe_odluke")
    .select("korisnik_id")
    .eq("oglas_id", mojId)
    .eq("odluka", "lajk")
    .in("korisnik_id", lajkovaniIds);

  const matchedIds = Array.from(
    new Set(
      (uzajamniRedovi ?? [])
        .map((row) => Number(row.korisnik_id))
        .filter((id) => Number.isFinite(id) && id > 0),
    ),
  );

  if (matchedIds.length === 0) return [];

  const { data: korisniciRedovi } = await supabase
    .from("korisnici")
    .select("id, ime, prezime, grad, slika_url")
    .in("id", matchedIds);

  // Pronađi postojeće direktne sobe (oglas_id IS NULL) sa bilo kojim od match korisnika
  const sobaPoKorisniku = new Map<number, number>();
  const { data: mojeDirektneSobe } = await supabase
    .from("chat_ucesnici")
    .select("chat_soba_id, chat_sobe!inner(id, oglas_id)")
    .eq("korisnik_id", mojId)
    .is("chat_sobe.oglas_id", null);

  const direktneSobaIds = Array.from(
    new Set(
      (mojeDirektneSobe ?? [])
        .map((row) => Number(row.chat_soba_id))
        .filter((id) => Number.isFinite(id) && id > 0),
    ),
  );

  if (direktneSobaIds.length > 0) {
    const { data: drugiUcesnici } = await supabase
      .from("chat_ucesnici")
      .select("chat_soba_id, korisnik_id")
      .in("chat_soba_id", direktneSobaIds)
      .in("korisnik_id", matchedIds);

    for (const u of drugiUcesnici ?? []) {
      const kId = Number(u.korisnik_id);
      const sId = Number(u.chat_soba_id);
      if (kId > 0 && sId > 0 && !sobaPoKorisniku.has(kId)) {
        sobaPoKorisniku.set(kId, sId);
      }
    }
  }

  return (korisniciRedovi ?? []).map((k) => ({
    korisnikId: Number(k.id),
    ime: `${k.ime || "Nepoznato"} ${k.prezime?.charAt(0) || ""}.`,
    grad: k.grad || "Sarajevo",
    slika:
      k.slika_url ||
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=500&q=80",
    sobaId: sobaPoKorisniku.get(Number(k.id)) ?? null,
  }));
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