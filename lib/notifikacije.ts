import { createClient } from "./supabase";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

export type Notifikacija = {
  id: number;
  korisnik_id: number;
  naslov: string;
  sadrzaj: string | null;
  procitano: boolean;
  kreirano_u: string;
  target_url?: string | null; // NOVO: dodato polje
};

export async function dohvatiNotifikacije(
  korisnikId: number,
): Promise<Notifikacija[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("notifikacije")
    .select("*")
    .eq("korisnik_id", korisnikId)
    .order("kreirano_u", { ascending: false })
    .limit(50);
  return data ?? [];
}

export async function brojNeprocitanih(korisnikId: number): Promise<number> {
  const supabase = createClient();
  const { count } = await supabase
    .from("notifikacije")
    .select("*", { count: "exact", head: true })
    .eq("korisnik_id", korisnikId)
    .eq("procitano", false);
  return count ?? 0;
}

export async function oznaciNotifikacijuProcitanom(
  notifikacijaId: number,
): Promise<void> {
  const supabase = createClient();
  await supabase
    .from("notifikacije")
    .update({ procitano: true })
    .eq("id", notifikacijaId);
}

export async function oznaciSveNotifikacijeProcitanim(
  korisnikId: number,
): Promise<void> {
  const supabase = createClient();

  await supabase
    .from("notifikacije")
    .update({ procitano: true })
    .eq("korisnik_id", korisnikId)
    .eq("procitano", false);
}

/**
 * Realtime pretplata na nove notifikacije za korisnika.
 */
export function pretplatiSeNaNoveNotifikacije(
  korisnikId: number,
  onNova: (n: Notifikacija) => void,
  client?: SupabaseClient,
): RealtimeChannel {
  const supabase = client ?? createClient();
  const channelName = `notifikacije_${korisnikId}`;

  const postojeciKanal = supabase
    .getChannels()
    .find((ch) => ch.topic === `realtime:${channelName}`);
  if (postojeciKanal) {
    void supabase.removeChannel(postojeciKanal);
  }

  return supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifikacije",
        filter: `korisnik_id=eq.${korisnikId}`,
      },
      (payload) => onNova(payload.new as Notifikacija),
    )
    .subscribe();
}
