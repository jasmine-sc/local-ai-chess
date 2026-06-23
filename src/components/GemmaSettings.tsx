import React, { useState, useEffect } from "react";
import { GameSettings, ModelOption } from "@/src/types";
import { fetchLocalModels } from "@/src/lib/gemma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { sfx } from "@/src/lib/audio";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Volume2, VolumeX, ShieldAlert, Cpu, Palette, RefreshCw } from "lucide-react";

interface SettingsProps {
  settings: GameSettings;
  onChange: (updates: Partial<GameSettings>) => void;
  isAiThinking: boolean;
  onResetMoves: () => void;
}

export const GemmaSettings: React.FC<SettingsProps> = ({
  settings,
  onChange,
  isAiThinking,
  onResetMoves,
}) => {
  const [scannedModels, setScannedModels] = useState<ModelOption[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<"checking" | "connected" | "disconnected">("checking");
  const [scanError, setScanError] = useState<string | null>(null);

  // Auto-scan on load
  useEffect(() => {
    handleScanModels();
  }, [settings.endpointUrl]);

  const handleScanModels = async () => {
    setConnectionStatus("checking");
    setScanError(null);
    try {
      const models = await fetchLocalModels(settings.endpointUrl);
      setScannedModels(models);
      setConnectionStatus("connected");
      
      // Auto-pitch first loaded model if none is selected
      if (models.length > 0 && !models.some((m) => m.id === settings.modelName)) {
        onChange({ modelName: models[0].id });
      } else if (models.length === 0) {
        onChange({ modelName: "gemma-3-4b-it" });
      }
    } catch (err) {
      setConnectionStatus("disconnected");
      setScannedModels([]);
      setScanError("Could not connect to LM Studio server.");
      onChange({ modelName: "gemma-3-4b-it" }); // Retain placeholder default
    }
  };

  const toggleSound = () => {
    const isMuted = sfx.toggleMute();
    onChange({ isSoundOn: !isMuted });
    if (!isMuted) sfx.playMove();
  };

  return (
    <div className="bg-[#2a2a2a] border-4 border-[#444] p-4 font-mono text-[#e0e0e0] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden">
      {/* Decorative arcade accent */}
      <div className="absolute top-0 right-0 left-0 h-1 bg-[#ffcc00]" />
      
      <div className="flex items-center gap-2 mb-4 mt-1 border-b-2 border-[#444] pb-2">
        <Cpu className="text-[#ffcc00] w-5 h-5 animate-pulse-retro" />
        <h2 className="text-sm font-bold tracking-wider uppercase font-press-start text-[#ffcc00]">
          Settings & Tools
        </h2>
      </div>

      <div className="space-y-4 text-xs">
        {/* Endpoint input */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center mb-1">
            <Label className="text-gray-400 uppercase text-[10px] tracking-widest font-bold">
              LM Studio Endpoint Url
            </Label>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2.5 h-2.5 inline-block border border-black ${
                  connectionStatus === "connected"
                    ? "bg-[#00ff00] shadow-[0_0_8px_#00ff00]"
                    : connectionStatus === "disconnected"
                    ? "bg-[#ff4444] shadow-[0_0_8px_#ff4444]"
                    : "bg-[#ffcc00] shadow-[0_0_8px_#ffcc00] animate-pulse"
                }`}
              />
              <span className="text-[9px] uppercase font-bold text-gray-400">
                {connectionStatus === "connected"
                  ? "GEMMA LINK"
                  : connectionStatus === "disconnected"
                  ? "LOCAL FALLBACK"
                  : "LINKING..."}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <Input
              type="text"
              value={settings.endpointUrl}
              onChange={(e) => onChange({ endpointUrl: e.target.value })}
              className="bg-black border-2 border-[#444] text-[#ffcc00] font-mono text-xs focus-visible:ring-[#ffcc00] rounded-none h-8 flex-1"
              placeholder="http://localhost:1234/v1"
            />
            <Button
              onClick={handleScanModels}
              disabled={isAiThinking}
              size="sm"
              className="bg-[#444] hover:bg-[#555] text-white font-bold border-b-2 border-r-2 border-black active:border-0 rounded-none h-8 text-[11px] px-3 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${connectionStatus === "checking" ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {/* Model Selection */}
        <div className="space-y-1.5">
          <Label className="text-gray-400 uppercase text-[10px] tracking-widest font-bold">
            Gemma Model
          </Label>
          {scannedModels.length > 0 ? (
            <Select
              value={settings.modelName}
              onValueChange={(val) => onChange({ modelName: val })}
              disabled={isAiThinking}
            >
              <SelectTrigger className="bg-black border-2 border-[#444] text-[#e0e0e0] font-mono text-xs rounded-none h-8 focus:ring-[#ffcc00]">
                <SelectValue placeholder="Select model..." />
              </SelectTrigger>
              <SelectContent className="bg-[#2a2a2a] border-2 border-[#444] rounded-none text-[#e0e0e0] font-mono">
                {scannedModels.map((model) => (
                  <SelectItem
                    key={model.id}
                    value={model.id}
                    className="hover:bg-black focus:bg-black font-mono text-xs"
                  >
                    {model.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <div className="bg-black border-2 border-[#444] p-2 text-[10px] text-amber-500 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 text-amber-500" />
              <div>
                <span>Offline: Defaults to Gemma 3. Ensure LM Studio is open on port 1234. Fallback is playable!</span>
              </div>
            </div>
          )}
        </div>

        {/* AI Side selector and difficulty */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <Label className="text-gray-400 uppercase text-[10px] tracking-widest font-bold">
              AI Difficulty
            </Label>
            <Select
              value={settings.aiDifficulty}
              onValueChange={(val: any) => onChange({ aiDifficulty: val })}
              disabled={isAiThinking}
            >
              <SelectTrigger className="bg-black border-2 border-[#444] text-[#e0e0e0] font-mono text-xs rounded-none h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#2a2a2a] border-2 border-[#444] rounded-none text-[#e0e0e0] font-mono">
                <SelectItem value="easy" className="hover:bg-black text-xs">
                  EASY (TEMP 0.8)
                </SelectItem>
                <SelectItem value="medium" className="hover:bg-black text-xs">
                  MEDIUM (TEMP 0.4)
                </SelectItem>
                <SelectItem value="hard" className="hover:bg-black text-xs">
                  HARD (TEMP 0.1)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-gray-400 uppercase text-[10px] tracking-widest font-bold">
              AI Color Style
            </Label>
            <Select
              value={settings.aiColor}
              onValueChange={(val: any) => onChange({ aiColor: val })}
              disabled={isAiThinking}
            >
              <SelectTrigger className="bg-black border-2 border-[#444] text-[#e0e0e0] font-mono text-xs rounded-none h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#2a2a2a] border-2 border-[#444] rounded-none text-[#e0e0e0] font-mono">
                <SelectItem value="b" className="hover:bg-black text-xs">
                  AI BLACK (YOU WHITE)
                </SelectItem>
                <SelectItem value="w" className="hover:bg-black text-xs">
                  AI WHITE (YOU BLACK)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Theme select & switches */}
        <div className="border-t border-[#444] pt-3 space-y-3">
          <div className="flex justify-between items-center">
            <Label className="text-gray-300 text-xs flex items-center gap-1.5 uppercase font-bold tracking-wider">
              <Palette className="w-3.5 h-3.5 text-[#ffcc00]" /> Board Palette
            </Label>
            <Select
              value={settings.retroPalette}
              onValueChange={(val: any) => onChange({ retroPalette: val })}
            >
              <SelectTrigger className="bg-black border-2 border-[#444] text-[#e0e0e0] font-mono text-[10px] uppercase rounded-none h-7 w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#2a2a2a] border-2 border-[#444] rounded-none text-[#e0e0e0] font-mono">
                <SelectItem value="retro-nes" className="text-[10px] hover:bg-black">CLASSIC NES</SelectItem>
                <SelectItem value="gameboy" className="text-[10px] hover:bg-black">GAMEBOY DMG</SelectItem>
                <SelectItem value="monochrome" className="text-[10px] hover:bg-black">MONOCHROME</SelectItem>
                <SelectItem value="nebula" className="text-[10px] hover:bg-black">COSMIC NEBULA</SelectItem>
                <SelectItem value="cyberpunk" className="text-[10px] hover:bg-black">CYBERPUNK</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-between items-center">
            <Label className="text-gray-305 text-[11px] uppercase flex items-center gap-2 font-bold tracking-wider">
              {settings.isSoundOn ? (
                <Volume2 className="w-4 h-4 text-[#00ff00]" />
              ) : (
                <VolumeX className="w-4 h-4 text-gray-500" />
              )}
              8-Bit Sound FX
            </Label>
            <Switch
              checked={settings.isSoundOn}
              onCheckedChange={toggleSound}
              className="data-[state=checked]:bg-[#00ff00] data-[state=unchecked]:bg-[#444] border-2 border-black rounded-none h-5 w-9"
            />
          </div>

          <div className="flex justify-between items-center">
            <Label className="text-gray-305 text-[11px] uppercase flex items-center gap-2 font-bold tracking-wider">
              <span className={`w-2.5 h-2.5 inline-block ${settings.useHints ? 'bg-[#ffcc00]' : 'bg-[#444]'} border border-black`} />
              Show Moves Hint
            </Label>
            <Switch
              checked={settings.useHints}
              onCheckedChange={(checked) => onChange({ useHints: checked })}
              className="data-[state=checked]:bg-[#00ff00] data-[state=unchecked]:bg-[#444] border-2 border-black rounded-none h-5 w-9"
            />
          </div>
        </div>

        <div className="pt-2">
          <Button
            onClick={onResetMoves}
            disabled={isAiThinking}
            className="w-full bg-[#444] text-white hover:bg-red-900 hover:text-white font-bold border-b-4 border-r-4 border-black active:border-0 active:translate-y-[2px] active:translate-x-[2px] font-mono text-[10px] tracking-wider uppercase font-press-start hover:shadow-none h-11 cursor-pointer rounded-none"
          >
            Clear Save & Restart
          </Button>
        </div>
      </div>
    </div>
  );
};
