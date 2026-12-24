"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export interface CartPreviewItem {
  id: string;
  naslov: string;
  podnaslov?: string;
  cijena: number;
  kolicina: number;
}

interface CartPreviewModalProps {
  open: boolean;
  onClose: () => void;
  items: CartPreviewItem[];
  onRemoveItem?: (id: string) => void | Promise<void>;
  checkoutHref?: string;
}

export default function CartPreviewModal({
  open,
  onClose,
  items,
  onRemoveItem,
  checkoutHref = "/korpa",
}: CartPreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const ukupno = items.reduce(
    (sum, item) => sum + item.cijena * Math.max(1, item.kolicina),
    0,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pregled korpe"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10050,
        background: "rgba(6, 6, 16, 0.72)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "460px",
          background: "#141428",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          borderRadius: "20px",
          padding: "20px",
          color: "#fff",
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.65)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: "14px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>
            Pregled korpe ({items.length})
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori pregled korpe"
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "10px",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              background: "rgba(255, 255, 255, 0.06)",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div
          style={{
            marginTop: "14px",
            maxHeight: "320px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          {items.length === 0 ? (
            <p style={{ color: "#b0b0c0", margin: "18px 0", textAlign: "center" }}>
              Korpa je trenutno prazna.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px",
                  borderRadius: "12px",
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "14px" }}>
                    {item.naslov}
                  </div>
                  {item.podnaslov && (
                    <div style={{ fontSize: "12px", color: "#b0b0c0" }}>
                      {item.podnaslov}
                    </div>
                  )}
                  <div style={{ fontSize: "12px", color: "#ff8a65", marginTop: "4px" }}>
                    {item.kolicina} × {item.cijena.toFixed(2)} KM
                  </div>
                </div>

                {onRemoveItem && (
                  <button
                    type="button"
                    onClick={() => void onRemoveItem(item.id)}
                    aria-label={`Ukloni ${item.naslov}`}
                    style={{
                      padding: "7px 10px",
                      borderRadius: "9px",
                      border: "1px solid rgba(255, 90, 79, 0.35)",
                      background: "rgba(255, 59, 48, 0.14)",
                      color: "#ff6b6b",
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <i className="fa-solid fa-trash"></i>
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div
          style={{
            marginTop: "16px",
            paddingTop: "14px",
            borderTop: "1px solid rgba(255, 255, 255, 0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div>
            <div style={{ fontSize: "12px", color: "#b0b0c0" }}>Ukupno</div>
            <div style={{ fontSize: "16px", fontWeight: 700 }}>
              {ukupno.toFixed(2)} KM
            </div>
          </div>

          <Link
            href={checkoutHref}
            onClick={onClose}
            className="btn-register"
            style={{
              textDecoration: "none",
              padding: "10px 16px",
              borderRadius: "12px",
              fontWeight: 700,
              fontSize: "13.5px",
            }}
          >
            Idi na plaćanje
          </Link>
        </div>
      </div>
    </div>
  );
}