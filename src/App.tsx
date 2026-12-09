import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Star, Trophy } from 'lucide-react';
import { ChallengeModal } from './components/ChallengeModal';
import { FinalReport } from './components/FinalReport';
import { GameHUD } from './components/GameHUD';
import { HowToPlayModal, ObjectivesModal, TeacherGuideModal } from './components/InfoModals';
import { LevelSelect } from './components/LevelSelect';
import { StudyGuideModal } from './components/StudyGuideModal';
import { TeacherCollectorScreen } from './components/TeacherCollectorScreen';
import { TitleScreen } from './components/TitleScreen';
import { LEVEL_CONFIGS, QUESTION_BANK } from './data/questions';
import { ElephantWorldScene } from './three/ElephantWorldScene';
import { AnswerRecord, GameProgress, LevelId, StudentProfile } from './types/game';
import { soundEngine } from './utils/audio';
import {
  buildStudentSubmission,
  clearProgress,
  createInitialProgress,
  loadProgress,
  saveProgress,
  upsertStudentToRoster,
} from './utils/storage';

type ScreenView = 'title' | 'map' | 'playing' | 'report' | 'collector';

export default function App() {
  const [progress, setProgress] = useState<GameProgress>(() => loadProgress());
  const [view, setView] = useState<ScreenView>('title');
  const [collectorReturnView, setCollectorReturnView] = useState<Exclude<ScreenView, 'collector'>>('title');
  const [activeLevel, setActiveLevel] = useState<LevelId>(() => progress.lastPlayedLevel || 1);

  // Modals & 3D state
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showObjectives, setShowObjectives] = useState(false);
  const [showTeacherGuide, setShowTeacherGuide] = useState(false);
  const [studyGuideLevel, setStudyGuideLevel] = useState<LevelId | null>(null);
  const [activeStationIndex, setActiveStationIndex] = useState<number | null>(null);
  const [nearestStationIndex, setNearestStationIndex] = useState<number | null>(null);
  const [unlockToast, setUnlockToast] = useState<{ title: string; subtitle: string } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [sceneLoading, setSceneLoading] = useState(false);

  // Audio UI state
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [volume, setVolume] = useState(0.6);

  // Three.js container & instance refs
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ElephantWorldScene | null>(null);

  // Persist progress changes & automatically sync to Teacher Roster
  useEffect(() => {
    saveProgress(progress);
    const sub = buildStudentSubmission(progress);
    if (sub) {
      upsertStudentToRoster(sub);
    }
  }, [progress]);

  // Compute completed stations for current active level
  const completedStationsForActive = useMemo(() => {
    const levelQs = QUESTION_BANK.filter((q) => q.level === activeLevel);
    const records = progress.levels[activeLevel].records;
    const cfg = LEVEL_CONFIGS[activeLevel];
    return cfg.stations
      .filter((st) => {
        const stQs = levelQs.filter((q) => q.stationIndex === st.index);
        return stQs.length > 0 && stQs.every((q) => Boolean(records[q.id]));
      })
      .map((st) => st.index);
  }, [activeLevel, progress.levels]);

  const completedStationsRef = useRef<number[]>(completedStationsForActive);
  completedStationsRef.current = completedStationsForActive;

  // Keep Three.js station beacons synced without recreating scene
  useEffect(() => {
    sceneRef.current?.updateCompletedStations(completedStationsForActive);
  }, [completedStationsForActive]);

  // Pause 3D movement when a modal is open
  useEffect(() => {
    const modalOpen = activeStationIndex !== null || studyGuideLevel !== null;
    sceneRef.current?.setPaused(modalOpen);
  }, [activeStationIndex, studyGuideLevel]);

  // Mount & dispose Three.js scene cleanly only when entering/exiting 'playing' view
  useEffect(() => {
    if (view !== 'playing' || !canvasMountRef.current) return;

    let cancelled = false;
    setSceneLoading(true);
    setWebglError(null);

    // Defer WebGL initialization by 1 animation frame so UI paints immediately on laptops
    const initTimer = window.requestAnimationFrame(() => {
      if (cancelled || !canvasMountRef.current) return;
      try {
        const engine = new ElephantWorldScene(canvasMountRef.current, {
          onNearestStationChange: (idx) => setNearestStationIndex(idx),
          onStationSelect: (idx) => {
            soundEngine.playClick();
            setActiveStationIndex(idx);
          },
          onStepSound: () => soundEngine.playStep(),
          onJumpSound: () => soundEngine.playJump(),
          onFirstFrame: () => setSceneLoading(false),
        });
        sceneRef.current = engine;
        engine.loadLevel(activeLevel, completedStationsRef.current);
      } catch {
        setSceneLoading(false);
        setWebglError(
          '3D graphics (WebGL) could not start in this browser. Please enable hardware acceleration or use Chrome/Edge/Firefox.'
        );
      }
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(initTimer);
      sceneRef.current?.dispose();
      sceneRef.current = null;
      setSceneLoading(false);
    };
  }, [view]);

  // Switch levels cleanly without recreating WebGL context
  useEffect(() => {
    if (view === 'playing' && sceneRef.current) {
      sceneRef.current.loadLevel(activeLevel, completedStationsRef.current);
    }
  }, [activeLevel, view]);

  const handleEnterMapWithProfile = (profile: StudentProfile) => {
    setProgress((prev) => ({
      ...prev,
      profile,
    }));
    setView('map');
  };

  const handleQuickStart3D = (profile: StudentProfile, levelId: LevelId) => {
    setProgress((prev) => ({
      ...prev,
      profile,
      lastPlayedLevel: levelId,
    }));
    setActiveLevel(levelId);
    setActiveStationIndex(null);
    setNearestStationIndex(null);
    setView('playing');
  };

  const handleEnterLevel = (levelId: LevelId) => {
    setActiveLevel(levelId);
    setActiveStationIndex(null);
    setNearestStationIndex(null);
    setProgress((prev) => ({ ...prev, lastPlayedLevel: levelId }));
    setView('playing');
  };

  const handleRecordAnswer = useCallback((record: AnswerRecord) => {
    if (record.isCorrect) {
      sceneRef.current?.triggerCelebration('celebrate');
    } else {
      sceneRef.current?.triggerCelebration('sad');
    }

    setProgress((prev) => {
      const lvl = prev.levels[record.level];
      if (lvl.records[record.questionId]) return prev;

      const nextRecords = { ...lvl.records, [record.questionId]: record };
      const allRecords = Object.values(nextRecords);
      const correctCount = allRecords.filter((r) => r.isCorrect).length;
      const incorrectCount = allRecords.filter((r) => !r.isCorrect).length;
      const score = correctCount * 10;
      const cfg = LEVEL_CONFIGS[record.level];
      const passed = score >= cfg.passScore;

      const nextLevels = {
        ...prev.levels,
        [record.level]: {
          ...lvl,
          records: nextRecords,
          answeredIds: Object.keys(nextRecords),
          correctCount,
          incorrectCount,
          score,
          completed: passed || lvl.completed,
          starEarned: passed || lvl.starEarned,
        },
      };

      let newlyUnlockedTitle: string | null = null;
      if (passed && record.level < 4) {
        const nextId = (record.level + 1) as LevelId;
        if (!nextLevels[nextId].unlocked) {
          nextLevels[nextId] = { ...nextLevels[nextId], unlocked: true };
          newlyUnlockedTitle = LEVEL_CONFIGS[nextId].title;
        }
      }

      const earnedTrophy = prev.friendshipTrophy || (record.level === 4 && passed);

      if (passed && !lvl.starEarned) {
        soundEngine.playStar();
        if (record.level === 2) soundEngine.playGateUnlock();
        setUnlockToast({
          title: `${cfg.rewardName} Earned!`,
          subtitle: newlyUnlockedTitle
            ? `${newlyUnlockedTitle} is now unlocked!`
            : record.level === 4
            ? 'You unlocked the Friendship Trophy!'
            : 'Great job! Keep exploring or finish remaining questions.',
        });
      }

      return {
        ...prev,
        levels: nextLevels,
        friendshipTrophy: earnedTrophy,
      };
    });
  }, []);

  const handleOpenCollector = (from: Exclude<ScreenView, 'collector'>) => {
    setCollectorReturnView(from);
    setView('collector');
  };

  const handleSwitchStudent = () => {
    const sub = buildStudentSubmission(progress);
    if (sub) {
      upsertStudentToRoster(sub);
    }
    clearProgress();
    const fresh = createInitialProgress(null);
    setProgress(fresh);
    setActiveLevel(1);
    setActiveStationIndex(null);
    setUnlockToast(null);
    setView('title');
  };

  const handleRestartAll = () => {
    const profile = progress.profile;
    clearProgress();
    const fresh = createInitialProgress(profile);
    setProgress(fresh);
    setActiveLevel(1);
    setActiveStationIndex(null);
    setUnlockToast(null);
    setView('map');
  };

  const activeStationMeta = useMemo(() => {
    if (activeStationIndex === null) return null;
    return LEVEL_CONFIGS[activeLevel].stations.find((s) => s.index === activeStationIndex) ?? null;
  }, [activeLevel, activeStationIndex]);

  const activeStationQuestions = useMemo(() => {
    if (activeStationIndex === null) return [];
    return QUESTION_BANK.filter(
      (q) => q.level === activeLevel && q.stationIndex === activeStationIndex
    );
  }, [activeLevel, activeStationIndex]);

  return (
    <div
      className={
        view === 'playing'
          ? 'relative h-screen w-screen overflow-hidden'
          : 'relative min-h-screen w-full overflow-x-hidden'
      }
    >
      {view === 'title' && (
        <TitleScreen
          existingProgress={progress}
          onEnterMapWithProfile={handleEnterMapWithProfile}
          onQuickStart3D={handleQuickStart3D}
          onOpenHowToPlay={() => setShowHowToPlay(true)}
          onOpenObjectives={() => setShowObjectives(true)}
          onOpenTeacherGuide={() => setShowTeacherGuide(true)}
          onOpenCollector={() => handleOpenCollector('title')}
        />
      )}

      {view === 'map' && (
        <LevelSelect
          progress={progress}
          onSelectLevel={handleEnterLevel}
          onOpenStudyGuide={(lvl) => setStudyGuideLevel(lvl)}
          onOpenReport={() => setView('report')}
          onOpenCollector={() => handleOpenCollector('map')}
          onSwitchStudent={handleSwitchStudent}
          onBackToTitle={() => setView('title')}
          onRestartAll={handleRestartAll}
        />
      )}

      {view === 'report' && (
        <FinalReport
          progress={progress}
          onReplayLevel={handleEnterLevel}
          onRestartAll={handleRestartAll}
          onBackToMap={() => setView('map')}
          onOpenCollector={() => handleOpenCollector('report')}
          onSwitchStudent={handleSwitchStudent}
        />
      )}

      {view === 'collector' && (
        <TeacherCollectorScreen onBack={() => setView(collectorReturnView)} />
      )}

      {view === 'playing' && (
        <>
          {/* Dedicated isolated WebGL canvas mount */}
          <div
            ref={canvasMountRef}
            className="fixed inset-0 z-0 h-full w-full bg-[#cbe8f4]"
          />

          {sceneLoading && !webglError && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#cbe8f4]/90 p-6">
              <div className="rounded-2xl border border-slate-200 bg-white px-7 py-5 text-center shadow-lg space-y-2">
                <p className="font-display text-lg font-bold text-emerald-900">
                  Preparing 3D World...
                </p>
                <p className="text-xs text-slate-600">
                  {LEVEL_CONFIGS[activeLevel].title}
                </p>
              </div>
            </div>
          )}

          {webglError && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/80 p-6">
              <div className="max-w-md rounded-2xl bg-white p-6 text-center space-y-4">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  3D View Unavailable
                </h2>
                <p className="text-sm text-slate-600">{webglError}</p>
                <button
                  type="button"
                  onClick={() => setView('map')}
                  className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Return to Level Map
                </button>
              </div>
            </div>
          )}

          {/* Non-intrusive 3D HUD */}
          <GameHUD
            levelId={activeLevel}
            progress={progress}
            nearestStationIndex={nearestStationIndex}
            completedStations={completedStationsForActive}
            muted={muted}
            bgmOn={bgmOn}
            volume={volume}
            onToggleMute={() => {
              const next = !muted;
              setMuted(next);
              soundEngine.setMuted(next);
            }}
            onToggleBgm={() => {
              const next = !bgmOn;
              setBgmOn(next);
              soundEngine.toggleBgm(next);
            }}
            onVolumeChange={(val) => {
              setVolume(val);
              if (val > 0 && muted) {
                setMuted(false);
                soundEngine.setMuted(false);
              }
              soundEngine.setVolume(val);
            }}
            onInteractStation={(idx) => setActiveStationIndex(idx)}
            onWalkToStation={(idx) => sceneRef.current?.walkToStation(idx)}
            onOpenStudyGuide={() => setStudyGuideLevel(activeLevel)}
            onResetCamera={() => sceneRef.current?.resetCamera()}
            onBackToMap={() => {
              setActiveStationIndex(null);
              setView('map');
            }}
            onTouchMove={(x, y) => sceneRef.current?.setJoystickInput(x, y)}
            onJump={() => sceneRef.current?.triggerJump()}
          />

          {/* Star / Level Unlock Celebration Toast */}
          {unlockToast && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 w-[90vw] max-w-md rounded-2xl border border-amber-300 bg-white p-4 shadow-xl flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                  {activeLevel === 4 ? (
                    <Trophy className="h-6 w-6" />
                  ) : (
                    <Star className="h-6 w-6 fill-amber-400" />
                  )}
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    {unlockToast.title}
                  </p>
                  <p className="text-xs text-slate-600">{unlockToast.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeLevel < 4 && progress.levels[(activeLevel + 1) as LevelId].unlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockToast(null);
                      handleEnterLevel((activeLevel + 1) as LevelId);
                    }}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    Next Level
                  </button>
                ) : activeLevel === 4 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockToast(null);
                      setActiveStationIndex(null);
                      setView('report');
                    }}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    View Report
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setUnlockToast(null)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  OK
                </button>
              </div>
            </div>
          )}

          {/* Active Station Challenge Modal */}
          {activeStationMeta && activeStationQuestions.length > 0 && (
            <ChallengeModal
              station={activeStationMeta}
              questions={activeStationQuestions}
              existingRecords={progress.levels[activeLevel].records}
              onRecordAnswer={handleRecordAnswer}
              onClose={() => setActiveStationIndex(null)}
            />
          )}
        </>
      )}

      {/* Global Helper Modals */}
      {showHowToPlay && <HowToPlayModal onClose={() => setShowHowToPlay(false)} />}
      {showObjectives && <ObjectivesModal onClose={() => setShowObjectives(false)} />}
      {showTeacherGuide && (
        <TeacherGuideModal onClose={() => setShowTeacherGuide(false)} />
      )}
      {studyGuideLevel !== null && (
        <StudyGuideModal
          initialLevel={studyGuideLevel}
          onClose={() => setStudyGuideLevel(null)}
        />
      )}
    </div>
  );
}
