"use client";

import React from "react";

interface LoadingScreenProps {
  label?: string;
  compact?: boolean;
}

export default function LoadingScreen({
  label = "Učitavanje...",
  compact = false,
}: LoadingScreenProps) {
  return (
    <div
      className={`sh-loader-wrap ${compact ? "sh-loader-compact" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <style jsx>{`
        @keyframes shRingSpin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        @keyframes shRingSpinReverse {
          0% {
            transform: rotate(360deg);
          }
          100% {
            transform: rotate(0deg);
          }
        }

        @keyframes shLogoPulse {
          0%,
          100% {
            transform: scale(0.96);
            box-shadow:
              0 0 24px rgba(255, 87, 34, 0.35),
              0 10px 28px rgba(0, 0, 0, 0.45);
          }
          50% {
            transform: scale(1.04);
            box-shadow:
              0 0 38px rgba(255, 107, 53, 0.65),
              0 14px 34px rgba(0, 0, 0, 0.55);
          }
        }

        @keyframes shDotBounce {
          0%,
          80%,
          100% {
            transform: translateY(0);
            opacity: 0.35;
          }
          40% {
            transform: translateY(-5px);
            opacity: 1;
          }
        }

        .sh-loader-wrap {
          position: fixed;
          inset: 0;
          z-index: 9980;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: radial-gradient(
            circle at 50% 45%,
            rgba(255, 87, 34, 0.12),
            rgba(10, 10, 22, 0.88) 65%
          );
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
        }

        .sh-loader-compact {
          position: relative;
          inset: auto;
          min-height: 280px;
          border-radius: 24px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.09);
        }

        .sh-loader-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 18px;
          padding: 32px 36px;
          border-radius: 28px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
        }

        .sh-orbit-stage {
          position: relative;
          width: 96px;
          height: 96px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .sh-ring-outer {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: conic-gradient(
            from 0deg,
            transparent 0deg 210deg,
            rgba(255, 87, 34, 0.25) 265deg,
            #ff5722 330deg,
            #ff9366 360deg
          );
          -webkit-mask: radial-gradient(
            farthest-side,
            transparent calc(100% - 3.5px),
            #000 calc(100% - 2.5px)
          );
          mask: radial-gradient(
            farthest-side,
            transparent calc(100% - 3.5px),
            #000 calc(100% - 2.5px)
          );
          animation: shRingSpin 1.15s linear infinite;
        }

        .sh-ring-inner {
          position: absolute;
          inset: 11px;
          border-radius: 50%;
          border: 1.5px dashed rgba(255, 255, 255, 0.22);
          animation: shRingSpinReverse 3.2s linear infinite;
        }

        .sh-core-logo {
          position: relative;
          z-index: 2;
          width: 56px;
          height: 56px;
          border-radius: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          color: #ffffff;
          background: linear-gradient(135deg, #ff6b35, #ff3d00);
          animation: shLogoPulse 1.8s ease-in-out infinite;
        }

        .sh-loader-label {
          font-size: 14px;
          font-weight: 600;
          letter-spacing: 0.2px;
          color: #ffffff;
        }

        .sh-dots {
          display: inline-flex;
          gap: 5px;
          margin-left: 6px;
          vertical-align: middle;
        }

        .sh-dots span {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #ff6b35;
          animation: shDotBounce 1.2s infinite ease-in-out;
        }

        .sh-dots span:nth-child(2) {
          animation-delay: 0.16s;
        }

        .sh-dots span:nth-child(3) {
          animation-delay: 0.32s;
        }

        @media (prefers-reduced-motion: reduce) {
          .sh-ring-outer,
          .sh-ring-inner,
          .sh-core-logo,
          .sh-dots span {
            animation: none !important;
          }
        }
      `}</style>

      <div className="sh-loader-card">
        <div className="sh-orbit-stage">
          <div className="sh-ring-outer" />
          <div className="sh-ring-inner" />
          <div className="sh-core-logo">
            <i className="fa-solid fa-graduation-cap" aria-hidden="true" />
          </div>
        </div>

        <div className="sh-loader-label">
          {label}
          <span className="sh-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </div>
      </div>
    </div>
  );
}