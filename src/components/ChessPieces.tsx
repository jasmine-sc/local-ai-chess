import React from "react";

interface PieceProps {
  type: "p" | "r" | "n" | "b" | "q" | "k";
  color: "w" | "b";
  className?: string;
}

export const ChessPiece: React.FC<PieceProps> = ({ type, color, className = "w-full h-full" }) => {
  const isWhite = color === "w";
  
  // Retro 8-bit color palette
  const outlineColor = isWhite ? "#0f172a" : "#f1f5f9";
  const fillColor = isWhite ? "#f8fafc" : "#1e293b";
  const detailColor = isWhite ? "#cbd5e1" : "#475569";

  // Every piece is designed as 16x16 grid for authentic pixel look
  switch (type) {
    case "p": // PAWN
      return (
        <svg viewBox="0 0 16 16" className={className} referrerPolicy="no-referrer">
          {/* Base */}
          <rect x="3" y="13" width="10" height="2" fill={outlineColor} />
          <rect x="4" y="11" width="8" height="2" fill={outlineColor} />
          <rect x="5" y="12" width="6" height="2" fill={fillColor} />
          
          {/* Shaft */}
          <rect x="6" y="7" width="4" height="4" fill={outlineColor} />
          <rect x="7" y="7" width="2" height="4" fill={fillColor} />
          
          {/* Head */}
          <rect x="5" y="3" width="6" height="4" fill={outlineColor} />
          <rect x="6" y="4" width="4" height="2" fill={fillColor} />
          <rect x="7" y="4" width="2" height="1" fill={detailColor} />
        </svg>
      );

    case "r": // ROOK
      return (
        <svg viewBox="0 0 16 16" className={className} referrerPolicy="no-referrer">
          {/* Base */}
          <rect x="2" y="13" width="12" height="2" fill={outlineColor} />
          <rect x="3" y="11" width="10" height="2" fill={outlineColor} />
          <rect x="4" y="12" width="8" height="2" fill={fillColor} />
          
          {/* Castle body */}
          <rect x="4" y="6" width="8" height="5" fill={outlineColor} />
          <rect x="5" y="6" width="6" height="5" fill={fillColor} />
          <rect x="7" y="6" width="2" height="5" fill={detailColor} />
          
          {/* Battlements (Tops) */}
          <rect x="3" y="3" width="10" height="3" fill={outlineColor} />
          {/* Cutouts */}
          <rect x="4" y="3" width="2" height="2" fill={fillColor} />
          <rect x="7" y="3" width="2" height="2" fill={fillColor} />
          <rect x="10" y="3" width="2" height="2" fill={fillColor} />
          <rect x="5" y="4" width="6" height="1" fill={detailColor} />
        </svg>
      );

    case "n": // KNIGHT
      return (
        <svg viewBox="0 0 16 16" className={className} referrerPolicy="no-referrer">
          {/* Base */}
          <rect x="3" y="13" width="10" height="2" fill={outlineColor} />
          <rect x="4" y="12" width="8" height="2" fill={fillColor} />
          
          {/* Knight Shape */}
          <rect x="4" y="10" width="9" height="3" fill={outlineColor} />
          <rect x="5" y="11" width="7" height="1" fill={fillColor} />
          
          {/* Body and head curve */}
          <rect x="4" y="5" width="8" height="6" fill={outlineColor} />
          <rect x="5" y="6" width="6" height="4" fill={fillColor} />
          
          {/* Snout */}
          <rect x="2" y="5" width="4" height="3" fill={outlineColor} />
          <rect x="3" y="6" width="3" height="1" fill={fillColor} />
          
          {/* Mane / Back */}
          <rect x="10" y="5" width="3" height="6" fill={outlineColor} />
          <rect x="11" y="6" width="1" height="4" fill={detailColor} />
          
          {/* Ears */}
          <rect x="8" y="2" width="2" height="3" fill={outlineColor} />
          <rect x="9" y="3" width="1" height="2" fill={fillColor} />
          
          {/* Eye */}
          <rect x="6" y="5" width="1" height="1" fill={outlineColor} />
        </svg>
      );

    case "b": // BISHOP
      return (
        <svg viewBox="0 0 16 16" className={className} referrerPolicy="no-referrer">
          {/* Base */}
          <rect x="4" y="13" width="8" height="2" fill={outlineColor} />
          <rect x="5" y="11" width="6" height="2" fill={outlineColor} />
          <rect x="6" y="12" width="4" height="2" fill={fillColor} />
          
          {/* Body */}
          <rect x="5" y="7" width="6" height="4" fill={outlineColor} />
          <rect x="6" y="7" width="4" height="4" fill={fillColor} />
          <rect x="7" y="7" width="2" height="4" fill={detailColor} />
          
          {/* Mitre (Head) */}
          <rect x="4" y="4" width="8" height="3" fill={outlineColor} />
          <rect x="5" y="4" width="6" height="2" fill={fillColor} />
          {/* Slash/Cross detail */}
          <rect x="7" y="3" width="2" height="5" fill={outlineColor} />
          <rect x="6" y="5" width="4" height="1" fill={outlineColor} />
          
          {/* Top Pip */}
          <rect x="7" y="1" width="2" height="2" fill={outlineColor} />
          <rect x="7" y="2" width="2" height="1" fill={fillColor} />
        </svg>
      );

    case "q": // QUEEN
      return (
        <svg viewBox="0 0 16 16" className={className} referrerPolicy="no-referrer">
          {/* Base */}
          <rect x="3" y="13" width="10" height="2" fill={outlineColor} />
          <rect x="4" y="11" width="8" height="2" fill={outlineColor} />
          <rect x="5" y="12" width="6" height="2" fill={fillColor} />
          
          {/* Body */}
          <rect x="4" y="6" width="8" height="5" fill={outlineColor} />
          <rect x="5" y="7" width="6" height="3" fill={fillColor} />
          <rect x="7" y="6" width="2" height="4" fill={detailColor} />
          
          {/* Crown Spikes */}
          <rect x="3" y="3" width="10" height="3" fill={outlineColor} />
          {/* Spikes cutout */}
          <rect x="4" y="3" width="1" height="2" fill={fillColor} />
          <rect x="6" y="3" width="1" height="2" fill={fillColor} />
          <rect x="8" y="3" width="1" height="2" fill={fillColor} />
          <rect x="11" y="3" width="1" height="2" fill={fillColor} />
          
          {/* Crown Jewels (White for contrast, or yellow) */}
          <rect x="3" y="2" width="1" height="1" fill={isWhite ? "#f59e0b" : "#fcd34d"} />
          <rect x="7" y="2" width="2" height="1" fill={isWhite ? "#f59e0b" : "#fcd34d"} />
          <rect x="12" y="2" width="1" height="1" fill={isWhite ? "#f59e0b" : "#fcd34d"} />
        </svg>
      );

    case "k": // KING
      return (
        <svg viewBox="0 0 16 16" className={className} referrerPolicy="no-referrer">
          {/* Base */}
          <rect x="3" y="13" width="10" height="2" fill={outlineColor} />
          <rect x="4" y="11" width="8" height="2" fill={outlineColor} />
          <rect x="5" y="12" width="6" height="2" fill={fillColor} />
          
          {/* Body */}
          <rect x="4" y="6" width="8" height="5" fill={outlineColor} />
          <rect x="5" y="6" width="6" height="4" fill={fillColor} />
          <rect x="7" y="6" width="2" height="4" fill={detailColor} />
          
          {/* Crown top shape */}
          <rect x="3" y="4" width="10" height="2" fill={outlineColor} />
          <rect x="4" y="4" width="2" height="1" fill={fillColor} />
          <rect x="10" y="4" width="2" height="1" fill={fillColor} />
          
          {/* Royal Jewels */}
          <rect x="5" y="8" width="1" height="1" fill="#ef4444" />
          <rect x="10" y="8" width="1" height="1" fill="#3b82f6" />
          
          {/* Cross on top */}
          <rect x="7" y="1" width="2" height="3" fill={outlineColor} />
          <rect x="6" y="2" width="4" height="1" fill={outlineColor} />
          <rect x="7" y="2" width="2" height="1" fill={isWhite ? "#fcd34d" : "#f59e0b"} />
        </svg>
      );

    default:
      return null;
  }
};
