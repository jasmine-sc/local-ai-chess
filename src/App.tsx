import { useState, useEffect, useRef } from "react";
import { Chess, Square } from "chess.js";
import { GameSettings, MoveHistoryItem, HintState } from "@/src/types";
import { ChessPiece } from "@/src/components/ChessPieces";
import { GemmaSettings } from "@/src/components/GemmaSettings";
import { RetroDialogBox } from "@/src/components/RetroDialogBox";
import { ChessHistoryLog } from "@/src/components/ChessHistoryLog";
import { getGemmaMove, getGemmaHint, getLocalFallbackMove, fetchLocalModels } from "@/src/lib/gemma";
import { sfx } from "@/src/lib/audio";
import { Button } from "@/components/ui/button";
import { Cpu, RefreshCw, Undo, Volume2, VolumeX, Sparkles, AlertTriangle, Zap, Gamepad2, Flame, Snowflake, Shield } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// Safe localStorage wrapper to prevent crashes in sandboxed iframes
const safeLocalStorage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn("Storage access denied:", e);
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn("Storage write denied:", e);
    }
  },
  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn("Storage delete denied:", e);
    }
  }
};

// Default start settings
const DEFAULT_SETTINGS: GameSettings = {
  endpointUrl: "http://localhost:1234/v1",
  modelName: "gemma-3-4b-it",
  aiColor: "b", // black (human is white)
  aiDifficulty: "medium",
  isSoundOn: true,
  useHints: false,
  retroPalette: "retro-nes",
};

export default function App() {
  // --- STATE ---
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [fen, setFen] = useState<string>("");
  const [board, setBoard] = useState<any[][]>(() => new Chess().board());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [validMoves, setValidMoves] = useState<string[]>([]);
  const [history, setHistory] = useState<MoveHistoryItem[]>([]);
  const [recentMove, setRecentMove] = useState<{ from: string; to: string } | null>(null);
  const [kingInCheckSquare, setKingInCheckSquare] = useState<string | null>(null);
  const [hintSquare, setHintSquare] = useState<{ from: string; to: string } | null>(null);
  
  // Custom dialog log
  const [dialogSpeaker, setDialogSpeaker] = useState<"gemma" | "wizard" | "system">("system");
  const [dialogText, setDialogText] = useState("WELCOME TO RETRO CHESS vs GEMMA 3! Select a square to begin your quest or configure parameters.");
  const [dialogThought, setDialogThought] = useState<string>("");

  // UI Loaders
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [hintState, setHintState] = useState<HintState | null>(null);
  const [promotionPending, setPromotionPending] = useState<{ from: string; to: string } | null>(null);
  const [showGameOverScreen, setShowGameOverScreen] = useState(false);
  const [gameOverReason, setGameOverReason] = useState("");

  const chessRef = useRef<Chess>(new Chess());

  // --- ADVENTURE GAMEPLAY MECHANICS ---
  const [playerMana, setPlayerMana] = useState(50);
  const [aiMana, setAiMana] = useState(60); // AI starts with slightly higher buffer
  const [activeSpellMode, setActiveSpellMode] = useState<"fireball" | "teleport" | "summon" | "freeze" | null>(null);
  const [spellTargetPiece, setSpellTargetPiece] = useState<string | null>(null);
  const [frozenSquares, setFrozenSquares] = useState<{ [square: string]: number }>({});

  const setChessTurn = (chess: Chess, nextColor: "w" | "b") => {
    const tokens = chess.fen().split(" ");
    tokens[1] = nextColor;
    const newFen = tokens.join(" ");
    chess.load(newFen);
  };

  const pieceName = (t: string) => {
    switch (t) {
      case "p": return "Pawn";
      case "r": return "Rook";
      case "n": return "Knight";
      case "b": return "Bishop";
      case "q": return "Queen";
      case "k": return "King";
      default: return "Unit";
    }
  };

  const logSpellHistory = (name: string, location: string, color: string) => {
    const item: MoveHistoryItem = {
      id: `${Date.now()}-${Math.random()}`,
      from: "🔥",
      to: location,
      color: color as any,
      piece: "p",
      san: `🪄 ${name}`,
      fenAfter: chessRef.current.fen(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    };
    
    // We synchronize with current state history
    setHistory((prev) => {
      const next = [...prev, item];
      safeLocalStorage.setItem("8bit_chess_history", JSON.stringify(next));
      return next;
    });
    safeLocalStorage.setItem("8bit_chess_fen", chessRef.current.fen());
  };

  const decrementFrozenSquares = () => {
    setFrozenSquares((prev) => {
      const next: { [sq: string]: number } = {};
      for (const [sq, value] of Object.entries(prev)) {
        const val = value as number;
        if (val > 1) {
          next[sq] = val - 1;
        }
      }
      return next;
    });
  };

  // --- INITIALIZATION ---
  useEffect(() => {
    // Load settings from localStorage
    const savedSettings = safeLocalStorage.getItem("8bit_chess_settings");
    let currentSettings = DEFAULT_SETTINGS;
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        const merged = { ...DEFAULT_SETTINGS, ...parsed };
        setSettings(merged);
        currentSettings = merged;
        sfx.setMute(!merged.isSoundOn);
      } catch (e) {
        console.warn("Could not parse saved settings:", e);
      }
    } else {
      sfx.setMute(!DEFAULT_SETTINGS.isSoundOn);
    }

    // Load game history / FEN from localStorage
    const savedHistory = safeLocalStorage.getItem("8bit_chess_history");
    const savedFen = safeLocalStorage.getItem("8bit_chess_fen");

    const chess = new Chess();
    let loadedHistory: MoveHistoryItem[] = [];

    if (savedHistory) {
      try {
        loadedHistory = JSON.parse(savedHistory);
        setHistory(loadedHistory);
      } catch (e) {
        console.warn("Could not parse history log.");
      }
    }

    if (savedFen) {
      try {
        chess.load(savedFen);
        chessRef.current = chess;
        setFen(savedFen);
      } catch (e) {
        console.warn("Could not load FEN, starting new game.", e);
        chess.reset();
        chessRef.current = chess;
        setFen(chess.fen());
        setHistory([]);
        safeLocalStorage.removeItem("8bit_chess_history");
      }
    } else {
      chess.reset();
      chessRef.current = chess;
      setFen(chess.fen());
    }

    // Populate positions
    syncBoardState(chess);

    // If game loaded and it's already the AI's turn
    if (chess.turn() === currentSettings.aiColor && !chess.isGameOver()) {
      executeAiTurn(chess, currentSettings);
    }
  }, []);

  // Sync settings helper
  const handleSettingsChange = (updates: Partial<GameSettings>) => {
    const updated = { ...settings, ...updates };
    setSettings(updated);
    safeLocalStorage.setItem("8bit_chess_settings", JSON.stringify(updated));
    sfx.setMute(!updated.isSoundOn);

    // If we changed AI color and it's suddenly the AI's turn
    const chess = chessRef.current;
    if (updates.aiColor && chess.turn() === updates.aiColor && !chess.isGameOver()) {
      executeAiTurn(chess, updated);
    }
  };

  // Sync react state from chess.js instance
  const syncBoardState = (chess: Chess) => {
    setBoard(chess.board());
    setFen(chess.fen());

    // Highlight king in check
    if (chess.isCheck()) {
      const turn = chess.turn(); // 'w' or 'b'
      let foundSquare: string | null = null;
      const matrix = chess.board();
      const filesArr = ["a", "b", "c", "d", "e", "f", "g", "h"];
      
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const piece = matrix[r][c];
          if (piece && piece.type === "k" && piece.color === turn) {
            foundSquare = filesArr[c] + (8 - r);
            break;
          }
        }
        if (foundSquare) break;
      }
      setKingInCheckSquare(foundSquare);
    } else {
      setKingInCheckSquare(null);
    }

    // Trigger game-over check
    if (chess.isGameOver()) {
      let reason = "DRAW MATCH";
      if (chess.isCheckmate()) {
        const winner = chess.turn() === "w" ? "BLACK" : "WHITE";
        reason = `CHECKMATE! ${winner} OUTSTANDING SUCCESS!`;
        if (winner === "WHITE" && settings.aiColor === "b") {
          sfx.playWin();
          setDialogSpeaker("system");
          setDialogText("VICTORY! Gemma-3 is defeated! You have secured the pixel kingdom!");
        } else if (winner === "BLACK" && settings.aiColor === "w") {
          sfx.playWin();
          setDialogSpeaker("system");
          setDialogText("VICTORY! Gemma-3 is defeated! You have secured the pixel kingdom!");
        } else {
          sfx.playLose();
          setDialogSpeaker("gemma");
          setDialogText("CRITICAL FAILURE! My mechanical processors outmatched your organic synapse! Game Over!");
        }
      } else if (chess.isStalemate()) {
        reason = "DRAW BY STALEMATE";
        setDialogSpeaker("system");
        setDialogText("A stalemate has occurred. The battlefield is safe. Draw.");
      } else if (chess.isDraw()) {
        reason = "DRAW BY MUTUAL AGREEMENT / REPETITION";
        setDialogSpeaker("system");
        setDialogText("Theoretical deadlock registered. Match resolved is a draw.");
      }
      
      setGameOverReason(reason);
      setShowGameOverScreen(true);
    }
  };

  // Wipes all data & reboot
  const handleResetGame = () => {
    sfx.playMove();
    const chess = new Chess();
    chess.reset();
    chessRef.current = chess;
    setRecentMove(null);
    setHintSquare(null);
    setHintState(null);
    setPromotionPending(null);
    setSelectedSquare(null);
    setValidMoves([]);
    setHistory([]);
    setShowGameOverScreen(false);
    setDialogSpeaker("system");
    setDialogText("NEW GAME INITIALIZED. Prepare your tactical matrices!");
    setDialogThought("");

    // Reset adventure statistics
    setPlayerMana(50);
    setAiMana(60);
    setActiveSpellMode(null);
    setSpellTargetPiece(null);
    setFrozenSquares({});

    safeLocalStorage.removeItem("8bit_chess_history");
    safeLocalStorage.setItem("8bit_chess_fen", chess.fen());

    syncBoardState(chess);

    // If AI is White and goes first
    if (settings.aiColor === "w") {
      executeAiTurn(chess, settings);
    }
  };

  // --- MANUAL PLAYER TURN WORKFLOW ---
  const handleSquareClick = (square: string) => {
    if (isAiThinking || showGameOverScreen) return;
    
    const chess = chessRef.current;
    
    // Check if player clicked their own piece to select
    const piece = chess.get(square as Square);
    const playerColor = settings.aiColor === "w" ? "b" : "w";
    const enemyColor = settings.aiColor;

    // SPELL MODE ACTION INTERCEPT
    if (activeSpellMode) {
      if (activeSpellMode === "fireball") {
        if (piece && piece.color === enemyColor) {
          if (piece.type === "k") {
            sfx.playError();
            setDialogText("SACRILEGE! The enemy King is protected by a Divine Ward! Choose another piece.");
            return;
          }
          sfx.playExplosion();
          chess.remove(square as Square);
          setPlayerMana((m) => Math.max(0, m - 35));
          setActiveSpellMode(null);
          setDialogSpeaker("wizard");
          setDialogText(`KA-BOOM! You cast Fireball, vaporizing the dark ${pieceName(piece.type)} at ${square.toUpperCase()}!`);
          setChessTurn(chess, settings.aiColor);
          logSpellHistory("Pyromancy DB", square, playerColor);
          syncBoardState(chess);
          if (!chess.isGameOver()) {
            executeAiTurn(chess, settings);
          }
        } else {
          sfx.playError();
          setDialogText("INVALID TARGET: You must target an enemy unit to fire!");
        }
        return;
      }

      if (activeSpellMode === "freeze") {
        if (piece && piece.color === enemyColor) {
          if (piece.type === "k") {
            sfx.playError();
            setDialogText("IMMUNITY! The enemy King is protected by volcanic warmth! Select another target.");
            return;
          }
          sfx.playSpell();
          setFrozenSquares((prev) => ({ ...prev, [square]: 2 }));
          setPlayerMana((m) => Math.max(0, m - 25));
          setActiveSpellMode(null);
          setDialogSpeaker("wizard");
          setDialogText(`FROSTBOLT! You locked the enemy ${pieceName(piece.type)} at ${square.toUpperCase()} in cryo-stasis for 2 rounds!`);
          setChessTurn(chess, settings.aiColor);
          logSpellHistory("Frostbolt Freeze", square, playerColor);
          syncBoardState(chess);
          if (!chess.isGameOver()) {
            executeAiTurn(chess, settings);
          }
        } else {
          sfx.playError();
          setDialogText("INVALID TARGET: Click an enemy unit to freeze them.");
        }
        return;
      }

      if (activeSpellMode === "summon") {
        if (!piece) {
          const rank = parseInt(square[1]);
          const playRanks = playerColor === "w" ? [1, 2, 3, 4] : [5, 6, 7, 8];
          if (!playRanks.includes(rank)) {
            sfx.playError();
            setDialogText(`WARP BLOCK: You can only materialize a Soldier on your own territory (Ranks ${playRanks.join("-")}).`);
            return;
          }
          sfx.playSpell();
          chess.put({ type: "p", color: playerColor }, square as Square);
          setPlayerMana((m) => Math.max(0, m - 15));
          setActiveSpellMode(null);
          setDialogSpeaker("wizard");
          setDialogText(`CONJURATION! A friendly Pawn has surfaced at ${square.toUpperCase()}!`);
          setChessTurn(chess, settings.aiColor);
          logSpellHistory("Materialized Pawn", square, playerColor);
          syncBoardState(chess);
          if (!chess.isGameOver()) {
            executeAiTurn(chess, settings);
          }
        } else {
          sfx.playError();
          setDialogText("COLLISION: That square is not empty!");
        }
        return;
      }

      if (activeSpellMode === "teleport") {
        if (!spellTargetPiece) {
          if (piece && piece.color === playerColor) {
            sfx.playMove();
            setSpellTargetPiece(square);
            setDialogText(`TELESIGNAL RECEIVED: Now select an EMPTY destination cell on the board to blink your ${pieceName(piece.type)}.`);
          } else {
            sfx.playError();
            setDialogText("NOT YOURS: Click one of your own units to transpose.");
          }
        } else {
          if (!piece) {
            const fromSquare = spellTargetPiece;
            const targetUnit = chess.get(fromSquare as Square);
            if (targetUnit) {
              sfx.playTeleport();
              chess.remove(fromSquare as Square);
              chess.put({ type: targetUnit.type, color: targetUnit.color }, square as Square);
              setPlayerMana((m) => Math.max(0, m - 20));
              setActiveSpellMode(null);
              setSpellTargetPiece(null);
              setDialogSpeaker("wizard");
              setDialogText(`WARP SUCCESS: Your ${pieceName(targetUnit.type)} blinked from ${fromSquare.toUpperCase()} to ${square.toUpperCase()}!`);
              setChessTurn(chess, settings.aiColor);
              logSpellHistory("Dimensional Blink", `${fromSquare}->${square}`, playerColor);
              setRecentMove({ from: fromSquare, to: square });
              syncBoardState(chess);
              if (!chess.isGameOver()) {
                executeAiTurn(chess, settings);
              }
            } else {
              setActiveSpellMode(null);
              setSpellTargetPiece(null);
            }
          } else {
            sfx.playError();
            setDialogText("BLOCKED: Cannot teleport on top of another piece!");
          }
        }
        return;
      }
      return;
    }

    // CHECK FOR FROZEN MOVEMENT BLOCK
    if (frozenSquares[square] && piece && piece.color === playerColor) {
      sfx.playError();
      setDialogText(`STASIS BLOCK: Your ${pieceName(piece.type)} at ${square.toUpperCase()} is frozen in heavy ice! (${frozenSquares[square]} rounds left)`);
      return;
    }

    // If we click a valid target destination move
    if (selectedSquare && validMoves.includes(square)) {
      executeMoveSequence(selectedSquare, square);
      return;
    }

    // Otherwise select piece
    if (piece && piece.color === playerColor) {
      sfx.playMove();
      setSelectedSquare(square);
      
      // Calculate valid legal moves from this square
      const moves = chess.moves({ square: square as Square, verbose: true });
      const destinations = moves.map((m) => m.to);
      setValidMoves(destinations);

      // Cute message feedback
      setDialogSpeaker("system");
      setDialogText(`Targeted your ${pieceName(piece.type)} on ${square.toUpperCase()}. Select valid highlighted target.`);
    } else {
      // Clear selection
      setSelectedSquare(null);
      setValidMoves([]);
    }
  };

  // Process the actual move transition
  const executeMoveSequence = (from: string, to: string) => {
    const chess = chessRef.current;
    
    // Check if it's a promotion
    const moves = chess.moves({ square: from as Square, verbose: true });
    const isPromotion = moves.some((m) => m.from === from && m.to === to && m.flags.includes("p"));

    if (isPromotion) {
      setPromotionPending({ from, to });
      return;
    }

    // Normal move
    try {
      const isCapture = chess.get(to as Square) !== null || (chess.get(from as Square)?.type === "p" && from?.[0] !== to?.[0] && chess.get(to as Square) === null); // en passant capture
      
      const moved = chess.move({
        from: from as Square,
        to: to as Square,
      });

      if (moved) {
        if (isCapture) {
          sfx.playCapture();
        } else if (chess.isCheck()) {
          sfx.playCheck();
        } else {
          sfx.playMove();
        }

        // Register move in history
        const historyItem: MoveHistoryItem = {
          id: `${Date.now()}-${Math.random()}`,
          from,
          to,
          color: moved.color,
          piece: moved.piece,
          san: moved.san,
          fenAfter: chess.fen(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        };

        const updatedHistory = [...history, historyItem];
        setHistory(updatedHistory);
        setPlayerMana((m) => Math.min(100, m + 15));
        setRecentMove({ from, to });
        setHintSquare(null);

        // Save
        safeLocalStorage.setItem("8bit_chess_history", JSON.stringify(updatedHistory));
        safeLocalStorage.setItem("8bit_chess_fen", chess.fen());

        // Update view
        setSelectedSquare(null);
        setValidMoves([]);
        syncBoardState(chess);

        // Hand over to AI if not ended
        if (!chess.isGameOver()) {
          executeAiTurn(chess, settings, updatedHistory);
        }
      }
    } catch (err) {
      console.warn(err);
      sfx.playError();
    }
  };

  // Perform Pawn promotion choose event
  const handlePromote = (pCode: "q" | "r" | "b" | "n") => {
    if (!promotionPending) return;
    const { from, to } = promotionPending;
    const chess = chessRef.current;

    try {
      const moved = chess.move({
        from: from as Square,
        to: to as Square,
        promotion: pCode,
      });

      if (moved) {
        sfx.playWin(); // Fun upgrade tune!
        const historyItem: MoveHistoryItem = {
          id: `${Date.now()}-${Math.random()}`,
          from,
          to,
          color: moved.color,
          piece: moved.piece,
          san: moved.san,
          fenAfter: chess.fen(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        };

        const updatedHistory = [...history, historyItem];
        setHistory(updatedHistory);
        setPlayerMana((m) => Math.min(100, m + 15));
        setRecentMove({ from, to });
        setHintSquare(null);

        // Save
        safeLocalStorage.setItem("8bit_chess_history", JSON.stringify(updatedHistory));
        safeLocalStorage.setItem("8bit_chess_fen", chess.fen());

        // Reset
        setPromotionPending(null);
        setSelectedSquare(null);
        setValidMoves([]);
        syncBoardState(chess);

        // Hand over to AI
        if (!chess.isGameOver()) {
          executeAiTurn(chess, settings, updatedHistory);
        }
      }
    } catch (e) {
      sfx.playError();
      setPromotionPending(null);
    }
  };

  // --- HELP DIRECT SCANS ---
  const getPiecesForColor = (chess: Chess, color: "w" | "b") => {
    const list: { square: string; type: string }[] = [];
    const matrix = chess.board();
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = matrix[r][c];
        if (cell && cell.color === color) {
          list.push({
            square: files[c] + (8 - r),
            type: cell.type,
          });
        }
      }
    }
    return list;
  };

  // --- GEMMA AI OPPONENT EXECUTION WORKFLOW ---
  const executeAiTurn = async (
    chess: Chess,
    cfg: GameSettings,
    historyLog: MoveHistoryItem[] = history
  ) => {
    setIsAiThinking(true);
    setDialogSpeaker("gemma");
    setDialogText("Scanning board clusters... Processing threat arrays...");
    setDialogThought("Formulating tactical retort...");

    const playerColor = cfg.aiColor === "w" ? "b" : "w";

    // --- AI SPELLCASTING ENGINE DECISION ---
    if (aiMana >= 15 && Math.random() < 0.35) {
      const humanUnits = getPiecesForColor(chess, playerColor);
      const targetUnits = humanUnits.filter((u) => u.type !== "k");

      // Fireball (cost: 35)
      if (aiMana >= 35 && targetUnits.length > 0 && Math.random() < 0.4) {
        const victim = targetUnits[Math.floor(Math.random() * targetUnits.length)];
        sfx.playExplosion();
        chess.remove(victim.square as Square);
        setAiMana((m) => Math.max(0, m - 35));

        setDialogSpeaker("gemma");
        setDialogText(`🔥 GEMMA CASTS DARK FIREBALL! "I unleash volatile magma onto your ${pieceName(victim.type)} at ${victim.square.toUpperCase()}!"`);
        setDialogThought(`Targeted their ${pieceName(victim.type)} on ${victim.square}. Disintegrated the primary security thread.`);

        logSpellHistory(`Gemma's Fireball (${pieceName(victim.type)})`, victim.square, cfg.aiColor);
        setRecentMove({ from: "🔥", to: victim.square });

        setChessTurn(chess, playerColor);

        // Decrement stasis locks
        decrementFrozenSquares();

        syncBoardState(chess);
        setIsAiThinking(false);
        return;
      }

      // Frostbolt (cost: 25)
      if (aiMana >= 25 && targetUnits.length > 0 && Math.random() < 0.5) {
        const nonFrozenTargets = targetUnits.filter((u) => !frozenSquares[u.square]);
        const victim = nonFrozenTargets.length > 0
          ? nonFrozenTargets[Math.floor(Math.random() * nonFrozenTargets.length)]
          : targetUnits[Math.floor(Math.random() * targetUnits.length)];

        sfx.playSpell();
        setFrozenSquares((prev) => ({ ...prev, [victim.square]: 2 }));
        setAiMana((m) => Math.max(0, m - 25));

        setDialogSpeaker("gemma");
        setDialogText(`❄️ GEMMA CASTS FREEZING BLIZZARD! "Your ${pieceName(victim.type)} at ${victim.square.toUpperCase()} is locked in solid cryo-ice!"`);
        setDialogThought(`Freezing their ${pieceName(victim.type)} restricts human coordination counters.`);

        logSpellHistory("Gemma's Blizzard", victim.square, cfg.aiColor);

        setChessTurn(chess, playerColor);

        // Decrement stasis locks
        decrementFrozenSquares();

        syncBoardState(chess);
        setIsAiThinking(false);
        return;
      }

      // Void Summon (cost: 15)
      if (aiMana >= 15 && Math.random() < 0.5) {
        const rankList = cfg.aiColor === "b" ? [5, 6] : [3, 4];
        const emptySquares: string[] = [];
        const files = ["a", "b", "c", "d", "e", "f", "g", "h"];

        for (const file of files) {
          for (const rank of rankList) {
            const sqName = `${file}${rank}`;
            if (!chess.get(sqName as Square)) {
              emptySquares.push(sqName);
            }
          }
        }

        if (emptySquares.length > 0) {
          const spawnSquare = emptySquares[Math.floor(Math.random() * emptySquares.length)];
          sfx.playSpell();
          chess.put({ type: "p", color: cfg.aiColor }, spawnSquare as Square);
          setAiMana((m) => Math.max(0, m - 15));

          setDialogSpeaker("gemma");
          setDialogText(`⚡ GEMMA CASTS VOID SUMMON! "I reanimate a skeletal Soldier Pawn to rise at ${spawnSquare.toUpperCase()}!"`);
          setDialogThought(`Deployed a skeletal guard pawn at ${spawnSquare} to block horizontal passage.`);

          logSpellHistory("Gemma's Summon", spawnSquare, cfg.aiColor);
          setRecentMove({ from: "⚡", to: spawnSquare });

          setChessTurn(chess, playerColor);

          // Decrement stasis locks
          decrementFrozenSquares();

          syncBoardState(chess);
          setIsAiThinking(false);
          return;
        }
      }
    }

    // Standard Chess Move Flow (If no spells cast)
    const verboseMovesObjects = chess.moves({ verbose: true });
    const filteredAiMovesObjects = verboseMovesObjects.filter((m) => !frozenSquares[m.from]);
    const legalAiMoves = filteredAiMovesObjects.map((m) => m.san);
    const historySAN = historyLog.map((m) => m.san);

    // If completely frozen
    if (legalAiMoves.length === 0) {
      sfx.playError();
      setDialogSpeaker("gemma");
      setDialogText("STASIS TIMEOUT: \"My active pieces are frozen under glacial stasis! I must pass my round!\"");
      setDialogThought("Zero available actions due to severe frostbite. Handing off turn.");

      // Decrement stasis locks
      decrementFrozenSquares();

      setChessTurn(chess, playerColor);
      syncBoardState(chess);
      setIsAiThinking(false);
      return;
    }

    try {
      // API call to Gemma 3 in LM Studio or cloud endpoint
      const aiResponse = await getGemmaMove(
        cfg.endpointUrl,
        cfg.modelName,
        chess.fen(),
        legalAiMoves,
        historySAN,
        cfg.aiDifficulty
      );

      // Execute AI Move
      const moved = chess.move(aiResponse.move);
      if (moved) {
        applyAiMoveExecution(chess, moved, aiResponse.comment, aiResponse.thought, historyLog);
      }
    } catch (err) {
      console.warn("Using smart fallback offline engine for this turn...");
      const fallbackResponse = getLocalFallbackMove(legalAiMoves, chess.fen());
      
      try {
        const moved = chess.move(fallbackResponse.move);
        if (moved) {
          applyAiMoveExecution(
            chess,
            moved,
            fallbackResponse.comment + " (Local Fallback)",
            "LM Studio server was offline or timed out. Handled by local micro-engine.",
            historyLog
          );
        }
      } catch (fallbackErr) {
        const randomMove = legalAiMoves[0];
        const moved = chess.move(randomMove);
        if (moved) {
          applyAiMoveExecution(
            chess,
            moved,
            "Tactical core recalibrated! Recalculating path arrays!",
            "Extreme state deadlock resolved via random-fallback selection.",
            historyLog
          );
        }
      }
    } finally {
      setIsAiThinking(false);
    }
  };

  const applyAiMoveExecution = (
    chess: Chess,
    moved: any,
    comment: string,
    thought: string,
    historyLog: MoveHistoryItem[]
  ) => {
    const isCapture = moved.san.includes("x");
    if (isCapture) {
      sfx.playCapture();
    } else if (chess.isCheck()) {
      sfx.playCheck();
    } else {
      sfx.playMove();
    }

    const aiHistoryItem: MoveHistoryItem = {
      id: `${Date.now()}-${Math.random()}`,
      from: moved.from,
      to: moved.to,
      color: moved.color,
      piece: moved.piece,
      san: moved.san,
      fenAfter: chess.fen(),
      aiComment: comment,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };

    const nextHistory = [...historyLog, aiHistoryItem];
    setHistory(nextHistory);
    setRecentMove({ from: moved.from, to: moved.to });

    // AI gains mana upon standard chess move completions
    setAiMana((m) => Math.min(100, m + 15));

    // Decrement stasis frozen squares
    decrementFrozenSquares();

    setDialogSpeaker("gemma");
    setDialogText(comment);
    setDialogThought(thought);

    // Persist
    safeLocalStorage.setItem("8bit_chess_history", JSON.stringify(nextHistory));
    safeLocalStorage.setItem("8bit_chess_fen", chess.fen());

    syncBoardState(chess);
  };

  // --- HELP HINT ACTION WORKFLOW ---
  const handleRequestHint = async () => {
    if (isAiThinking || showGameOverScreen) return;
    sfx.playMove();
    
    setHintState({
      from: "",
      to: "",
      san: "",
      explanation: "Summoning Chess Sage from the disk modules...",
      loading: true,
    });
    setDialogSpeaker("wizard");
    setDialogText("Whispering incantations to fetch strategy insights...");

    const chess = chessRef.current;
    const legalMoves = chess.moves();
    const historySAN = history.map((m) => m.san);

    try {
      const gemmaHint = await getGemmaHint(
        settings.endpointUrl,
        settings.modelName,
        chess.fen(),
        legalMoves,
        historySAN
      );

      // Determine square coords from the move
      // Translate SAN (e.g. "Nf3") into from/to squares from chess.js moves array
      const verboseMoves = chess.moves({ verbose: true });
      const matchingMove = verboseMoves.find((m) => m.san === gemmaHint.move);

      if (matchingMove) {
        setHintSquare({ from: matchingMove.from, to: matchingMove.to });
        setHintState({
          from: matchingMove.from,
          to: matchingMove.to,
          san: gemmaHint.move,
          explanation: gemmaHint.explanation,
          loading: false,
        });

        setDialogSpeaker("wizard");
        setDialogText(`SAGE TRICK: "Consider moving ${gemmaHint.move}! ${gemmaHint.explanation}".`);
        sfx.playWin(); // magical jingle
      } else {
        throw new Error("No mathing coordinate found for this move");
      }
    } catch (e) {
      // Offline fallback hint
      const verboseMoves = chess.moves({ verbose: true });
      const captureMoves = verboseMoves.filter((m) => m.san.includes("x"));
      const bestMove = captureMoves.length > 0 ? captureMoves[0] : verboseMoves[0];

      if (bestMove) {
        setHintSquare({ from: bestMove.from, to: bestMove.to });
        setHintState({
          from: bestMove.from,
          to: bestMove.to,
          san: bestMove.san,
          explanation: "Capture their pixel soldier to gain materials and control the center vertical space!",
          loading: false,
        });
        setDialogSpeaker("wizard");
        setDialogText(`SAGE TRICK (OFFLINE): "Slide your piece! Recommend ${bestMove.san} to break defensive rows."`);
      }
    }
  };

  // --- CHEAT UNDO MOVEMENT WORKFLOW ---
  const handleUndoMove = () => {
    const chess = chessRef.current;
    // We must undo double-turns: The player White and AI Black.
    if (history.length >= 2) {
      sfx.playCapture(); // Rewindle crash sound!
      
      // Remove last 2 items
      const nextHistory = history.slice(0, -2);
      setHistory(nextHistory);
      
      // Reload chess state from the FEN of the last surviving move, or reset if history is zero!
      if (nextHistory.length > 0) {
        const lastFen = nextHistory[nextHistory.length - 1].fenAfter;
        chess.load(lastFen);
        // Highlight last move from that index
        const secondToLast = nextHistory[nextHistory.length - 1];
        setRecentMove({ from: secondToLast.from, to: secondToLast.to });
      } else {
        chess.reset();
        setRecentMove(null);
      }

      setHintSquare(null);
      setHintState(null);
      setSelectedSquare(null);
      setValidMoves([]);
      setShowGameOverScreen(false);

      setDialogSpeaker("system");
      setDialogText("TIME MACHINE ACTIVATED! Timeline restored 1 turn back in time.");
      setDialogThought("");

      safeLocalStorage.setItem("8bit_chess_history", JSON.stringify(nextHistory));
      safeLocalStorage.setItem("8bit_chess_fen", chess.fen());

      syncBoardState(chess);
    } else {
      sfx.playError();
    }
  };

  // --- RENDERING PARAMS AND UTILS ---
  const letterFiles = ["a", "b", "c", "d", "e", "f", "g", "h"];
  
  // Arrange files depending on who is bottom
  const rowsIndices = settings.aiColor === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const colIndices = settings.aiColor === "w" ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  // Palette stylizations
  const getPaletteStyles = () => {
    switch (settings.retroPalette) {
      case "gameboy":
        return {
          boardBg: "bg-[#0f172a] border-[#306230]",
          lightSquare: "bg-[#8bac0f]",
          darkSquare: "bg-[#306230]",
          selectedBorder: "border-[#000000] shadow-[0_0_8px_#9bbc0f]",
          validDot: "bg-[#0f380f]",
          recentHighlight: "bg-[#9bbc0f]/40 border-2 border-dashed border-[#0f380f]",
          kingCheck: "border-4 border-[#0f380f] animate-pulse",
          mainGlow: "text-[#8bac0f] drop-shadow-[0_0_3px_rgba(139,172,15,0.7)]",
          panelBg: "bg-[#8bac0f]/10 border-2 border-[#306230]",
        };
      case "monochrome":
        return {
          boardBg: "bg-slate-900 border-slate-700",
          lightSquare: "bg-slate-300",
          darkSquare: "bg-slate-700",
          selectedBorder: "border-cyan-400 shadow-[0_0_8px_white]",
          validDot: "bg-cyan-400",
          recentHighlight: "bg-zinc-400/30 border-2 border-dashed border-zinc-500",
          kingCheck: "border-4 border-red-500 animate-pulse",
          mainGlow: "text-zinc-200 drop-shadow-[0_0_3px_white]",
          panelBg: "bg-slate-900/50 border-2 border-slate-700",
        };
      case "nebula":
        return {
          boardBg: "bg-purple-950 border-pink-500",
          lightSquare: "bg-[#ec4899]",
          darkSquare: "bg-[#581c87]",
          selectedBorder: "border-cyan-400 shadow-[0_0_12px_#06b6d4]",
          validDot: "bg-cyan-300 shadow-[0_0_4px_cyan]",
          recentHighlight: "bg-cyan-500/20 border-2 border-dashed border-cyan-400",
          kingCheck: "border-4 border-yellow-400 animate-pulse",
          mainGlow: "text-pink-400 drop-shadow-[0_0_6px_rgba(236,72,153,0.8)]",
          panelBg: "bg-purple-950/25 border-2 border-pink-500/30",
        };
      case "cyberpunk":
        return {
          boardBg: "bg-slate-950 border-yellow-500",
          lightSquare: "bg-[#1e293b]",
          darkSquare: "bg-[#020617]",
          selectedBorder: "border-[#facc15] shadow-[0_0_12px_#facc15]",
          validDot: "bg-[#facc15]",
          recentHighlight: "bg-[#f97316]/20 border-2 border-dashed border-[#f97316]",
          kingCheck: "border-4 border-red-500 animate-pulse",
          mainGlow: "text-yellow-400 drop-shadow-[0_0_4px_#eab308]",
          panelBg: "bg-slate-950 border border-yellow-500/30",
        };
      case "retro-nes":
      default:
        // Classic Console Sand & Moss Green
        return {
          boardBg: "bg-slate-950 border-[#444]",
          lightSquare: "bg-[#ebecd0]",
          darkSquare: "bg-[#779556]",
          selectedBorder: "border-[#ffcc00] shadow-[0_0_12px_#ffcc00]",
          validDot: "bg-[#ffcc00]",
          recentHighlight: "bg-[#ffcc00]/25 border-2 border-dashed border-[#ffcc00]",
          kingCheck: "border-4 border-[#ff4444] animate-pulse",
          mainGlow: "text-[#ffcc00] drop-shadow-[0_0_4px_rgba(255,204,0,0.6)]",
          panelBg: "bg-[#2a2a2a] border-4 border-[#444]",
        };
    }
  };

  const palette = getPaletteStyles();

  return (
    <div className="min-h-screen bg-[#121212] text-[#e0e0e0] flex flex-col crt-container relative font-mono selection:bg-[#ffcc00] selection:text-black">
      {/* Visual background scanning layer */}
      <div className="crt-screen crt-flicker crt-scanline absolute inset-0 pointer-events-none z-30" />

      {/* Retro Header */}
      <header className="bg-[#2a2a2a] border-b-4 border-[#444] py-3 px-6 shadow-md flex flex-col sm:flex-row items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="bg-[#ffcc00] text-black px-2.5 py-1.5 font-black uppercase text-xs tracking-wider border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] animate-pulse-retro">
            NES
          </div>
          <div>
            <h1 className="text-sm font-press-start tracking-wider uppercase font-extrabold text-[#ffcc00] flex items-center gap-2">
              <span>8-BIT CHESS ADVANCE</span>
              <span className="text-[10px] text-[#ff4444] font-bold hidden md:inline">V3.0</span>
            </h1>
            <p className="text-[10px] text-gray-400 font-bold mt-0.5 tracking-wider">
              OFFLINE CHESS ENGINE COMPONENT vs LOCAL GEMMA 3 STORAGE BUFFER
            </p>
          </div>
        </div>

        {/* Global actions/chime status toggles */}
        <div className="flex items-center gap-4 mt-3 sm:mt-0 text-xs">
          <Button
            onClick={handleResetGame}
            disabled={isAiThinking}
            size="sm"
            className="bg-[#ffcc00] hover:bg-[#ffe066] border-2 border-black text-black font-bold rounded-none text-[10px] font-press-start uppercase h-8 cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-[1px] active:translate-x-[1px]"
          >
            <Gamepad2 className="w-3.5 h-3.5" /> Start New Quest
          </Button>

          <div className="flex items-center gap-2 bg-black px-3 py-1.5 border-2 border-[#444]">
            <span className="w-2 h-2 rounded-full bg-[#00ff00] animate-ping inline-block" />
            <span className="text-[9px] font-bold text-gray-400 select-none uppercase tracking-widest">
              SYS STATUS: AWAKE
            </span>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 z-10">
        
        {/* Left Side: Chessboard screen container (Col span 7) */}
        <section className="lg:col-span-7 flex flex-col gap-5 items-center justify-center">
          
          {/* Opponent Card above the board */}
          <div className="w-full max-w-[500px] flex items-center justify-between px-3 bg-[#2a2a2a] border-4 border-[#444] p-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-[#ff4444] border-2 border-black flex items-center justify-center text-black font-extrabold text-sm shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] font-press-start text-[11px]">
                AI
              </div>
              <div>
                <p className="text-[9px] text-[#888] uppercase font-bold tracking-wider">Opponent / {settings.aiColor === "b" ? "Black" : "White"}</p>
                <p className="text-xs font-press-start font-bold uppercase text-[#ff4444] truncate max-w-[180px] md:max-w-[240px]">
                  {settings.modelName === "gemma-3-4b-it" ? "GEMMA-3-IT" : settings.modelName.toUpperCase()}
                </p>
              </div>
            </div>
            <div className="bg-black px-3 py-1 border-2 border-[#444] text-[#00ff00] text-[11px] font-press-start font-bold tracking-widest min-w-[90px] text-center">
              {isAiThinking ? "THINKING" : "STANDBY"}
            </div>
          </div>

          {/* Flipped/Board wrap board with retro outer framing */}
          <div className="p-4 bg-[#2a2a2a] border-8 border-[#444] shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full max-w-[500px] aspect-square flex flex-col justify-between items-center relative select-none">
            
            {/* Top Coordinate ranks */}
            <div className="absolute top-1 left-0 right-0 flex justify-around px-5 text-[9px] font-press-start text-gray-400">
              {colIndices.map((ci) => (
                <span key={ci} className="w-6 text-center">{letterFiles[ci].toUpperCase()}</span>
              ))}
            </div>

            {/* Chess matrix grid itself */}
            <div className={`grid grid-cols-8 grid-rows-8 w-full h-full border-4 border-black bg-black mt-2 mb-2 relative overflow-hidden`}>
              
              {/* Promotion UI selection popup overlay */}
              {promotionPending && (
                <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center gap-4 z-40 p-4">
                  <div className="text-center font-press-start text-xs text-[#ffcc00] animate-pulse-retro">
                    🚀 PAWN UPGRADE PENDING!
                  </div>
                  <p className="text-[10px] font-mono text-center text-gray-400 max-w-xs">
                    Choose your powerful form to secure checkmating glory:
                  </p>
                  <div className="flex gap-3 justify-center">
                    {(["q", "r", "b", "n"] as const).map((pCode) => (
                      <button
                        key={pCode}
                        onClick={() => handlePromote(pCode)}
                        className="w-16 h-16 bg-[#2a2a2a] hover:bg-[#3a3a3a] border-b-4 border-r-4 border-black p-2 flex flex-col items-center justify-between cursor-pointer group rounded-none active:border-0 active:translate-y-[1px] active:translate-x-[1px]"
                      >
                        <div className="w-8 h-8">
                          <ChessPiece type={pCode} color={settings.aiColor === "w" ? "b" : "w"} />
                        </div>
                        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest group-hover:text-[#ffcc00]">
                          {pCode === "q" ? "Queen" : pCode === "r" ? "Rook" : pCode === "b" ? "Bishop" : "Knight"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Game Over Screen overlay */}
              {showGameOverScreen && (
                <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center gap-4 z-40 p-6 text-center">
                  <div className="text-[#ff4444] font-press-start text-xl tracking-tighter uppercase mb-2 animate-bounce">
                    GAME OVER
                  </div>
                  
                  <div className="border-y-2 border-[#444] py-3 px-4 max-w-sm bg-[#121212]">
                    <p className="text-xs font-press-start font-bold text-[#ffcc00] leading-relaxed uppercase text-[10px]">
                      {gameOverReason}
                    </p>
                  </div>

                  <p className="text-[11px] text-gray-400 max-w-xs">
                    Press the diagnostic reboot button to reset the neural buffer arrays and rematch Gemma!
                  </p>

                  <Button
                    onClick={handleResetGame}
                    className="bg-[#ffcc00] hover:bg-[#ffe066] border-b-4 border-r-4 border-black text-black font-press-start text-[10px] uppercase rounded-none mt-2 px-6 h-11 cursor-pointer active:border-0 active:translate-y-[1px] active:translate-x-[1px]"
                  >
                    🚀 RETRY LEVEL
                  </Button>
                </div>
              )}

              {/* Grid Squares Loop */}
              {rowsIndices.map((ri) =>
                colIndices.map((ci) => {
                  const squareName = letterFiles[ci] + (8 - ri);
                  const cell = board[ri]?.[ci];
                  const isLight = (ri + ci) % 2 === 0;
                  
                  // Highlights
                  const isSelected = selectedSquare === squareName;
                  const isValidTarget = validMoves.includes(squareName);
                  const isRecentSource = recentMove?.from === squareName;
                  const isRecentDest = recentMove?.to === squareName;
                  const isCheckTarget = kingInCheckSquare === squareName;
                  
                  // Hint Highlight
                  const isHintSource = hintSquare?.from === squareName;
                  const isHintDest = hintSquare?.to === squareName;

                  let cellColorClass = isLight ? palette.lightSquare : palette.darkSquare;
                  
                  // Compile square modifiers
                  const baseSquareClasses = "w-full h-full relative aspect-square flex items-center justify-center transition-all cursor-pointer";

                  return (
                    <div
                      key={squareName}
                      id={`chess-sq-${squareName}`}
                      onClick={() => handleSquareClick(squareName)}
                      className={`${baseSquareClasses} ${cellColorClass} ${
                        isSelected ? `border-4 ${palette.selectedBorder} z-10` : ""
                      } ${isCheckTarget ? palette.kingCheck : ""}`}
                    >
                      {/* Grid helper coordinates (Letter + Number labels) inside outer corners */}
                      {ci === colIndices[0] && (
                        <span className="absolute bottom-0.5 left-1 text-[8px] font-mono font-bold text-black/45">
                          {8 - ri}
                        </span>
                      )}
                      
                      {/* Piece Renderer if occupied */}
                      {cell && (
                        <div className="w-[82%] h-[82%] relative z-10 flex items-center justify-center hover:scale-105 transition-transform">
                          <ChessPiece type={cell.type} color={cell.color} />
                        </div>
                      )}

                      {/* Valid Moves Targets overlay indicators */}
                      {isValidTarget && (
                        <div className="absolute inset-0 flex items-center justify-center z-25">
                          {cell ? (
                            // Capture Highlight target
                            <div className="w-[85%] h-[85%] border-4 border-dashed border-[#ff4444]" />
                          ) : (
                            // Simple landing dot
                            <div className={`w-3 h-3 border border-black ${palette.validDot} shadow-[0_0_6px_currentColor]`} />
                          )}
                        </div>
                      )}

                      {/* Recency highlighting (last moved path) */}
                      {(isRecentSource || isRecentDest) && !isSelected && (
                        <div className={`absolute inset-0 pointer-events-none z-5 ${palette.recentHighlight}`} />
                      )}

                      {/* Hint highlighting flashing */}
                      {(isHintSource || isHintDest) && (
                        <div className="absolute inset-0 border-4 border-double border-[#ffcc00] animate-pulse-retro z-40 pointer-events-none" />
                      )}

                      {/* Frozen stasis block effect */}
                      {frozenSquares[squareName] && (
                        <div className="absolute inset-0 bg-cyan-600/35 border-2 border-cyan-400 flex items-center justify-center pointer-events-none z-20 animate-pulse">
                          <span className="text-sm">❄️</span>
                          <span className="absolute top-1 right-1 font-mono text-[8.5px] bg-black/80 px-1 text-cyan-300 font-bold leading-none rounded-sm">
                            {frozenSquares[squareName]}
                          </span>
                        </div>
                      )}

                      {/* Teleport Blink options */}
                      {activeSpellMode === "teleport" && spellTargetPiece && !cell && (
                        <div className="absolute inset-0 border-2 border-dotted border-pink-500 animate-pulse pointer-events-none flex items-center justify-center z-20">
                          <span className="text-[10px] text-pink-500">🌀</span>
                        </div>
                      )}

                      {/* Teleport Source piece portal */}
                      {spellTargetPiece === squareName && (
                        <div className="absolute inset-0 border-4 border-pink-500 bg-pink-500/10 animate-pulse pointer-events-none z-20" />
                      )}

                      {/* Fireball Targetable Indicators */}
                      {activeSpellMode === "fireball" && cell && cell.color === settings.aiColor && cell.type !== "k" && (
                        <div className="absolute inset-0 bg-red-600/15 border-2 border-red-500 animate-pulse pointer-events-none flex items-center justify-center z-20">
                          <span className="text-sm">🔥</span>
                        </div>
                      )}

                      {/* Freeze Targetable Indicators */}
                      {activeSpellMode === "freeze" && cell && cell.color === settings.aiColor && cell.type !== "k" && (
                        <div className="absolute inset-0 bg-cyan-600/15 border-2 border-cyan-400 animate-pulse pointer-events-none flex items-center justify-center z-20">
                          <span className="text-sm">❄️</span>
                        </div>
                      )}

                      {/* Summon Targets */}
                      {activeSpellMode === "summon" && !cell && (
                        ((settings.aiColor === "w" ? "b" : "w") === "w" ? [1, 2, 3, 4] : [5, 6, 7, 8]).includes(parseInt(squareName[1]))
                      ) && (
                        <div className="absolute inset-0 border-2 border-emerald-500/60 bg-emerald-500/5 animate-pulse pointer-events-none flex items-center justify-center z-20">
                          <span className="text-[10px] text-emerald-400">⚡</span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Coordinate ranks */}
            <div className="absolute bottom-1 left-0 right-0 flex justify-around px-5 text-[9px] font-press-start text-gray-400">
              {colIndices.map((ci) => (
                <span key={ci} className="w-6 text-center">{letterFiles[ci].toUpperCase()}</span>
              ))}
            </div>
          </div>

          {/* Player Card below the board */}
          <div className="w-full max-w-[500px] flex items-center justify-between px-3 bg-[#2a2a2a] border-4 border-[#444] p-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-[#4488ff] border-2 border-black flex items-center justify-center text-black font-extrabold text-sm shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] font-press-start text-[11px]">
                P1
              </div>
              <div>
                <p className="text-[9px] text-[#888] uppercase font-bold tracking-wider">Player / {settings.aiColor === "w" ? "Black" : "White"}</p>
                <p className="text-xs font-press-start font-bold uppercase text-[#4488ff]">
                  MANUAL_USER
                </p>
              </div>
            </div>
            <div className="bg-black px-3 py-1 border-2 border-[#444] text-[#fff] text-[11px] font-press-start font-bold tracking-widest min-w-[90px] text-center">
              ACTIVE
            </div>
          </div>

          {/* ✨ MAGIC SPELLBOOK & MANA ENGINE ✨ */}
          <div className="w-full max-w-[500px] flex flex-col gap-2.5 bg-[#1b1b1b] border-4 border-cyan-500/80 p-3 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] text-[#fff]">
            {/* Header with floating lights */}
            <div className="flex items-center justify-between border-b-2 border-cyan-500/30 pb-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
                <span className="text-[10px] font-press-start font-bold uppercase tracking-wider text-cyan-400">
                  Spellbook & MP
                </span>
              </div>
              <div className="text-[8px] font-mono text-cyan-300 bg-cyan-950/70 border border-cyan-800 px-1 rounded">
                +15 MP PER MOVE
              </div>
            </div>

            {/* Mana Bars */}
            <div className="grid grid-cols-2 gap-3 text-[10px]">
              {/* Player Mana Bar */}
              <div className="flex flex-col gap-1 bg-black/60 p-2 border border-cyan-500/25">
                <div className="flex justify-between items-center text-[9px] font-bold text-cyan-300">
                  <span>MY MANA:</span>
                  <span className="font-press-start text-[8px]">{playerMana}/100 MP</span>
                </div>
                {/* 8-bit visual bar segments */}
                <div className="h-4 bg-zinc-950 border border-cyan-900/60 p-1 flex gap-0.5 overflow-hidden">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-full flex-1 ${
                        i < Math.floor(playerMana / 10)
                          ? "bg-cyan-500 border-r border-cyan-300"
                          : "bg-zinc-900"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* AI Mana Bar */}
              <div className="flex flex-col gap-1 bg-black/60 p-2 border border-pink-500/25">
                <div className="flex justify-between items-center text-[9px] font-bold text-pink-300">
                  <span>GEMMA MANA:</span>
                  <span className="font-press-start text-[8px]">{aiMana}/100 MP</span>
                </div>
                {/* 8-bit visual bar segments */}
                <div className="h-4 bg-zinc-950 border border-pink-900/60 p-1 flex gap-0.5 overflow-hidden">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-full flex-1 ${
                        i < Math.floor(aiMana / 10)
                          ? "bg-pink-500 border-r border-pink-300"
                          : "bg-zinc-900"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Spell Action Buttons (Slots) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {[
                { id: "fireball", name: "Fireball", cost: 35, icon: Flame, color: "text-red-400" },
                { id: "freeze", name: "Frostbolt", cost: 25, icon: Snowflake, color: "text-cyan-400" },
                { id: "teleport", name: "Aether Blink", cost: 20, icon: Sparkles, color: "text-pink-400" },
                { id: "summon", name: "Conjure Pawn", cost: 15, icon: Shield, color: "text-emerald-400" },
              ].map((spell) => {
                const isSelected = activeSpellMode === spell.id;
                const canAfford = playerMana >= spell.cost;
                const IconComp = spell.icon;

                return (
                  <button
                    key={spell.id}
                    disabled={isAiThinking || showGameOverScreen}
                    onClick={() => {
                      if (isSelected) {
                        setActiveSpellMode(null);
                        setSpellTargetPiece(null);
                        setDialogText("Cleared active spell mode.");
                        return;
                      }
                      if (!canAfford) {
                        sfx.playError();
                        setDialogText(`INSUFFICIENT MANA! This spell costs ${spell.cost} MP, you only have ${playerMana} MP.`);
                        return;
                      }
                      
                      // Activate spell
                      setActiveSpellMode(spell.id as any);
                      setSpellTargetPiece(null);
                      sfx.playMove();

                      if (spell.id === "fireball") {
                        setDialogText("🔥 PYROMANCY ACTIVATED! Click any enemy piece (not the King) to incinerate it instantly!");
                      } else if (spell.id === "freeze") {
                        setDialogText("❄️ CRYOMANCY ACTIVATED! Click any enemy piece to freeze it in stasis for 2 turns.");
                      } else if (spell.id === "teleport") {
                        setDialogText("🌀 PHASE INTERFERENCE ACTIVATED! Step 1: click one of your own units to teleport.");
                      } else if (spell.id === "summon") {
                        setDialogText("⚡ CONJURATION ACTIVATED! Click an empty square on your half of the board to materialise a Pawn.");
                      }
                    }}
                    className={`flex flex-col items-center justify-between p-1.5 border-b-4 border-r-4 border-black bg-[#252525] rounded-none cursor-pointer transition-all ${
                      isSelected ? "border-cyan-400 border-t border-l bg-cyan-950/30 scale-95" : ""
                    } ${!canAfford ? "opacity-40 cursor-not-allowed" : "hover:border-white"} relative group`}
                  >
                    <IconComp className={`w-5 h-5 ${spell.color} group-hover:scale-110 transition-transform`} />
                    <span className="text-[9px] font-bold text-white tracking-tight mt-1">{spell.name}</span>
                    <span className="text-[8px] font-press-start font-bold text-gray-400 leading-none mt-1">
                      {spell.cost}<span className="text-cyan-300">M</span>
                    </span>
                    
                    {/* Tiny active blinker dot */}
                    {isSelected && (
                      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Cancel casting controls if in casting mode */}
            {activeSpellMode && (
              <div className="flex items-center justify-between bg-cyan-950/45 p-1 px-2.5 border border-cyan-800/80 animate-pulse">
                <span className="text-[9px] text-cyan-300 font-mono tracking-wider">
                  CASTING {activeSpellMode.toUpperCase()}...
                </span>
                <Button
                  onClick={() => {
                    setActiveSpellMode(null);
                    setSpellTargetPiece(null);
                    sfx.playMove();
                    setDialogText("Spell casting cancelled. Standard chess instructions resumed.");
                  }}
                  size="sm"
                  className="bg-red-600 hover:bg-red-500 border border-black text-white font-bold h-5 px-2 rounded-none text-[8.5px] cursor-pointer"
                >
                  Cancel Spell
                </Button>
              </div>
            )}
          </div>

          {/* Hint explanation diagnostic readout box if active */}
          {settings.useHints && (
            <div className="w-full max-w-[500px]">
              <div className="bg-[#2a2a2a] border-4 border-[#ffcc00] p-3 flex justify-between items-center relative overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#ffcc00] animate-pulse" />
                  <div className="text-xs font-bold text-[#ffcc00]">
                    {hintState && !hintState.loading ? (
                      <span>RECOMMENDATION: <span className="font-press-start text-[9px] text-white">[{hintState.san}]</span></span>
                    ) : (
                      <span>CHESS SAGE HINTS: READY</span>
                    )}
                  </div>
                </div>
                <Button
                  onClick={handleRequestHint}
                  disabled={isAiThinking || showGameOverScreen}
                  size="sm"
                  className="bg-[#ffcc00] hover:bg-[#ffe066] text-black font-bold border border-black rounded-none text-[9px] h-7 cursor-pointer tracking-wider uppercase active:translate-y-[1px] active:translate-x-[1px]"
                >
                  {hintState?.loading ? "Consulting..." : "Consult Sage"}
                </Button>
              </div>
              {hintState && !hintState.loading && (
                <div className="bg-black border-x-4 border-b-4 border-[#ffcc00] p-2.5 text-[10px] text-[#ffcc00] leading-relaxed italic shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  🔮 {hintState.explanation}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Side: Control systems and records (Col span 5) */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Dynamic dialogue dialog NPC box */}
          <RetroDialogBox
            speaker={dialogSpeaker}
            text={dialogText}
            thought={dialogThought}
            isThinking={isAiThinking}
          />

          {/* Settings Control Panel overlay */}
          <GemmaSettings
            settings={settings}
            onChange={handleSettingsChange}
            isAiThinking={isAiThinking}
            onResetMoves={handleResetGame}
          />

          {/* Active PGN sheet / PGN backup memory */}
          <ChessHistoryLog
            history={history}
            isAiThinking={isAiThinking}
            onCopyFen={() => {
              navigator.clipboard.writeText(fen);
              setDialogSpeaker("system");
              setDialogText(`FEN string values copied to clipboard memory buffer!`);
              sfx.playMove();
            }}
            onUndo={handleUndoMove}
            canUndo={history.length >= 2}
            currentFen={fen}
          />
        </section>

      </main>

      {/* Retro Footnote section */}
      <footer className="bg-slate-950 py-4 px-6 border-t-4 border-slate-900 mt-auto z-10">
        <div className="max-w-7xl w-full mx-auto flex flex-col md:flex-row items-center justify-between text-[10px] text-slate-500 tracking-widest font-mono">
          <span>COSMIC ARCADE CORP © 2026 - ALL REGISTERS SECURED</span>
          <div className="flex gap-4 mt-2 md:mt-0 font-bold">
            <span className="text-cyan-600">MODEL: GEMMA-3-IT</span>
            <span className="text-pink-600">SPEED: 12.5 MHZ</span>
            <span className="text-yellow-600">AUDIO: PSG SINT-CHIP</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
