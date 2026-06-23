/**
 * Shareable TypeScript structures and settings for the 8-Bit Chess game.
 */

export type PieceType = "p" | "r" | "n" | "b" | "q" | "k";
export type PlayerColor = "w" | "b";

export interface GameSettings {
  endpointUrl: string;
  modelName: string;
  aiColor: PlayerColor;
  aiDifficulty: "easy" | "medium" | "hard";
  isSoundOn: boolean;
  useHints: boolean;
  retroPalette: "retro-nes" | "gameboy" | "monochrome" | "nebula" | "cyberpunk";
}

export interface MoveHistoryItem {
  id: string;
  from: string;
  to: string;
  color: PlayerColor;
  piece: PieceType;
  san: string;
  fenAfter: string;
  aiComment?: string;
  timestamp: string;
}

export interface ModelOption {
  id: string;
  object: string;
  owned_by: string;
}

export interface HintState {
  from: string;
  to: string;
  san: string;
  explanation: string;
  loading: boolean;
}
