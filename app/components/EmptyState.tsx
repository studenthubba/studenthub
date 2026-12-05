"use client";

import React from "react";
import Link from "next/link";

interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
  accentColor?: string;
  compact?: boolean;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export default function EmptyState({
  icon,
  title,
  description,
  accentColor = "#ff5722",
  compact = false,
  actionLabel,
  actionHref,
  onAction,
}: EmptyStateProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: compact ? "26px 18px" : "42px 24px",
        borderRadius: compact ? "16px" : "20px",
        background: compact
          ? "transparent"
          : "linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0.015) 100%)",
        border: compact ? "none" : "1px solid rgba(255, 255, 255, 0.09)",
        boxShadow: compact ? "none" : "0 12px 30px rgba(0, 0, 0, 0.25)",
        gap: compact ? "8px" : "10px",
      }}
    >
      <div
        style={{
          width: compact ? "46px" : "58px",
          height: compact ? "46px" : "58px",
          borderRadius: compact ? "14px" : "18px",
          background: `${accentColor}1f`,
          border: `1px solid ${accentColor}4d`,
          color: accentColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: compact ? "18px" : "23px",
          marginBottom: "2px",
          boxShadow: `0 8px 20px ${accentColor}1c`,
        }}
      >
        <i className={`fa-solid ${icon}`}></i>
      </div>

      <h4
        style={{
          margin: 0,
          color: "#ffffff",
          fontSize: compact ? "14px" : "16.5px",
          fontWeight: 700,
          letterSpacing: "-0.01em",
        }}
      >
        {title}
      </h4>

      <p
        style={{
          margin: 0,
          color: "#b0b0c0",
          fontSize: compact ? "12px" : "13.5px",
          lineHeight: 1.5,
          maxWidth: compact ? "250px" : "360px",
        }}
      >
        {description}
      </p>

      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          style={{
            marginTop: "6px",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--primary-orange, #ff5722)",
            color: "#ffffff",
            textDecoration: "none",
            padding: compact ? "8px 14px" : "10px 18px",
            borderRadius: "11px",
            fontSize: compact ? "12px" : "13.5px",
            fontWeight: 600,
            boxShadow: "0 6px 18px rgba(255, 87, 34, 0.32)",
            transition: "transform 0.18s ease, opacity 0.18s ease",
          }}
        >
          <span>{actionLabel}</span>
          <i className="fa-solid fa-arrow-right" style={{ fontSize: "12px" }}></i>
        </Link>
      )}

      {actionLabel && !actionHref && onAction && (
        <button
          type="button"
          onClick={onAction}
          style={{
            marginTop: "6px",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: "rgba(255, 255, 255, 0.07)",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            color: "#ffffff",
            padding: compact ? "8px 14px" : "9px 16px",
            borderRadius: "11px",
            fontSize: compact ? "12px" : "13px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}