import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  FolderUp,
  Printer,
  Search,
  Star,
  Trash2,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { LEVEL_CONFIGS } from '../data/questions';
import { LevelId, StudentSubmission } from '../types/game';
import { soundEngine } from '../utils/audio';
import {
  clearTeacherRoster,
  exportRosterToCsv,
  importSubmissionsToRoster,
  loadTeacherRoster,
  removeStudentFromRoster,
} from '../utils/storage';

interface TeacherCollectorScreenProps {
  onBack: () => void;
}

export const TeacherCollectorScreen: React.FC<TeacherCollectorScreenProps> = ({
  onBack,
}) => {
  const [roster, setRoster] = useState<StudentSubmission[]>(() => loadTeacherRoster());
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initial = loadTeacherRoster();
    return initial[0]?.id ?? null;
  });
  const [classFilter, setClassFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activityFilter, setActivityFilter] = useState<'all' | 'correct' | 'incorrect'>('all');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uniqueClasses = useMemo(() => {
    const set = new Set(roster.map((s) => s.studentClass).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [roster]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((s) => {
      const matchClass = classFilter === 'All' || s.studentClass === classFilter;
      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.studentClass.toLowerCase().includes(q);
      return matchClass && matchQuery;
    });
  }, [roster, classFilter, searchQuery]);

  const selectedStudent = useMemo(
    () => roster.find((s) => s.id === selectedId) ?? filteredRoster[0] ?? null,
    [roster, selectedId, filteredRoster]
  );

  const stats = useMemo(() => {
    if (filteredRoster.length === 0) {
      return { count: 0, avgScore: 0, avgPct: 0, topScore: 0, allDone: 0 };
    }
    const total = filteredRoster.reduce((sum, s) => sum + s.totalScore, 0);
    const topScore = Math.max(...filteredRoster.map((s) => s.totalScore));
    const allDone = filteredRoster.filter((s) => s.starsEarned === 4).length;
    const avgScore = Math.round(total / filteredRoster.length);
    const avgPct = Math.round((avgScore / 800) * 100);
    return { count: filteredRoster.length, avgScore, avgPct, topScore, allDone };
  }, [filteredRoster]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const imported: StudentSubmission[] = [];
    let failedCount = 0;

    for (let i = 0; i < files.length; i++) {
      try {
        const text = await files[i].text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          parsed.forEach((item) => {
            if (item && item.name && item.levelScores) imported.push(item);
          });
        } else if (parsed && parsed.name && parsed.levelScores) {
          imported.push(parsed);
        } else {
          failedCount++;
        }
      } catch {
        failedCount++;
      }
    }

    if (imported.length > 0) {
      const updated = importSubmissionsToRoster(imported);
      setRoster(updated);
      setSelectedId(imported[0].id || updated[0]?.id || null);
      soundEngine.playCorrect();
      setStatusMessage({
        type: 'ok',
        text: `Imported ${imported.length} student result(s)${
          failedCount > 0 ? ` (${failedCount} invalid file skipped)` : ''
        }.`,
      });
    } else {
      soundEngine.playWrong();
      setStatusMessage({
        type: 'err',
        text: 'No valid student result files found. Please select .json files exported from the game.',
      });
    }

    e.target.value = '';
  };

  const handlePasteImport = () => {
    const raw = pasteText.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const list: StudentSubmission[] = Array.isArray(parsed) ? parsed : [parsed];
      const valid = list.filter((s) => s && s.name && s.levelScores);
      if (valid.length === 0) throw new Error('Invalid format');
      const updated = importSubmissionsToRoster(valid);
      setRoster(updated);
      setSelectedId(valid[0].id || updated[0]?.id || null);
      setPasteText('');
      setShowPasteBox(false);
      soundEngine.playCorrect();
      setStatusMessage({
        type: 'ok',
        text: `Added ${valid.length} student submission(s) to the gradebook.`,
      });
    } catch {
      soundEngine.playWrong();
      setStatusMessage({
        type: 'err',
        text: 'Invalid result code. Ask the student to click "Copy Score Code" on their Final Report.',
      });
    }
  };

  const handleDownloadCsv = () => {
    if (filteredRoster.length === 0) return;
    soundEngine.playClick();
    const csv = exportRosterToCsv(filteredRoster);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateTag = new Date().toISOString().slice(0, 10);
    a.download = `elephants-adventure-scores-${dateTag}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAllJson = () => {
    if (roster.length === 0) return;
    soundEngine.playClick();
    const blob = new Blob([JSON.stringify(roster, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `class-roster-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteStudent = (id: string) => {
    soundEngine.playClick();
    const next = removeStudentFromRoster(id);
    setRoster(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? null);
    }
  };

  const handleClearAll = () => {
    soundEngine.playClick();
    const next = clearTeacherRoster();
    setRoster(next);
    setSelectedId(null);
    setStatusMessage({ type: 'ok', text: 'Class roster cleared.' });
  };

  const filteredActivities = useMemo(() => {
    if (!selectedStudent) return [];
    const list = selectedStudent.activities || [];
    if (activityFilter === 'correct') return list.filter((a) => a.isCorrect);
    if (activityFilter === 'incorrect') return list.filter((a) => !a.isCorrect);
    return list;
  }, [selectedStudent, activityFilter]);

  return (
    <div className="min-h-screen w-full bg-[#F6F8F5] text-[#17231C]">
      {/* Top Bar */}
      <header className="no-print border-b border-slate-200 bg-white px-4 sm:px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-emerald-800 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <div className="h-5 w-px bg-slate-200" />
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900">
                Teacher Score & Activity Collector
              </h1>
              <p className="text-xs text-slate-500">
                Rekap Nilai & Aktivitas Siswa · SMP Negeri 4 Jember
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <FolderUp className="h-4 w-4 text-emerald-700" />
              Import Student Files (.json)
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowPasteBox((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <ClipboardPaste className="h-4 w-4 text-sky-700" />
              Paste Score Code
            </button>

            <button
              type="button"
              disabled={filteredRoster.length === 0}
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-45 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel (CSV)
            </button>

            <button
              type="button"
              disabled={filteredRoster.length === 0}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {/* Status Message */}
        {statusMessage && (
          <div
            className={`no-print flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              statusMessage.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Paste Student Result Code Drawer */}
        {showPasteBox && (
          <div className="no-print rounded-2xl border border-sky-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Paste Student Result Code
                </h2>
                <p className="text-xs text-slate-500">
                  When a student clicks "Copy Score Code" on their device (e.g. via WhatsApp or Google Classroom), paste it here to add them to your gradebook.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='Paste JSON score code here...'
              className="w-full rounded-xl border border-slate-300 p-3 font-mono-num text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handlePasteImport}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                Add Student to Roster
              </button>
            </div>
          </div>
        )}

        {/* Summary KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Students Collected</p>
            <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1 flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-700" />
              {stats.count}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Class Average</p>
            <p className="font-mono-num text-2xl font-bold text-emerald-800 mt-1">
              {stats.avgScore} <span className="text-sm font-normal text-slate-500">({stats.avgPct}%)</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Highest Score</p>
            <p className="font-mono-num text-2xl font-bold text-amber-600 mt-1">
              {stats.topScore} <span className="text-sm font-normal text-slate-500">/ 800</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">4-Star Finishers</p>
            <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              {stats.allDone}
            </p>
          </div>
        </section>

        {/* Filter & Roster Controls */}
        <section className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[210px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student name..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="Filter by class"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              {uniqueClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls === 'All' ? 'All Classes' : cls}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {roster.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportAllJson}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Backup JSON
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Roster
                </button>
              </>
            )}
          </div>
        </section>

        {/* Main Content: Roster Table + Student Activity Log Inspector */}
        {roster.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3 shadow-sm">
            <Users className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="font-display text-xl font-bold text-slate-900">
              No Student Activities Recorded Yet
            </h2>
            <p className="mx-auto max-w-xl text-sm text-slate-600">
              Students who play on this computer are recorded automatically here. To collect scores from other student laptops or phones, have students click <strong>Download Result (.json)</strong> or <strong>Copy Score Code</strong> on their Final Report, then import them above.
            </p>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Gradebook Table */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Student Scoreboard ({filteredRoster.length})
                </h2>
                <span className="text-xs text-slate-500">Click a student to view activity log</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Student & Class</th>
                      <th className="px-2.5 py-2.5 text-right">L1</th>
                      <th className="px-2.5 py-2.5 text-right">L2</th>
                      <th className="px-2.5 py-2.5 text-right">L3</th>
                      <th className="px-2.5 py-2.5 text-right">L4</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5">Tier</th>
                      <th className="no-print px-2 py-2.5 text-right">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRoster.map((st) => {
                      const isSelected = selectedStudent?.id === st.id;
                      return (
                        <tr
                          key={st.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedId(st.id);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 text-sm">{st.name}</p>
                            <p className="text-[11px] text-slate-500">{st.studentClass}</p>
                          </td>
                          <td className="px-2.5 py-3 text-right font-mono-num text-slate-700">
                            {st.levelScores[1]?.score ?? 0}
                          </td>
                          <td className="px-2.5 py-3 text-right font-mono-num text-slate-700">
                            {st.levelScores[2]?.score ?? 0}
                          </td>
                          <td className="px-2.5 py-3 text-right font-mono-num text-slate-700">
                            {st.levelScores[3]?.score ?? 0}
                          </td>
                          <td className="px-2.5 py-3 text-right font-mono-num text-slate-700">
                            {st.levelScores[4]?.score ?? 0}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num font-bold text-slate-900">
                            {st.totalScore}
                            <span className="block text-[10px] font-normal text-slate-500">
                              {st.percentage}%
                            </span>
                          </td>
                          <td className="px-3 py-3 text-xs font-medium text-emerald-800">
                            {st.masteryLabel}
                          </td>
                          <td className="no-print px-2 py-3 text-right">
                            <button
                              type="button"
                              aria-label={`Remove ${st.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteStudent(st.id);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Detailed Student Activity Inspector */}
            <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              {selectedStudent ? (
                <>
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-xs font-medium text-emerald-800">
                        Student Activity Details
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {selectedStudent.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {selectedStudent.studentClass} · Updated{' '}
                        {new Date(selectedStudent.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-lg font-bold text-slate-900">
                        {selectedStudent.totalScore} / 800
                      </p>
                      <p className="text-xs text-amber-700 font-semibold flex items-center justify-end gap-1">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {selectedStudent.starsEarned} / 4 Stars
                      </p>
                    </div>
                  </div>

                  {/* Level-by-Level Mini Grid */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {([1, 2, 3, 4] as LevelId[]).map((id) => {
                      const ls = selectedStudent.levelScores[id];
                      return (
                        <div
                          key={id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                        >
                          <p className="font-semibold text-slate-900 truncate">
                            {LEVEL_CONFIGS[id].title}
                          </p>
                          <p className="font-mono-num text-slate-700 mt-1">
                            {ls?.score ?? 0} / 200 pts · {ls?.answered ?? 0}/20 solved
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Activity Log Filter */}
                  <div className="flex items-center justify-between pt-1">
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Question Activity Log ({filteredActivities.length})
                    </h4>
                    <div className="no-print flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-[11px] font-semibold">
                      {(['all', 'correct', 'incorrect'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setActivityFilter(f)}
                          className={`rounded-md px-2.5 py-1 capitalize cursor-pointer ${
                            activityFilter === f
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Scrollable Activity Feed */}
                  <div className="max-h-[420px] overflow-y-auto space-y-2.5 pr-1">
                    {filteredActivities.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No matching activities recorded for this filter.
                      </p>
                    ) : (
                      filteredActivities.map((act) => (
                        <div
                          key={act.questionId}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num font-semibold text-slate-500">
                              Level {act.level} · {act.questionId}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                act.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {act.isCorrect ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5" />
                              )}
                              {act.isCorrect ? '+10 pts' : '0 pts'}
                              {act.usedHint ? ' · Hint' : ''}
                            </span>
                          </div>
                          <p className="font-medium text-slate-900">{act.prompt}</p>
                          <p className="text-slate-700">
                            <span className="font-semibold">Student:</span> {act.studentAnswer}
                          </p>
                          {!act.isCorrect && (
                            <p className="text-emerald-800">
                              <span className="font-semibold">Correct:</span> {act.correctAnswer}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">Select a student to inspect details.</p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
