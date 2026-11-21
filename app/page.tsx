"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "../lib/supabase";


export default function Home() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user, setUser] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [najnovijiOglasi, setNajnovijiOglasi] = useState<any[]>([]);
  const supabase = createClient();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user || null);
    };

    const fetchOglasi = async () => {
      const { data } = await supabase
        .from("oglas")
        .select("*")
        .eq("status", "aktivan")
        .order("datum_objave", { ascending: false })
        .limit(3);

      if (data) setNajnovijiOglasi(data);
    };

    checkUser();
    fetchOglasi();
  }, [supabase]);

  return (
    <>
      <div className="background-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>


      <main className="main-content">
        <section className="hero-section">
          <div className="hero-text">
            <h2>Pronađi sve na jednom mestu</h2>
            <p>Stanovi, poslovi, skripte i cimeri za studente.</p>
          </div>
          <div className="search-container">
            <i className="fa-solid fa-magnifying-glass"></i>
            <input type="text" placeholder="Šta tražiš danas? (npr. Stan na Koševu...)" />
            <button className="search-btn">Pretraži</button>
          </div>
        </section>

        <section className="categories-section">
          <Link href="/stanovi" className="cat-card"><div className="cat-icon"><i className="fa-solid fa-house"></i></div><span>Stanovi</span></Link>
          <Link href="/poslovi" className="cat-card"><div className="cat-icon"><i className="fa-solid fa-briefcase"></i></div><span>Poslovi</span></Link>
          <Link href="/skripte" className="cat-card"><div className="cat-icon"><i className="fa-solid fa-book"></i></div><span>Skripte</span></Link>
          <Link href="/cimeri" className="cat-card"><div className="cat-icon"><i className="fa-solid fa-user-group"></i></div><span>Cimeri</span></Link>
        </section>

        <section className="listings-section">
          <div className="section-header">
            <h2>Istaknuti oglasi</h2>
            <Link href="/svioglasi" className="see-all">Vidi sve <i className="fa-solid fa-arrow-right"></i></Link>
          </div>

          <div className="listings-grid">
            {najnovijiOglasi.map((oglas) => (
              <Link key={oglas.id} href={`/oglas/${oglas.id}`} className="listing-card">
                <div className="card-header">
                  <div className="card-img">
                    <i className={`fa-solid ${
                      oglas.tip === "stan" ? "fa-building" :
                      oglas.tip === "posao" ? "fa-laptop-code" : "fa-file-code"
                    }`}></i>
                  </div>
                  <div className="card-action">
                    <i className="fa-regular fa-heart"></i>
                  </div>
                </div>
                <div className="card-body">
                  <h3>{oglas.naslov}</h3>
                  <p className="location">
                    <i className="fa-solid fa-location-dot"></i> {oglas.lokacija || "Nepoznato"}
                  </p>
                  <div className="tags">
                    {oglas.cijena && (
                      <span className="tag price-tag">{oglas.cijena} KM</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}

            {najnovijiOglasi.length === 0 && (
              <p style={{ color: "var(--text-gray)" }}>Trenutno nema aktivnih oglasa.</p>
            )}
          </div>
        </section>
      </main>
    </>
  );
}