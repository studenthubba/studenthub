"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase";
import Header from "../../Header";
import Toast from "../../Toast";

export default function UrediOglasPage() {
  const { id } = useParams();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const oglasId = Array.isArray(id) ? id[0] : id;

  const [naslov, setNaslov] = useState("");
  const [opis, setOpis] = useState("");
  const [lokacija, setLokacija] = useState("");
  const [grad, setGrad] = useState("");
  const [cijena, setCijena] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  useEffect(() => {
    if (!oglasId) {
      setLoading(false);
      return;
    }

    const ucitajOglas = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/");
        return;
      }

      const { data, error } = await supabase
        .from("oglas")
        .select("*")
        .eq("id", oglasId)
        .single();

      if (error) {
        setToast({
          message: "Greška pri učitavanju oglasa: " + error.message,
          type: "error",
        });
      } else if (data) {
        setNaslov(data.naslov ?? "");
        setOpis(data.opis ?? "");
        setLokacija(data.lokacija ?? "");
        setGrad(data.grad ?? "");
        setCijena(
          data.cijena !== null && data.cijena !== undefined
            ? String(data.cijena)
            : "",
        );
      }

      setLoading(false);
    };

    ucitajOglas();
  }, [oglasId, supabase, router]);

  const handleSacuvaj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oglasId) return;

    if (!naslov.trim()) {
      setToast({
        message: "Naslov je obavezan.",
        type: "error",
      });
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from("oglas")
      .update({
        naslov: naslov.trim(),
        opis: opis.trim(),
        lokacija: lokacija.trim(),
        grad: grad.trim(),
        cijena: cijena.trim() === "" ? null : Number(cijena),
      })
      .eq("id", oglasId);

    setSaving(false);

    if (error) {
      setToast({
        message: "Greška pri čuvanju: " + error.message,
        type: "error",
      });
    } else {
      setToast({
        message: "Oglas je uspješno ažuriran.",
        type: "success",
      });
      setTimeout(() => {
        router.push(`/oglas/${oglasId}`);
      }, 700);
    }
  };

  if (loading) {
    return (
      <div style={{ color: "white", textAlign: "center", marginTop: "120px" }}>
        Učitavanje oglasa...
      </div>
    );
  }

  return (
    <>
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
          maxWidth: "720px",
          margin: "0 auto",
          padding: "100px 20px 120px",
        }}
      >
        <div
          style={{
            background: "var(--glass-bg)",
            backdropFilter: "var(--glass-blur)",
            border: "1px solid var(--glass-border)",
            borderRadius: "24px",
            padding: "28px",
            boxShadow: "var(--glass-shadow)",
            color: "white",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              marginBottom: "22px",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "22px" }}>Uredi oglas</h2>
            <Link
              href={oglasId ? `/oglas/${oglasId}` : "/svioglasi"}
              style={{
                color: "var(--text-gray)",
                textDecoration: "none",
                fontSize: "14px",
              }}
            >
              ← Nazad
            </Link>
          </div>

          {!oglasId ? (
            <p style={{ color: "var(--text-gray)", margin: 0 }}>
              Nedostaje ID oglasa u putanji.
            </p>
          ) : (
            <form
              onSubmit={handleSacuvaj}
              style={{ display: "flex", flexDirection: "column", gap: "16px" }}
            >
              <div>
                <label
                  style={{ display: "block", marginBottom: "6px", fontSize: "14px" }}
                >
                  Naslov
                </label>
                <input
                  type="text"
                  value={naslov}
                  onChange={(e) => setNaslov(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label
                  style={{ display: "block", marginBottom: "6px", fontSize: "14px" }}
                >
                  Lokacija
                </label>
                <input
                  type="text"
                  value={lokacija}
                  onChange={(e) => setLokacija(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label
                  style={{ display: "block", marginBottom: "6px", fontSize: "14px" }}
                >
                  Grad
                </label>
                <input
                  type="text"
                  value={grad}
                  onChange={(e) => setGrad(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label
                  style={{ display: "block", marginBottom: "6px", fontSize: "14px" }}
                >
                  Cijena (KM)
                </label>
                <input
                  type="number"
                  step="any"
                  value={cijena}
                  onChange={(e) => setCijena(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <label
                  style={{ display: "block", marginBottom: "6px", fontSize: "14px" }}
                >
                  Opis
                </label>
                <textarea
                  rows={5}
                  value={opis}
                  onChange={(e) => setOpis(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: "14px",
                    outline: "none",
                    resize: "vertical",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding: "12px 22px",
                    borderRadius: "14px",
                    border: "none",
                    background: "var(--primary-orange)",
                    color: "white",
                    fontWeight: 600,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  {saving ? "Čuvanje..." : "Sačuvaj izmjene"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </>
  );
}