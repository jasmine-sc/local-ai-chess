import React from "react";
import { MoveHistoryItem } from "@/src/types";
import { Button } from "@/components/ui/button";
import { FileText, Download } from "lucide-react";

interface HistoryLogProps {
  history: MoveHistoryItem[];
  isAiThinking: boolean;
  onCopyFen: () => void;
  onUndo: () => void;
  canUndo: boolean;
  currentFen: string;
}

export const ChessHistoryLog: React.FC<HistoryLogProps> = ({
  history,
  isAiThinking,
  onCopyFen,
  onUndo,
  canUndo,
  currentFen,
}) => {
  // Construct pairings: e.g. [{round: 1, white: 'e4', black: 'e5'}, ...]
  const rounds: { round: number; white?: MoveHistoryItem; black?: MoveHistoryItem }[] = [];
  
  for (let i = 0; i < history.length; i += 2) {
    const roundNum = Math.floor(i / 2) + 1;
    rounds.push({
      round: roundNum,
      white: history[i],
      black: history[i + 1],
    });
  }

  const exportPgn = () => {
    let pgnString = `[Event "8-Bit Retro Chess Battle"]\n`;
    pgnString += `[Site "Localhost AI Studio"]\n`;
    pgnString += `[Date "${new Date().toISOString().split("T")[0]}"]\n`;
    pgnString += `[White "Player (Human)"]\n`;
    pgnString += `[Black "Gemma 3 AI"]\n`;
    pgnString += `[Result "*"]\n\n`;

    rounds.forEach((r) => {
      let line = `${r.round}. ${r.white?.san || ""}`;
      if (r.black) {
        line += ` ${r.black.san}`;
      }
      pgnString += line + " ";
    });

    const blob = new Blob([pgnString], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chess_battle_${Date.now()}.pgn`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#2a2a2a] border-4 border-[#444] p-4 font-mono text-[#e0e0e0] flex flex-col h-[280px] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      <div className="flex items-center justify-between border-b-2 border-[#444] pb-2 mb-2">
        <div className="flex items-center gap-2">
          <FileText className="text-[#ffcc00] w-4 h-4" />
          <h2 className="text-xs font-bold tracking-wider font-press-start text-[#ffcc00]">
            MOVE HISTORY
          </h2>
        </div>
        <span className="text-[10px] bg-black px-2 py-0.5 border border-[#444] text-gray-400">
          MOVES: {history.length}
        </span>
      </div>

      {history.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-[#444] bg-black p-4 text-center">
          <span className="font-press-start text-[8px] text-gray-500 animate-pulse">
            [ LOG EMPTY ]
          </span>
          <p className="text-[10px] text-gray-400 mt-2">
            Make your first move to register state buffers.
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-1 mb-3 pixel-scroll bg-black border-2 border-[#444] p-2 text-xs">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-800 text-[10px] text-gray-500 uppercase font-black">
                <th className="py-1 w-12 text-center">Rnd</th>
                <th className="py-1">White (You)</th>
                <th className="py-1">Black (AI)</th>
              </tr>
            </thead>
            <tbody>
              {rounds.map((r) => (
                <tr
                  key={r.round}
                  className="border-b border-gray-900 font-mono text-[11px] font-medium text-slate-350 hover:bg-[#222]"
                >
                  <td className="py-1.5 text-center text-gray-500 font-bold">
                    {String(r.round).padStart(2, "0")}
                  </td>
                  <td className="py-1.5 font-bold text-white">
                    {r.white?.san}
                  </td>
                  <td className="py-1.5 font-bold text-[#ff4444]">
                    {r.black ? (
                      r.black.san
                    ) : (
                      <span className="inline-block animate-pulse text-[10px] text-cyan-500">
                        thinking...
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Control Buttons */}
      <div className="grid grid-cols-3 gap-2 mt-auto">
        <Button
          onClick={onUndo}
          disabled={!canUndo || isAiThinking}
          size="sm"
          className="bg-[#444] hover:bg-[#555] border-b-2 border-r-2 border-black text-[#e0e0e0] text-[10px] rounded-none py-1 h-8 cursor-pointer active:border-0 active:translate-y-[1px] active:translate-x-[1px] font-bold font-mono"
        >
          CHEAT UNDO
        </Button>
        <Button
          onClick={onCopyFen}
          size="sm"
          className="bg-[#444] hover:bg-[#555] border-b-2 border-r-2 border-black text-[#e0e0e0] text-[10px] rounded-none py-1 h-8 cursor-pointer active:border-0 active:translate-y-[1px] active:translate-x-[1px] font-bold font-mono"
        >
          COPY FEN
        </Button>
        <Button
          onClick={exportPgn}
          disabled={history.length === 0}
          size="sm"
          className="bg-[#444] hover:bg-[#555] border-b-2 border-r-2 border-black text-[#e0e0e0] text-[10px] rounded-none py-1 h-8 cursor-pointer active:border-0 active:translate-y-[1px] active:translate-x-[1px] font-bold font-mono flex items-center justify-center gap-1"
        >
          <Download className="w-3.5 h-3.5" /> PGN
        </Button>
      </div>
    </div>
  );
};
