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
    <>
      <style jsx>{`
        .listing-card {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-width: 0;
          width: 100%;
          background: var(--glass-bg);
          backdrop-filter: var(--glass-blur);
          -webkit-backdrop-filter: var(--glass-blur);
          border-radius: 22px;
          padding: 20px;
          border: 1px solid var(--glass-border);
          box-shadow: var(--glass-shadow);
          text-decoration: none;
          color: inherit;
          transition: var(--transition);
          position: relative;
        }

        .listing-card:hover {
          transform: translateY(-3px);
        }

        .listing-premium-badge {
          position: absolute;
          top: -12px;
          right: 18px;
          background: linear-gradient(135deg, #ffd700, #ffa500);
          color: #1a1a1a;
          padding: 4px 12px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.04em;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          box-shadow: 0 4px 14px rgba(255, 215, 0, 0.42);
          z-index: 10;
          white-space: nowrap;
        }

        .listing-media-box {
          width: 100%;
          height: 175px;
          border-radius: 15px;
          margin-bottom: 16px;
          overflow: hidden;
          position: relative;
          background: rgba(255, 87, 34, 0.05);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .listing-placeholder-icon {
          width: 58px;
          height: 58px;
          background: rgba(255, 87, 34, 0.15);
          border: 1px solid rgba(255, 87, 34, 0.3);
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 23px;
          color: var(--primary-orange);
        }

        .listing-title {
          font-size: 18px;
          font-weight: 700;
          line-height: 1.3;
          margin: 0 0 8px 0;
          color: #ffffff;
          overflow-wrap: anywhere;
        }

        .listing-location {
          font-size: 13px;
          color: var(--text-gray);
          margin: 0 0 14px 0;
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }

        .listing-location span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .listing-tags {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          align-items: center;
        }

        .listing-price-pill {
          background: rgba(255, 87, 34, 0.15);
          padding: 6px 13px;
          border-radius: 10px;
          font-size: 12px;
          color: var(--primary-orange);
          border: 1px solid rgba(255, 87, 34, 0.3);
          font-weight: 700;
          white-space: nowrap;
        }

        @media (max-width: 640px) {
          .listing-card {
            padding: 16px;
            border-radius: 18px;
          }

          .listing-media-box {
            height: 150px;
            border-radius: 13px;
            margin-bottom: 14px;
          }

          .listing-title {
            font-size: 16.5px;
          }

          .listing-premium-badge {
            top: -10px;
            right: 14px;
            padding: 3px 10px;
            font-size: 10px;
          }
        }
      `}</style>

      <Link
        href={`/oglas/${oglas.id}`}
        className={`listing-card ${jePremium ? "premium" : ""}`}
        style={
          jePremium
            ? {
                paddingTop: "24px",
                border: "1.5px solid rgba(255, 215, 0, 0.6)",
                boxShadow: "0 10px 30px rgba(255, 215, 0, 0.16)",
              }
            : undefined
        }
      >
        {jePremium && (
          <div className="listing-premium-badge">
            <i className="fa-solid fa-crown"></i>
            <span>PREMIUM</span>
          </div>
        )}

        <div
          className="listing-media-box"
          style={
            jePremium
              ? {
                  background: "rgba(255, 215, 0, 0.06)",
                  border: "1px solid rgba(255, 215, 0, 0.22)",
                }
              : undefined
          }
        >
          {prvaSlika ? (
            <Image
              src={prvaSlika}
              alt={oglas.naslov}
              fill
              style={{ objectFit: "cover" }}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 360px"
            />
          ) : (
            <div
              className="listing-placeholder-icon"
              style={
                jePremium
                  ? {
                      background: "rgba(255, 215, 0, 0.16)",
                      borderColor: "rgba(255, 215, 0, 0.48)",
                      color: "#ffd700",
                    }
                  : undefined
              }
            >
              <i className={`fa-solid ${getIkona(oglas.tip)}`}></i>
            </div>
          )}
        </div>

        <div>
          <h3
            className="listing-title"
            style={{ color: jePremium ? "#ffd700" : "#ffffff" }}
          >
            {oglas.naslov}
          </h3>
          <p className="listing-location">
            <i className="fa-solid fa-location-dot"></i>
            <span>{oglas.lokacija || "Nepoznato"}</span>
          </p>
          <div className="listing-tags">
            {oglas.cijena && (
              <span
                className="listing-price-pill"
                style={
                  jePremium
                    ? {
                        background: "rgba(255, 215, 0, 0.15)",
                        color: "#ffd700",
                        borderColor: "rgba(255, 215, 0, 0.4)",
                      }
                    : undefined
                }
              >
                {oglas.cijena} KM
              </span>
            )}
          </div>
        </div>
      </Link>
    </>
  );
}