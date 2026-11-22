"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase";
import Header from "../Header"; // Dodajemo Header

export default function ProfilPage() {
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [profil, setProfil] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sacuvani, setSacuvani] = useState<any[]>([]); // NOVO
  
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    const fetchProfil = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        router.push("/");
        return;
      }

      const { data } = await supabase
        .from('korisnici')
        .select('*')
        .eq('auth_user_id', session.user.id)
        .single();

      if (data) {
        setProfil(data);
        setUser(session.user);

        // NOVO: Uzimamo sačuvane oglase
        const { data: sacuvaniData } = await supabase
          .from("sacuvani_oglasi")
          .select(`
            id,
            oglas:oglas_id (
              id,
              naslov,
              cijena,
              tip,
              lokacija
            )
          `)
          .eq("korisnik_id", data.id);

        if (sacuvaniData) {
          setSacuvani(sacuvaniData);
        }
      }
      setLoading(false);
    };

    fetchProfil();
  }, [supabase, router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const handleUkloniSacuvani = async (id: number) => {
    const { error } = await supabase.from("sacuvani_oglasi").delete().eq("id", id);
    if (!error) {
      setSacuvani(sacuvani.filter(item => item.id !== id));
    }
  };

  if (loading) return <div style={{ color: 'white', textAlign: 'center', marginTop: '100px' }}>Učitavanje profila...</div>;

  const inicijal = profil?.ime ? profil.ime.charAt(0).toUpperCase() : "K";

  return (
    <>
      <div className="background-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      <Header />

      <main className="main-content" style={{ padding: "20px", paddingBottom: "100px", maxWidth: "1200px", margin: "0 auto" }}>
        
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "40px", marginTop: "20px" }}>
          <div style={{ width: "120px", height: "120px", borderRadius: "50%", backgroundColor: "#1E1E32", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "50px", color: "white", fontWeight: "bold", border: "4px solid rgba(255,255,255,0.1)", boxShadow: "0 10px 30px rgba(255, 87, 34, 0.3)", position: "relative", marginBottom: "15px" }}>
            {inicijal}
            <div style={{ position: "absolute", bottom: "-5px", right: "-5px", background: "#FF5722", border: "3px solid #0a0a16", width: "38px", height: "38px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "16px", cursor: "pointer", zIndex: 10 }}>
              <i className="fa-solid fa-camera"></i>
            </div>
          </div>
          
          <div style={{ fontSize: "24px", fontWeight: "700", marginBottom: "5px", display: "flex", alignItems: "center", gap: "8px", color: "white" }}>
            {profil?.ime} {profil?.prezime}
          </div>
          <p style={{ color: "#B0B0C0", fontSize: "14px" }}>Student</p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "800px", margin: "0 auto" }}>
          
          {/* LIČNI PODACI */}
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: "20px", padding: "20px", border: "1px solid rgba(255,255,255,0.1)" }}>
            <h3 style={{ fontSize: "16px", color: "#FF5722", marginBottom: "15px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "10px" }}>
              <i className="fa-solid fa-user-pen"></i> Lični podaci
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "15px" }}>
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>Ime i prezime</label>
              <input type="text" defaultValue={`${profil?.ime || ''} ${profil?.prezime || ''}`} readOnly style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "12px 15px", borderRadius: "10px", color: "white", fontSize: "14px", outline: "none" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "15px" }}>
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>Email adresa</label>
              <input type="email" defaultValue={profil?.email || ''} readOnly style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "12px 15px", borderRadius: "10px", color: "white", fontSize: "14px", outline: "none" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "15px" }}>
              <label style={{ fontSize: "13px", color: "#B0B0C0" }}>Fakultet</label>
              <input type="text" defaultValue={profil?.fakultet_id || 'Nije upisan'} readOnly style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "12px 15px", borderRadius: "10px", color: "white", fontSize: "14px", outline: "none", opacity: 0.7 }} />
            </div>
          </div>

          {/* NOVO: SAČUVANI OGLASI */}
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: "20px", padding: "20px", border: "1px solid rgba(255,255,255,0.1)" }}>
            <h3 style={{ fontSize: "16px", color: "#FF5722", marginBottom: "15px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "10px" }}>
              <i className="fa-regular fa-heart"></i> Sačuvani oglasi
            </h3>
            
            {sacuvani.length === 0 ? (
              <p style={{ color: "#B0B0C0", fontSize: "14px" }}>Još uvijek nemate sačuvanih oglasa. Kliknite na srce na nekom oglasu da ga sačuvate ovdje.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {sacuvani.map((item) => (
                  <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.03)", padding: "15px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.05)" }}>
                    <Link href={`/oglas/${item.oglas?.id}`} style={{ textDecoration: "none", color: "white", flex: 1 }}>
                      <h4 style={{ fontSize: "16px", marginBottom: "5px" }}>{item.oglas?.naslov}</h4>
                      <p style={{ fontSize: "12px", color: "#B0B0C0" }}>{item.oglas?.lokacija} • {item.oglas?.cijena} KM</p>
                    </Link>
                    <button onClick={() => handleUkloniSacuvani(item.id)} style={{ background: "transparent", border: "none", color: "#FF3B30", cursor: "pointer", fontSize: "18px", padding: "5px" }}>
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button onClick={handleLogout} style={{ width: "100%", marginTop: "10px", background: "transparent", color: "#FF3B30", border: "1px solid rgba(255, 59, 48, 0.3)", padding: "12px", borderRadius: "10px", fontWeight: "600", cursor: "pointer" }}>
            <i className="fa-solid fa-right-from-bracket"></i> Odjavi se
          </button>
        </div>
      </main>
    </>
  );
}