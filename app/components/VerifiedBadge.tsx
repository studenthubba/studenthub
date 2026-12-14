"use client";

import React from "react";

interface VerifiedBadgeProps {
  verified?: boolean | null;
  title?: string;
}

export default function VerifiedBadge({
  verified,
  title = "Verifikovan korisnik",
}: VerifiedBadgeProps) {
  if (!verified) return null;

  return (
    <span
      title={title}
      aria-label={title}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "18px",
        height: "18px",
        marginLeft: "6px",
        verticalAlign: "middle",
        flexShrink: 0,
        color: "#ff5722",
      }}
    >
      <i
        className="fa-solid fa-certificate"
        style={{
          fontSize: "17px",
          lineHeight: 1,
          color: "var(--primary-orange, #ff5722)",
        }}
      ></i>
      <i
        className="fa-solid fa-check"
        style={{
          position: "absolute",
          fontSize: "8.5px",
          lineHeight: 1,
          color: "#ffffff",
        }}
      ></i>
    </span>
  );
}