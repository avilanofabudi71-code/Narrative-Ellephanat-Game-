import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  MapPin,
  Music,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LEVEL_CONFIGS } from '../data/questions';
import { GameProgress, LevelId } from '../types/game';
import { soundEngine } from '../utils/audio';

interface GameHUDProps {
  levelId: LevelId;
  progress: GameProgress;
  nearestStationIndex: number | null;
  completedStations: number[];
  muted: boolean;
  bgmOn: boolean;
  volume: number;
  onToggleMute: () => void;
  onToggleBgm: () => void;
  onVolumeChange: (val: number) => void;
  onInteractStation: (stationIndex: number) => void;
  onWalkToStation: (stationIndex: number) => void;
  onOpenStudyGuide: () => void;
  onResetCamera: () => void;
  onBackToMap: () => void;
  onTouchMove: (x: number, y: number) => void;
  onJump: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  levelId,
  progress,
  nearestStationIndex,
  completedStations,
  muted,
  bgmOn,
  volume,
  onToggleMute,
  onToggleBgm,
  onVolumeChange,
  onInteractStation,
  onWalkToStation,
  onOpenStudyGuide,
  onResetCamera,
  onBackToMap,
  onTouchMove,
  onJump,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState(false);

  const cfg = LEVEL_CONFIGS[levelId];
  const lp = progress.levels[levelId];
  const nearestStation =
    nearestStationIndex !== null
      ? cfg.stations.find((s) => s.index === nearestStationIndex) ?? null
      : null;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'KeyH') {
        setDockCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top-Left Minimal Status Card (Zero Viewport Occlusion) */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span className="font-display text-sm font-bold text-slate-900">
              {cfg.title}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num font-semibold text-emerald-800">
              {lp.score} / 200 pts
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {lp.answeredIds.length} / 20 solved
            </span>
            {lp.starEarned && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  Star Earned
                </span>
              </>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Move: WASD / Arrows · Jump: Space · Drag screen to look · Click any glowing ring
          </p>
        </div>

        {/* Minimal Top-Right Exit / Map Button */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBackToMap();
          }}
          className="pointer-events-auto rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Level Map
        </button>
      </div>

      {/* Nearest Station Prompt (Centered cleanly near bottom dock without blocking character) */}
      <div className="flex flex-col items-center gap-2">
        {nearestStation && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onInteractStation(nearestStation.index);
            }}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-md hover:bg-amber-400 transition-transform active:scale-95 cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            Talk to {nearestStation.npcName} — {nearestStation.title} (Press E)
          </button>
        )}

        {/* Touch D-Pad (Visible on mobile or toggled on tablet/desktop) */}
        <div
          className={`w-full items-end justify-between px-2 ${
            showTouchPad ? 'flex' : 'flex md:hidden'
          }`}
        >
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white/90 p-2 shadow-md">
            <div />
            <button
              type="button"
              onPointerDown={() => onTouchMove(0, -1)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              aria-label="Move Forward"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 active:bg-emerald-200 text-slate-800 cursor-pointer"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => onTouchMove(-1, 0)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              aria-label="Move Left"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 active:bg-emerald-200 text-slate-800 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchMove(0, 1)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              aria-label="Move Backward"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 active:bg-emerald-200 text-slate-800 cursor-pointer"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchMove(1, 0)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              aria-label="Move Right"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 active:bg-emerald-200 text-slate-800 cursor-pointer"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onJump()}
            className="pointer-events-auto h-14 w-14 rounded-2xl border border-slate-200 bg-white/95 font-display text-xs font-bold text-emerald-800 shadow-md active:bg-emerald-100 cursor-pointer"
          >
            Jump
          </button>
        </div>

        {/* Collapsible Bottom Control Dock */}
        <div className="pointer-events-auto flex flex-col items-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setDockCollapsed((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show Controls (H)
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide Controls (H)
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="flex max-w-[95vw] flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-lg">
              {/* Station Quick Navigator */}
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                {cfg.stations.map((st) => {
                  const done = completedStations.includes(st.index);
                  const isNear = nearestStationIndex === st.index;
                  return (
                    <button
                      key={st.index}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onWalkToStation(st.index);
                      }}
                      title={`Go to ${st.title}`}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isNear
                          ? 'bg-amber-500 text-slate-950'
                          : done
                          ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>
                        {st.index + 1}. {st.npcName.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:block h-5 w-px bg-slate-200" />

              {/* Tools: Study Guide, Camera, Touch Pad, Audio */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenStudyGuide();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-emerald-700" />
                  Study Guide
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onResetCamera();
                  }}
                  title="Reset camera angle"
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowTouchPad((v) => !v);
                  }}
                  className="hidden md:inline-flex rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {showTouchPad ? 'Hide Pad' : 'Touch Pad'}
                </button>

                <button
                  type="button"
                  onClick={onToggleBgm}
                  title="Toggle gentle background music"
                  className={`rounded-lg border p-1.5 cursor-pointer ${
                    bgmOn
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <Music className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  title={muted ? 'Unmute audio' : 'Mute audio'}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5 text-rose-600" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                  )}
                </button>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  aria-label="Audio volume"
                  className="w-16 accent-emerald-700 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
