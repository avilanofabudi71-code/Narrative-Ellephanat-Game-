import React from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Cloud,
  FileBarChart2,
  Lock,
  LogIn,
  LogOut,
  Play,
  RotateCcw,
  Star,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { LEVEL_CONFIGS } from '../data/questions';
import { FirebaseAuthState } from '../services/firestoreSync';
import { GameProgress, LevelId } from '../types/game';
import { soundEngine } from '../utils/audio';

interface LevelSelectProps {
  progress: GameProgress;
  authState: FirebaseAuthState;
  cloudSyncing: boolean;
  onSelectLevel: (levelId: LevelId) => void;
  onOpenStudyGuide: (levelId: LevelId) => void;
  onOpenReport: () => void;
  onOpenCollector: () => void;
  onSwitchStudent: () => void;
  onBackToTitle: () => void;
  onRestartAll: () => void;
}

export const LevelSelect: React.FC<LevelSelectProps> = ({
  progress,
  authState,
  cloudSyncing,
  onSelectLevel,
  onOpenStudyGuide,
  onOpenReport,
  onOpenCollector,
  onSwitchStudent,
  onBackToTitle,
  onRestartAll,
}) => {
  const levelIds: LevelId[] = [1, 2, 3, 4];
  const totalScore = levelIds.reduce((sum, id) => sum + progress.levels[id].score, 0);
  const totalStars = levelIds.filter((id) => progress.levels[id].starEarned).length;
  const completedCount = levelIds.filter((id) => progress.levels[id].completed).length;

  return (
    <div className="min-h-screen w-full overflow-y-auto bg-[#F6F8F5] text-[#17231C]">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBackToTitle();
            }}
            className="font-display text-lg font-bold text-emerald-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            The Elephant's Adventure
          </button>

          <div className="hidden md:flex items-center gap-4 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">
              {progress.profile?.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>{progress.profile?.studentClass}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num font-semibold text-emerald-800">
              {totalScore} / 800 pts
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {authState.user ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  void authState.signOut();
                }}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                title={authState.user.email ?? 'Signed in'}
              >
                <Cloud className="h-3.5 w-3.5 text-emerald-700" />
                {cloudSyncing ? 'Syncing...' : 'Cloud Synced'}
                <LogOut className="h-3.5 w-3.5 text-slate-500 ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={authState.signingIn || !authState.authReady}
                onClick={() => {
                  soundEngine.playClick();
                  void authState.signIn();
                }}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 text-emerald-700" />
                {authState.signingIn ? 'Signing in...' : 'Sync Cloud'}
              </button>
            )}
            {authState.isTeacher && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenCollector();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="h-4 w-4 text-emerald-700" />
                Collect Scores
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenReport();
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileBarChart2 className="h-4 w-4" />
              Final Report
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        {/* Student Progress Summary Strip */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Student Dashboard · Dasbor Siswa
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                Welcome, {progress.profile?.name}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                {progress.profile?.studentClass} — Score at least 120 points (60%) in each level to unlock the next world.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenStudyGuide(progress.lastPlayedLevel);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-emerald-700" />
                Study Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSwitchStudent();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-900 hover:bg-sky-100 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                Next Student
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onRestartAll();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Progress
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Score</p>
              <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                {totalScore} <span className="text-sm font-normal text-slate-500">/ 800</span>
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Stars Earned</p>
              <p className="font-mono-num text-2xl font-bold text-amber-600 mt-1 flex items-center gap-1.5">
                <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                {totalStars} / 4
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Levels Passed</p>
              <p className="font-mono-num text-2xl font-bold text-emerald-700 mt-1">
                {completedCount} / 4
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Friendship Trophy</p>
              <p className="text-base font-bold text-slate-900 mt-1.5 flex items-center gap-1.5">
                <Trophy
                  className={`h-5 w-5 ${
                    progress.friendshipTrophy ? 'text-amber-500' : 'text-slate-300'
                  }`}
                />
                {progress.friendshipTrophy ? 'Unlocked' : 'Complete Level 4'}
              </p>
            </div>
          </div>
        </section>

        {/* Four Levels Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {levelIds.map((id) => {
            const cfg = LEVEL_CONFIGS[id];
            const lp = progress.levels[id];
            const answered = lp.answeredIds.length;
            const pct = Math.round((lp.score / 200) * 100);

            return (
              <div
                key={id}
                className={`rounded-2xl border bg-white p-6 shadow-sm flex flex-col justify-between transition-colors ${
                  lp.unlocked ? 'border-slate-200' : 'border-slate-200 opacity-85 bg-slate-50/70'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-emerald-800">
                        {cfg.focus}
                      </p>
                      <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                        {cfg.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {cfg.indonesianSubtitle}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {lp.starEarned ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                          {cfg.rewardName}
                        </span>
                      ) : lp.unlocked ? (
                        <span className="text-xs font-medium text-emerald-700">
                          Open
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                          <Lock className="h-3.5 w-3.5" />
                          Locked
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {cfg.description}
                  </p>

                  {/* Progress Bar & Metrics */}
                  <div className="pt-2 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="font-mono-num">
                        Questions: {answered} / 20
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900">
                        Score: {lp.score} / 200 ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full transition-all ${
                          lp.completed ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, (answered / 20) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenStudyGuide(id);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-800 cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4" />
                    Study Material
                  </button>

                  {lp.unlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onSelectLevel(id);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                    >
                      {lp.completed ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Explore / Replay
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          Enter 3D World
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <Award className="h-4 w-4" />
                      Score ≥ 120 pts in Level {id - 1} to unlock
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
};
