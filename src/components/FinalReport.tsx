import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  LogIn,
  Printer,
  RotateCcw,
  Star,
  Trophy,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { LEVEL_CONFIGS } from '../data/questions';
import { FirebaseAuthState } from '../services/firestoreSync';
import { GameProgress, getMasteryBadge, LevelId } from '../types/game';
import { soundEngine } from '../utils/audio';
import { buildStudentSubmission, upsertStudentToRoster } from '../utils/storage';

interface FinalReportProps {
  progress: GameProgress;
  authState: FirebaseAuthState;
  onSyncToCloud: () => Promise<boolean>;
  onReplayLevel: (levelId: LevelId) => void;
  onRestartAll: () => void;
  onBackToMap: () => void;
  onOpenCollector: () => void;
  onSwitchStudent: () => void;
}

export const FinalReport: React.FC<FinalReportProps> = ({
  progress,
  authState,
  onSyncToCloud,
  onReplayLevel,
  onRestartAll,
  onBackToMap,
  onOpenCollector,
  onSwitchStudent,
}) => {
  const [showReview, setShowReview] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [savedToRoster, setSavedToRoster] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);

  const levelIds: LevelId[] = [1, 2, 3, 4];
  const totalScore = levelIds.reduce((sum, id) => sum + progress.levels[id].score, 0);
  const totalCorrect = levelIds.reduce((sum, id) => sum + progress.levels[id].correctCount, 0);
  const totalIncorrect = levelIds.reduce((sum, id) => sum + progress.levels[id].incorrectCount, 0);
  const totalStars = levelIds.filter((id) => progress.levels[id].starEarned).length;
  const overallPct = Math.round((totalScore / 800) * 100);
  const badge = getMasteryBadge(overallPct);

  const incorrectRecords = levelIds.flatMap((id) =>
    Object.values(progress.levels[id].records).filter((r) => !r.isCorrect)
  );

  const weakAreas = levelIds
    .filter((id) => progress.levels[id].score < 140)
    .map((id) => LEVEL_CONFIGS[id].title);

  return (
    <div className="min-h-screen w-full overflow-y-auto bg-[#F6F8F5] text-[#17231C]">
      <header className="no-print border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBackToMap();
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-emerald-800 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Level Map
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {authState.isTeacher && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenCollector();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Users className="h-4 w-4 text-emerald-700" />
                Teacher Collector
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        {/* Report Header Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs font-medium text-emerald-800">
                The Elephant's Adventure · Student Achievement Report
              </p>
              <h1 className="font-display text-3xl font-bold text-slate-900 mt-1">
                {progress.profile?.name}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                {progress.profile?.studentClass}
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3">
              <Trophy
                className={`h-8 w-8 ${
                  progress.friendshipTrophy ? 'text-amber-500' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="text-xs font-medium text-slate-600">Achievement Level</p>
                <p className="font-display text-lg font-bold text-slate-900">
                  {badge.label} ({overallPct}%)
                </p>
                <p className="text-[11px] text-slate-600">{badge.indonesian}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-500">Overall Score</p>
              <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                {totalScore} / 800
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Correct Answers</p>
              <p className="font-mono-num text-2xl font-bold text-emerald-700 mt-1">
                {totalCorrect}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Incorrect Answers</p>
              <p className="font-mono-num text-2xl font-bold text-rose-600 mt-1">
                {totalIncorrect}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Stars Collected</p>
              <p className="font-mono-num text-2xl font-bold text-amber-600 mt-1 flex items-center gap-1.5">
                <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                {totalStars} / 4
              </p>
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700">
            <strong>Feedback:</strong> {badge.description}
            {weakAreas.length > 0
              ? ` Suggested review focus: ${weakAreas.join(', ')}.`
              : ' You showed strong mastery across all four levels!'}
          </p>

          {/* Submit / Export to Teacher */}
          <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-display text-sm font-bold text-emerald-950">
                Submit Result to Teacher · Kirim Hasil ke Guru
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                {authState.user
                  ? `Signed in as ${authState.user.email}. Sync directly to your teacher's Firebase gradebook or export a backup.`
                  : 'Sign in with Google to send your score to your teacher’s Firebase gradebook, or export a result file below.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {authState.user ? (
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={async () => {
                    setCloudBusy(true);
                    try {
                      const sub = buildStudentSubmission(progress);
                      if (sub) upsertStudentToRoster(sub);
                      const ok = await onSyncToCloud();
                      if (ok) {
                        setSavedToRoster(true);
                        soundEngine.playCorrect();
                      }
                    } finally {
                      setCloudBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  {cloudBusy
                    ? 'Syncing...'
                    : savedToRoster
                    ? 'Synced to Firebase Cloud'
                    : 'Submit & Sync to Cloud'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authState.signingIn || !authState.authReady}
                  onClick={() => {
                    soundEngine.playClick();
                    void authState.signIn();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {authState.signingIn ? 'Signing in...' : 'Sign in Google & Sync'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const sub = buildStudentSubmission(progress);
                  if (sub) {
                    upsertStudentToRoster(sub);
                    setSavedToRoster(true);
                    soundEngine.playCorrect();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Save Locally
              </button>

              <button
                type="button"
                onClick={() => {
                  const sub = buildStudentSubmission(progress);
                  if (!sub) return;
                  soundEngine.playClick();
                  const blob = new Blob([JSON.stringify(sub, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  const safeName = sub.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                  a.download = `result-${safeName}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download Result (.json)
              </button>

              <button
                type="button"
                onClick={() => {
                  const sub = buildStudentSubmission(progress);
                  if (!sub) return;
                  navigator.clipboard?.writeText(JSON.stringify(sub)).then(() => {
                    soundEngine.playClick();
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2500);
                  }).catch(() => {});
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedCode ? 'Copied Score Code!' : 'Copy Score Code'}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSwitchStudent();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Next Student
              </button>
            </div>
          </div>
        </section>

        {/* Level-by-Level Breakdown */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Level-by-Level Performance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Level</th>
                  <th className="py-2.5 pr-4">Score</th>
                  <th className="py-2.5 pr-4">Correct</th>
                  <th className="py-2.5 pr-4">Incorrect</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="no-print py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {levelIds.map((id) => {
                  const lp = progress.levels[id];
                  const cfg = LEVEL_CONFIGS[id];
                  const pct = Math.round((lp.score / 200) * 100);
                  return (
                    <tr key={id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{cfg.title}</p>
                        <p className="text-xs text-slate-500">{cfg.focus}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono-num font-semibold text-slate-900">
                        {lp.score} / 200 ({pct}%)
                      </td>
                      <td className="py-3 pr-4 font-mono-num text-emerald-700">
                        {lp.correctCount}
                      </td>
                      <td className="py-3 pr-4 font-mono-num text-rose-600">
                        {lp.incorrectCount}
                      </td>
                      <td className="py-3 pr-4 text-xs font-medium">
                        {lp.completed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                            Passed ({cfg.rewardName})
                          </span>
                        ) : (
                          <span className="text-slate-500">In Progress</span>
                        )}
                      </td>
                      <td className="no-print py-3 text-right">
                        {lp.unlocked && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onReplayLevel(id);
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Replay
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Mastery Scale Table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Mastery Interpretation Scale
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              ['90–100%', 'Excellent'],
              ['80–89%', 'Very Good'],
              ['70–79%', 'Good'],
              ['60–69%', 'Developing'],
              ['Below 60%', 'Needs More Practice'],
            ].map(([range, label]) => (
              <div
                key={label}
                className={`rounded-xl border p-3 ${
                  badge.label === label
                    ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <p className="font-mono-num">{range}</p>
                <p className="mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Review Incorrect Answers + Actions */}
        <section className="no-print flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowReview((v) => !v);
            }}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            {showReview
              ? 'Hide Incorrect Answers Review'
              : `Review Incorrect Answers (${incorrectRecords.length})`}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onRestartAll();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Full Adventure
          </button>
        </section>

        {showReview && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Incorrect Answers Review
            </h2>
            {incorrectRecords.length === 0 ? (
              <p className="text-sm text-emerald-700 font-medium">
                No incorrect answers recorded yet—keep up the great work!
              </p>
            ) : (
              <div className="space-y-3">
                {incorrectRecords.map((rec) => (
                  <div
                    key={rec.questionId}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-1.5"
                  >
                    <p className="font-semibold text-slate-900 flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                      <span>
                        Level {rec.level} · {rec.prompt}
                      </span>
                    </p>
                    <p className="text-xs text-rose-700">
                      Your answer: {rec.studentAnswer}
                    </p>
                    <p className="text-xs font-semibold text-emerald-800">
                      Correct answer: {rec.correctAnswer}
                    </p>
                    <p className="text-xs text-slate-700">{rec.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
