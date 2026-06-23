import React, { useState, useEffect } from "react";

interface DialogProps {
  speaker: "gemma" | "wizard" | "system";
  text: string;
  thought?: string;
  isThinking?: boolean;
}

export const RetroDialogBox: React.FC<DialogProps> = ({
  speaker,
  text,
  thought,
  isThinking = false,
}) => {
  const [displayText, setDisplayText] = useState("");

  // Typewriter effect
  useEffect(() => {
    let index = 0;
    setDisplayText("");
    if (!text) return;

    const interval = setInterval(() => {
      setDisplayText((prev) => prev + text.charAt(index));
      index++;
      if (index >= text.length) {
        clearInterval(interval);
      }
    }, 25); // Fast, readable retro sweep

    return () => clearInterval(interval);
  }, [text]);

  // Pixel Avatars drawn with clean, sharp vector SVGs
  const renderAvatar = () => {
    switch (speaker) {
      case "gemma": // Retro Cyber Robot (Gemma 3)
        return (
          <div className="w-16 h-16 bg-slate-950 border-2 border-cyan-500 rounded-none overflow-hidden relative p-1 flex-shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 16 16" className="w-12 h-12" referrerPolicy="no-referrer">
              {/* Ears / Antennas */}
              <rect x="2" y="2" width="2" height="3" fill="#22d3ee" />
              <rect x="12" y="2" width="2" height="3" fill="#22d3ee" />
              <rect x="3" y="4" width="1" height="1" fill="#ec4899" />
              <rect x="12" y="4" width="1" height="1" fill="#ec4899" />
              
              {/* Head Base */}
              <rect x="4" y="5" width="8" height="8" fill="#a5f3fc" />
              <rect x="5" y="6" width="6" height="6" fill="#0891b2" />
              
              {/* Glowing Pixel Eyes */}
              <rect x="4" y="8" width="2" height="2" fill="#ec4899" className="animate-pulse-retro" />
              <rect x="10" y="8" width="2" height="2" fill="#ec4899" className="animate-pulse-retro" />
              <rect x="5" y="8.5" width="1" height="1" fill="#ffffff" />
              <rect x="10.5" y="8.5" width="1" height="1" fill="#ffffff" />
              
              {/* Jaw / Mouth */}
              <rect x="6" y="11" width="4" height="2" fill="#a5f3fc" />
              <rect x="7" y="11" width="2" height="1" fill="#ec4899" />
            </svg>
            <div className="absolute bottom-0 left-0 right-0 bg-cyan-950 text-cyan-300 text-[8px] font-bold text-center border-t border-cyan-800 tracking-wider">
              GEMMA.3
            </div>
          </div>
        );

      case "wizard": // Chess Wizard Sage (for Hints)
        return (
          <div className="w-16 h-16 bg-slate-950 border-2 border-amber-500 rounded-none overflow-hidden relative p-1 flex-shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 16 16" className="w-12 h-12" referrerPolicy="no-referrer">
              {/* Pointy wizard hat */}
              <rect x="7" y="1" width="2" height="2" fill="#fbbf24" />
              <rect x="6" y="3" width="4" height="2" fill="#8b5cf6" />
              <rect x="5" y="5" width="6" height="2" fill="#8b5cf6" />
              <rect x="4" y="7" width="8" height="1" fill="#fbbf24" />
              
              {/* Beard/Face */}
              <rect x="5" y="8" width="6" height="5" fill="#e2e8f0" />
              <rect x="6" y="8" width="4" height="3" fill="#fed7aa" />
              
              {/* Wizard Glasses/Eyes */}
              <rect x="6" y="9" width="4" height="1" fill="#fbbf24" />
              <rect x="7" y="9" width="1" height="1" fill="#000000" />
              <rect x="9" y="9" width="1" height="1" fill="#000000" />
              
              {/* Staff star sparkle */}
              <rect x="1" y="4" width="2" height="2" fill="#fed7aa" className="animate-pulse" />
            </svg>
            <div className="absolute bottom-0 left-0 right-0 bg-amber-950 text-amber-300 text-[8px] font-bold text-center border-t border-amber-800 tracking-wider">
              SAGE
            </div>
          </div>
        );

      case "system": // System Cartridge / Referee
        return (
          <div className="w-16 h-16 bg-slate-950 border-2 border-emerald-500 rounded-none overflow-hidden relative p-1 flex-shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 16 16" className="w-12 h-12" referrerPolicy="no-referrer">
              {/* System GameBoy/NES cartridge look */}
              <rect x="3" y="2" width="10" height="12" fill="#94a3b8" />
              <rect x="4" y="3" width="8" height="3" fill="#475569" />
              
              {/* Cartridge grooves */}
              <rect x="5" y="8" width="1" height="4" fill="#1e293b" />
              <rect x="7" y="8" width="1" height="4" fill="#1e293b" />
              <rect x="9" y="8" width="1" height="4" fill="#1e293b" />
              
              {/* Power light */}
              <rect x="11" y="4" width="1" height="1" fill="#34d399" className="animate-ping" />
            </svg>
            <div className="absolute bottom-0 left-0 right-0 bg-emerald-950 text-emerald-300 text-[8px] font-bold text-center border-t border-emerald-800 tracking-wider">
              SYS
            </div>
          </div>
        );
    }
  };

  const getBorderColor = () => {
    if (speaker === "gemma") return "border-[#ff4444]";
    if (speaker === "wizard") return "border-[#ffcc00]";
    return "border-[#4488ff]";
  };

  const getTextColor = () => {
    if (speaker === "gemma") return "text-[#ff4444]";
    if (speaker === "wizard") return "text-[#ffcc00]";
    return "text-[#4488ff]";
  };

  return (
    <div className={`bg-[#2a2a2a] border-4 ${getBorderColor()} p-3 font-mono text-[#e0e0e0] flex gap-3 relative min-h-[96px] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]`}>
      {/* Avatar Container */}
      {renderAvatar()}

      {/* Main Dialogue Content */}
      <div className="flex-1 flex flex-col justify-between">
        <div>
          {/* Speaker label */}
          <div className="flex items-center gap-1.5 mb-1">
            <span className={`text-[10px] font-press-start font-black uppercase ${getTextColor()}`}>
              {speaker === "gemma"
                ? "GEMMA 3 CHESS BOT"
                : speaker === "wizard"
                ? "CHESS SAGE NPC"
                : "SYSTEM REFEREE"}
            </span>
            {isThinking && (
              <span className="inline-flex gap-1">
                <span className="w-1.5 h-1.5 bg-cyan-400 border border-black animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-cyan-400 border border-black animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 bg-cyan-400 border border-black animate-bounce" style={{ animationDelay: '300ms' }} />
              </span>
            )}
          </div>

          {/* Typewrited Speech dialogue */}
          <p className="text-xs tracking-wide leading-relaxed font-press-start text-[10px] mt-0.5">
            {displayText || "..."}
            {displayText.length < text.length && (
              <span className="inline-block w-2.5 h-2.5 bg-slate-300 ml-0.5 animate-pulse" />
            )}
          </p>
        </div>

        {/* Thought / tactic review if speaker is Gemma and has logic */}
        {!isThinking && thought && speaker === "gemma" && (
          <div className="mt-2 pt-1 border-t border-slate-900 text-[10px] text-slate-400 italic">
            <span className="text-pink-400 font-bold uppercase mr-1">[AI TACTIC]:</span>
            {thought}
          </div>
        )}
      </div>

      {/* Classic RPG arrow flashing prompt when text completes */}
      {displayText.length >= text.length && !isThinking && (
        <div className="absolute bottom-1 right-2 animate-bounce">
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none" className="transform rotate-180">
            <path d="M4 0L8 8H0L4 0Z" fill="currentColor" className="text-slate-400" />
          </svg>
        </div>
      )}
    </div>
  );
};
