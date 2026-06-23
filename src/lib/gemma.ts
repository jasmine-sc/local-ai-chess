import { ModelOption } from "@/src/types";

interface GemmaResponse {
  move: string;
  comment: string;
  thought: string;
}

/**
 * Fetch list of loaded models from LM Studio / Ollama v1 models endpoint
 */
export async function fetchLocalModels(endpoint: string): Promise<ModelOption[]> {
  const cleanEndpoint = endpoint.replace(/\/$/, "");
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${cleanEndpoint}/models`, {
      method: "GET",
      headers: {
        "Accept": "application/json",
      },
      signal: controller.signal,
    });
    clearTimeout(id);
    
    if (!res.ok) {
      throw new Error(`Failed to fetch models: status ${res.status}`);
    }
    
    const data = await res.json();
    return data.data || [];
  } catch (err) {
    clearTimeout(id);
    console.warn("Could not connect to local model server models endpoint:", err);
    throw err;
  }
}

/**
 * Clean up extra text around JSON response
 */
function cleanJsonOutput(text: string): string {
  // Find standard JSON start and end
  const firstCurly = text.indexOf("{");
  const lastCurly = text.lastIndexOf("}");
  if (firstCurly !== -1 && lastCurly !== -1 && lastCurly > firstCurly) {
    return text.substring(firstCurly, lastCurly + 1);
  }
  return text;
}

/**
 * Request opponents move from Gemma 3 via LM Studio
 */
export async function getGemmaMove(
  endpoint: string,
  modelName: string,
  fen: string,
  legalMoves: string[],
  historySAN: string[],
  difficulty: "easy" | "medium" | "hard"
): Promise<GemmaResponse> {
  const cleanEndpoint = endpoint.replace(/\/$/, "");
  
  const moveHistoryStr = historySAN.length > 0 
    ? historySAN.join(", ") 
    : "No moves made yet";

  const systemInstructions = `You are "GEMMA-3 Chess Wizard", a classic 8-bit retro arcade opponent.
You are playing a game of chess against the user. Your color is Black.
Current chess state (FEN): "${fen}"
Move history: "${moveHistoryStr}"
List of fully valid legal moves for you in this position: ${JSON.stringify(legalMoves)}

Your personality:
- Classic retro RPG dialog (like a snarky retro game magician, NES villain, or pixel wizard).
- Keep text extremely short (1 sentence, strictly under 15 words) because of retro display constraints!

Difficulty level of your play: ${difficulty.toUpperCase()}.
- EASY: Play slightly suboptimal moves but keep up the fun vibe.
- MEDIUM: Pick solid positional moves.
- HARD: Play strategically and aggressively for checkmate.

CRITICAL: You MUST respond in a strict RAW JSON format. Do not write any markdown codeblocks or surrounding conversational text outside the JSON.
Your JSON must match this schema exactly:
{
  "move": "WRITE_SELECTED_MOVE_HERE",
  "thought": "Your tactical review of this move.",
  "comment": "An 8-bit RPG dialog comment you shout to the player!"
}

The selected "move" MUST be chosen EXACTLY from the list of provided legal moves: ${JSON.stringify(legalMoves)}.
Do not output anything else. Only output the JSON object.`;

  try {
    const res = await fetch(`${cleanEndpoint}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelName || "gemma-3-4b-it",
        messages: [
          { role: "system", content: systemInstructions },
          { role: "user", content: `Review the board state and history. Pick one move from: ${JSON.stringify(legalMoves)} and output the retro response.` }
        ],
        temperature: difficulty === "easy" ? 0.8 : difficulty === "medium" ? 0.4 : 0.1,
        max_tokens: 180,
      }),
    });

    if (!res.ok) {
      throw new Error(`LM Studio HTTP error: ${res.status}`);
    }

    const data = await res.json();
    const rawContent = data.choices?.[0]?.message?.content || "";
    
    // Attempt parse
    try {
      const jsonText = cleanJsonOutput(rawContent);
      const parsed = JSON.parse(jsonText);
      
      // Ensure the move is legally listed
      const selectedMove = parsed.move ? parsed.move.trim() : "";
      
      // If selected move is in legalMoves, return it. Otherwise, match closest
      if (legalMoves.includes(selectedMove)) {
        return {
          move: selectedMove,
          comment: parsed.comment || "Flee before my mighty 8-bit structures!",
          thought: parsed.thought || "Picked a standard legal move.",
        };
      }
      
      // If model returned something similar but slightly off-case
      const foundMove = legalMoves.find(m => m.toLowerCase() === selectedMove.toLowerCase());
      if (foundMove) {
        return {
          move: foundMove,
          comment: parsed.comment || "Take that, brave mortal!",
          thought: parsed.thought || "Case correction applied.",
        };
      }
    } catch (e) {
      console.warn("Could not parse JSON response from Gemma. Attempting regex extract.", rawContent);
    }

    // Backup regex parser for raw answers from Gemma
    for (const move of legalMoves) {
      // Look for the move within double quotes or standalone word bounds
      const escapedMove = move.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regexQuote = new RegExp(`"move"\\s*:\\s*"${escapedMove}"`, "i");
      const regexStandalone = new RegExp(`\\b${escapedMove}\\b`);
      
      if (regexQuote.test(rawContent) || regexStandalone.test(rawContent)) {
        return {
          move: move,
          comment: "Bzzzt! My processor surged, but I shall make my move!",
          thought: "Extracted via regex from raw model content.",
        };
      }
    }

    // Default to first legal move if all parses fail
    return {
      move: legalMoves[0],
      comment: "My retro core is charging... Behold!",
      thought: "Parsing failed, fell back to default legal move.",
    };

  } catch (err) {
    console.warn("Gemma connection error, falling back:", err);
    throw err;
  }
}

/**
 * Request hint from Gemma 3 via LM Studio
 */
export async function getGemmaHint(
  endpoint: string,
  modelName: string,
  fen: string,
  legalMoves: string[],
  historySAN: string[]
): Promise<{ move: string; explanation: string }> {
  const cleanEndpoint = endpoint.replace(/\/$/, "");
  
  const moveHistoryStr = historySAN.length > 0 
    ? historySAN.join(", ") 
    : "No moves made yet";

  const systemInstructions = `You are "Gemma Chess Mentor", a helpful, sage 8-bit retro gaming guide (like a friendly wizard tutorial NPC).
The player wants a hint for their next move (as WHITE).
Current board FEN: "${fen}"
Move history: "${moveHistoryStr}"
Valid legal moves for White in this position: ${JSON.stringify(legalMoves)}

Your job:
- Analyze the options and recommend the strategic BEST move from the legal move list: ${JSON.stringify(legalMoves)}.
- Provide a short and sweet 8-bit thematic tutorial tip (strictly under 15 words).

CRITICAL: Respond ONLY in RAW JSON format matches this schema:
{
  "move": "THE_RECOMMENDED_MOVE_EXACTLY_FROM_LIST",
  "explanation": "Brief tutorial wizard wisdom advice."
}`;

  try {
    const res = await fetch(`${cleanEndpoint}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelName || "gemma-3-4b-it",
        messages: [
          { role: "system", content: systemInstructions },
          { role: "user", content: "Suggest White's best move and explain in retro-wizard speech." }
        ],
        temperature: 0.2,
        max_tokens: 150,
      }),
    });

    if (!res.ok) {
      throw new Error(`LM Studio HTTP error: ${res.status}`);
    }

    const data = await res.json();
    const rawContent = data.choices?.[0]?.message?.content || "";
    
    try {
      const jsonText = cleanJsonOutput(rawContent);
      const parsed = JSON.parse(jsonText);
      const recMove = parsed.move ? parsed.move.trim() : "";
      
      if (legalMoves.includes(recMove)) {
        return {
          move: recMove,
          explanation: parsed.explanation || "A wise decision unfolds.",
        };
      }
      
      const foundMove = legalMoves.find(m => m.toLowerCase() === recMove.toLowerCase());
      if (foundMove) {
        return {
          move: foundMove,
          explanation: parsed.explanation || "This move shines with gold potential.",
        };
      }
    } catch (e) {
      console.warn("Could not parse JSON for Hint, falling back to regex.");
    }

    // Fallback regex
    for (const move of legalMoves) {
      if (rawContent.includes(move)) {
        return {
          move,
          explanation: "Use your magic logic to slide across the checkerboard!",
        };
      }
    }

    return {
      move: legalMoves[0],
      explanation: "A secure advance will protect your castle core. Charge ahead!",
    };
  } catch (err) {
    console.warn("Gemma Hint connection error:", err);
    throw err;
  }
}

/**
 * Built-in local chess engine fallback that executes instantly.
 * This guarantees the user is never locked out and can still play the game
 * even if they haven't powered on their LM Studio instance.
 */
export function getLocalFallbackMove(legalMoves: string[], fen: string): GemmaResponse {
  // Try to find captures first (simple capture heuristic which makes fallback play look slightly smart!)
  // In chess.js SAN, capture moves contain x (e.g., Nxd5, Bxf3, exf6)
  const captureMoves = legalMoves.filter(m => m.includes("x"));
  
  // Also look for checks or promotions for excitement
  const checkMoves = legalMoves.filter(m => m.includes("+") || m.includes("#"));
  
  let selectedMove = "";
  let thought = "";
  let comment = "";

  if (checkMoves.length > 0 && Math.random() > 0.4) {
    selectedMove = checkMoves[Math.floor(Math.random() * checkMoves.length)];
    thought = "Local sub-routine detects check path. Forcing pressure.";
    comment = "SHIELD ACTIVE! Face the power of my electric checkbeam!";
  } else if (captureMoves.length > 0 && Math.random() > 0.3) {
    selectedMove = captureMoves[Math.floor(Math.random() * captureMoves.length)];
    thought = "Local sub-routine calculated matter liquidation move.";
    comment = "CRUNCH! Your digital resource is now deleted from processing!";
  } else {
    // Normal random fallback
    selectedMove = legalMoves[Math.floor(Math.random() * legalMoves.length)];
    thought = "Standard low-frequency mechanical calculation selected.";
    comment = "Calculating next move... Local processors are humming.";
  }

  return {
    move: selectedMove,
    comment,
    thought,
  };
}
