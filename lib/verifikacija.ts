// lib/verifikacija.ts
import { createClient } from "./supabase";

export type StatusVerifikacije = "na_cekanju" | "odobreno" | "odbijeno";

export type Verifikacija = {
  id: number;
  korisnik_id: number;
  tip: "email" | "potvrda_o_upisu" | "indeks";
  dokaz_url: string | null;
  status: StatusVerifikacije;
  kreirano_u: string;
};

/**
 * Upload dokumenta u bucket "verifikacije" i kreiranje zapisa u bazi.
 */
export async function posaljiVerifikaciju(
  korisnikId: number,
  tip: "indeks" | "potvrda_o_upisu",
  file: File,
  napomena?: string,
): Promise<{ error: string | null }> {
  const supabase = createClient();

  // 1. Upload u Storage
  const ext = file.name.split(".").pop();
  const fileName = `${korisnikId}/${tip}-${Date.now()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from("verifikacije")
    .upload(fileName, file);

  if (uploadError)
    return { error: "Upload nije uspio: " + uploadError.message };

  // 2. Javni URL
  const {
    data: { publicUrl },
  } = supabase.storage.from("verifikacije").getPublicUrl(fileName);

  // 3. Upis u bazu
  const payload: {
    korisnik_id: number;
    tip: "indeks" | "potvrda_o_upisu";
    dokaz_url: string | null;
    status: StatusVerifikacije;
    napomena?: string;
  } = {
    korisnik_id: korisnikId,
    tip: tip,
    dokaz_url: publicUrl,
    status: "na_cekanju",
  };

  const trimmedNapomena = napomena?.trim();
  if (trimmedNapomena) {
    payload.napomena = trimmedNapomena;
  }

  const { error: dbError } = await supabase
    .from("verifikacije_studenata")
    .insert(payload);

  if (dbError) return { error: "Upis nije uspio: " + dbError.message };
  return { error: null };
}

/**
 * Dohvata trenutni status verifikacije za korisnika.
 */
export async function dohvatiStatusVerifikacije(
  korisnikId: number,
): Promise<StatusVerifikacije | "nije_verificiran"> {
  const supabase = createClient();
  const { data } = await supabase
    .from("verifikacije_studenata")
    .select("status")
    .eq("korisnik_id", korisnikId)
    .order("kreirano_u", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data?.status ?? "nije_verificiran";
}
