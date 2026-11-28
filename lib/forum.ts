import { createClient } from "./supabase";

export type ForumTema = {
  id: number;
  naslov: string;
  prikaceno: boolean;
  kreirano_u: string;
  kategorija_naziv: string | null;
  autor_ime: string | null;
  autor_prezime: string | null;
  broj_odgovora: number;
};

export async function pretraziForumTeme(
  pretraga: string | null,
  kategorijaId: number | null,
): Promise<ForumTema[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("pretrazi_forum_teme", {
    p_pretraga: pretraga,
    p_kategorija_id: kategorijaId,
  });
  
  if (error) {
    console.error("Greška pri pretrazi foruma:", error);
    return [];
  }
  
  return data ?? [];
}