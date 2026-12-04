"use client";

import Image from "next/image";
import Link from "next/link";

export default function ListingCard({
  oglas,
  jePremium,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  oglas: any;
  jePremium: boolean;
}) {
  const getIkona = (tip: string) => {
    if (tip === "stan") return "fa-building";
    if (tip === "posao") return "fa-laptop-code";
    if (tip === "skripta") return "fa-file-code";
    return "fa-tag";
  };

  const prvaSlika = oglas.oglasi_slike?.[0]?.slika_url;

  return (
    <Link
      href={`/oglas/${oglas.id}`}
      style={{
        display: "block",
        background: "var(--glass-bg)",
        backdropFilter: "var(--glass-blur)",
        borderRadius: "24px",
        padding: "25px",
        border: jePremium
          ? "1px solid rgba(255, 215, 0, 0.5)"
          : "1px solid var(--glass-border)",
        boxShadow: jePremium
          ? "0 10px 30px rgba(255, 215, 0, 0.15)"
          : "var(--glass-shadow)",
        textDecoration: "none",
        color: "inherit",
        transition: "var(--transition)",
        position: "relative",
      }}
    >
      {jePremium && (
        <div
          style={{
            position: "absolute",
            top: "-10px",
            right: "20px",
            background: "linear-gradient(135deg, #FFD700, #FFA500)",
            color: "#1a1a1a",
            padding: "4px 12px",
            borderRadius: "20px",
            fontSize: "11px",
            fontWeight: "800",
            display: "flex",
            alignItems: "center",
            gap: "4px",
            boxShadow: "0 4px 10px rgba(255, 215, 0, 0.4)",
            zIndex: 10,
          }}
        >
          <i className="fa-solid fa-crown"></i> PREMIUM
        </div>
      )}

      <div
        style={{
          width: "100%",
          height: "180px",
          borderRadius: "16px",
          marginBottom: "20px",
          overflow: "hidden",
          position: "relative",
          background: jePremium
            ? "rgba(255, 215, 0, 0.05)"
            : "rgba(255, 87, 34, 0.05)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {prvaSlika ? (
          <Image
            src={prvaSlika}
            alt={oglas.naslov}
            fill
            style={{ objectFit: "cover" }}
            sizes="(max-width: 768px) 100vw, 300px"
          />
        ) : (
          <div
            style={{
              width: "60px",
              height: "60px",
              background: jePremium
                ? "rgba(255, 215, 0, 0.15)"
                : "rgba(255, 87, 34, 0.15)",
              border: jePremium
                ? "1px solid rgba(255, 215, 0, 0.4)"
                : "1px solid rgba(255, 87, 34, 0.3)",
              borderRadius: "16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              color: jePremium ? "#FFD700" : "var(--primary-orange)",
            }}
          >
            <i className={`fa-solid ${getIkona(oglas.tip)}`}></i>
          </div>
        )}
      </div>

      <div>
        <h3
          style={{
            fontSize: "19px",
            marginBottom: "10px",
            color: jePremium ? "#FFD700" : "white",
          }}
        >
          {oglas.naslov}
        </h3>
        <p
          style={{
            fontSize: "13px",
            color: "var(--text-gray)",
            marginBottom: "18px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <i className="fa-solid fa-location-dot"></i>{" "}
          {oglas.lokacija || "Nepoznato"}
        </p>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {oglas.cijena && (
            <span
              style={{
                background: "rgba(255, 87, 34, 0.15)",
                padding: "6px 14px",
                borderRadius: "10px",
                fontSize: "12px",
                color: "var(--primary-orange)",
                border: "1px solid rgba(255, 87, 34, 0.3)",
                fontWeight: "700",
              }}
            >
              {oglas.cijena} KM
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
