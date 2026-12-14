"use client";

import { useEffect } from "react";

export default function Toast({
  message,
  type = "info",
  onClose,
}: {
  message: string;
  type?: "success" | "error" | "info";
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const boja =
    type === "success" ? "#4CAF50" : type === "error" ? "#FF3B30" : "#2196F3";

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        bottom: "24px",
        left: "50%",
        transform: "translateX(-50%)",
        background: "rgba(20, 20, 40, 0.95)",
        border: `1px solid ${boja}`,
        borderLeft: `4px solid ${boja}`,
        borderRadius: "8px",
        padding: "12px 20px",
        color: "white",
        boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
        zIndex: 2147483647,
        display: "flex",
        alignItems: "center",
        gap: "10px",
        fontSize: "14px",
        fontWeight: "500",
        minWidth: "250px",
        maxWidth: "calc(100vw - 32px)",
      }}
    >
      <i
        className={`fa-solid ${
          type === "success"
            ? "fa-check-circle"
            : type === "error"
              ? "fa-exclamation-circle"
              : "fa-info-circle"
        }`}
        style={{ color: boja }}
      ></i>
      <span>{message}</span>
    </div>
  );
}