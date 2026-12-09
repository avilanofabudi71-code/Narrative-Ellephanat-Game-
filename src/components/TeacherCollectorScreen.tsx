import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  Cloud,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FolderUp,
  Lock,
  LogIn,
  LogOut,
  Printer,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { LEVEL_CONFIGS } from '../data/questions';
import { TEACHER_ADMIN_EMAIL } from '../firebase';
import {
  deleteCloudSubmission,
  fetchSubmissionActivitiesFromCloud,
  FirebaseAuthState,
  importSubmissionsToCloud,
  subscribeTeacherSubmissions,
} from '../services/firestoreSync';
import { AnswerRecord, LevelId, StudentSubmission } from '../types/game';
import { soundEngine } from '../utils/audio';
import {
  clearTeacherRoster,
  exportRosterToCsv,
  importSubmissionsToRoster,
  loadTeacherRoster,
  removeStudentFromRoster,
} from '../utils/storage';

interface TeacherCollectorScreenProps {
  authState: FirebaseAuthState;
  onBack: () => void;
}

export const TeacherCollectorScreen: React.FC<TeacherCollectorScreenProps> = ({
  authState,
  onBack,
}) => {
  const isAuthorizedAdmin = Boolean(
    authState.authReady &&
      authState.user?.emailVerified &&
      authState.isTeacher &&
      authState.user.email?.toLowerCase() === TEACHER_ADMIN_EMAIL.toLowerCase()
  );

  const [localRoster, setLocalRoster] = useState<StudentSubmission[]>([]);
  const [cloudRoster, setCloudRoster] = useState<StudentSubmission[]>([]);
  const [cloudActivitiesCache, setCloudActivitiesCache] = useState<
    Record<string, AnswerRecord[]>
  >({});
  const [loadingActivitiesId, setLoadingActivitiesId] = useState<string | null>(null);
  const [syncingToCloud, setSyncingToCloud] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [classFilter, setClassFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activityFilter, setActivityFilter] = useState<'all' | 'correct' | 'incorrect'>('all');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load local roster & subscribe to Firestore ONLY when verified as sole Teacher Admin
  useEffect(() => {
    if (!isAuthorizedAdmin) {
      setLocalRoster([]);
      setCloudRoster([]);
      setCloudActivitiesCache({});
      setSelectedId(null);
      return;
    }

    setLocalRoster(loadTeacherRoster().map((s) => ({ ...s, source: 'local' as const })));
    const unsubscribe = subscribeTeacherSubmissions((rows) => {
      setCloudRoster(rows);
    });

    return unsubscribe;
  }, [isAuthorizedAdmin, authState.user?.uid]);

  // Combine Cloud roster + Local-only rows (deduping identical name+class if Cloud already covers it)
  const roster = useMemo(() => {
    if (!isAuthorizedAdmin) return [];
    const cloudByKey = new Map<string, StudentSubmission>();
    cloudRoster.forEach((c) => {
      const key = `${c.name.trim().toLowerCase()}__${c.studentClass.trim().toLowerCase()}`;
      cloudByKey.set(key, {
        ...c,
        activities: cloudActivitiesCache[c.id] ?? c.activities,
      });
    });

    const merged: StudentSubmission[] = Array.from(cloudByKey.values());
    localRoster.forEach((loc) => {
      const key = `${loc.name.trim().toLowerCase()}__${loc.studentClass.trim().toLowerCase()}`;
      const existingCloud = cloudByKey.get(key);
      if (!existingCloud) {
        merged.push({ ...loc, source: 'local' });
      }
    });

    return merged.sort((a, b) => a.name.localeCompare(b.name));
  }, [isAuthorizedAdmin, cloudRoster, localRoster, cloudActivitiesCache]);

  const localOnlyCount = useMemo(() => {
    if (!isAuthorizedAdmin) return 0;
    const cloudKeys = new Set(
      cloudRoster.map(
        (c) => `${c.name.trim().toLowerCase()}__${c.studentClass.trim().toLowerCase()}`
      )
    );
    return localRoster.filter(
      (loc) =>
        !cloudKeys.has(
          `${loc.name.trim().toLowerCase()}__${loc.studentClass.trim().toLowerCase()}`
        )
    ).length;
  }, [isAuthorizedAdmin, cloudRoster, localRoster]);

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

  // Lazy-load activities subcollection when teacher selects a cloud student
  useEffect(() => {
    if (!isAuthorizedAdmin || !selectedStudent || selectedStudent.source !== 'cloud') return;
    if (cloudActivitiesCache[selectedStudent.id]) return;

    let cancelled = false;
    setLoadingActivitiesId(selectedStudent.id);
    fetchSubmissionActivitiesFromCloud(selectedStudent.id)
      .then((acts) => {
        if (!cancelled) {
          setCloudActivitiesCache((prev) => ({ ...prev, [selectedStudent.id]: acts }));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingActivitiesId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthorizedAdmin, selectedStudent?.id, selectedStudent?.source]);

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
    if (!isAuthorizedAdmin) return;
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
      const updated = importSubmissionsToRoster(imported).map((s) => ({
        ...s,
        source: 'local' as const,
      }));
      setLocalRoster(updated);
      setSelectedId(imported[0].id || updated[0]?.id || null);

      setSyncingToCloud(true);
      let cloudUploaded = 0;
      try {
        cloudUploaded = await importSubmissionsToCloud(imported);
      } finally {
        setSyncingToCloud(false);
      }

      soundEngine.playCorrect();
      setStatusMessage({
        type: 'ok',
        text: `Imported ${imported.length} student result(s) and synced ${cloudUploaded} to Firebase Cloud${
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

  const handlePasteImport = async () => {
    if (!isAuthorizedAdmin) return;
    const raw = pasteText.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const list: StudentSubmission[] = Array.isArray(parsed) ? parsed : [parsed];
      const valid = list.filter((s) => s && s.name && s.levelScores);
      if (valid.length === 0) throw new Error('Invalid format');
      const updated = importSubmissionsToRoster(valid).map((s) => ({
        ...s,
        source: 'local' as const,
      }));
      setLocalRoster(updated);
      setSelectedId(valid[0].id || updated[0]?.id || null);
      setPasteText('');
      setShowPasteBox(false);

      setSyncingToCloud(true);
      try {
        await importSubmissionsToCloud(valid);
      } finally {
        setSyncingToCloud(false);
      }

      soundEngine.playCorrect();
      setStatusMessage({
        type: 'ok',
        text: `Added ${valid.length} student submission(s) and synced to Firebase Cloud.`,
      });
    } catch {
      soundEngine.playWrong();
      setStatusMessage({
        type: 'err',
        text: 'Invalid result code. Ask the student to click "Copy Score Code" on their Final Report.',
      });
    }
  };

  const handlePushLocalToCloud = async () => {
    if (!isAuthorizedAdmin || localRoster.length === 0) return;
    setSyncingToCloud(true);
    try {
      const count = await importSubmissionsToCloud(localRoster);
      soundEngine.playCorrect();
      setStatusMessage({
        type: 'ok',
        text: `Uploaded ${count} local submission(s) to Firebase Cloud.`,
      });
    } finally {
      setSyncingToCloud(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!isAuthorizedAdmin || filteredRoster.length === 0) return;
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
    if (!isAuthorizedAdmin || roster.length === 0) return;
    soundEngine.playClick();
    const blob = new Blob([JSON.stringify(roster, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `class-roster-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteStudent = async (st: StudentSubmission) => {
    if (!isAuthorizedAdmin) return;
    soundEngine.playClick();
    if (st.source === 'cloud') {
      await deleteCloudSubmission(st.id);
    } else {
      const next = removeStudentFromRoster(st.id).map((s) => ({
        ...s,
        source: 'local' as const,
      }));
      setLocalRoster(next);
    }
    if (selectedId === st.id) {
      setSelectedId(null);
    }
  };

  const handleClearLocal = () => {
    if (!isAuthorizedAdmin) return;
    soundEngine.playClick();
    clearTeacherRoster();
    setLocalRoster([]);
    setStatusMessage({ type: 'ok', text: 'Local device cache cleared.' });
  };

  const filteredActivities = useMemo(() => {
    if (!selectedStudent) return [];
    const list = selectedStudent.activities || [];
    if (activityFilter === 'correct') return list.filter((a) => a.isCorrect);
    if (activityFilter === 'incorrect') return list.filter((a) => !a.isCorrect);
    return list;
  }, [selectedStudent, activityFilter]);

  // STRICT ADMIN GATE: Render only the Teacher Sign-In Gate if not verified as lamidi71@guru.smp.belajar.id
  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen w-full bg-[#F6F8F5] text-[#17231C] flex flex-col">
        <header className="border-b border-slate-200 bg-white px-4 sm:px-6 py-4">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-emerald-800 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Game
            </button>
            <span className="font-display text-sm font-bold text-slate-800">
              Teacher Admin Collector
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-7 shadow-sm space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Lock className="h-7 w-7" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Teacher Admin Access Only
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {authState.user
                  ? `You are signed in as ${authState.user.email}. Only the sole Teacher Admin (${TEACHER_ADMIN_EMAIL}) is authorized to collect and view all students' scores and activity logs.`
                  : `Sign in with the authorized Teacher Google account (${TEACHER_ADMIN_EMAIL}) to collect, inspect, and export all students' results and activities.`}
              </p>
            </div>

            {authState.authError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {authState.authError}
              </p>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={authState.signingIn || !authState.authReady}
                onClick={() => {
                  soundEngine.playClick();
                  void authState.signIn();
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                {authState.signingIn
                  ? 'Opening Google Sign-In...'
                  : authState.user
                  ? 'Switch to Teacher Google Account'
                  : 'Sign in as Teacher (Google)'}
              </button>

              {authState.user && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    void authState.signOut();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out ({authState.user.email})
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onBack();
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Return to Student Game
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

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
        {/* Verified Admin Banner */}
        <section className="no-print rounded-2xl border border-emerald-200 bg-white p-4 sm:px-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Exclusive Teacher Admin Session Active
              </p>
              <p className="text-xs text-slate-600">
                Verified Admin: <span className="font-semibold">{authState.user?.email}</span> · Only your account can list and manage all student records.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {localOnlyCount > 0 && (
              <button
                type="button"
                disabled={syncingToCloud}
                onClick={() => void handlePushLocalToCloud()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
              >
                <CloudUpload className="h-4 w-4 text-emerald-700" />
                {syncingToCloud
                  ? 'Uploading...'
                  : `Upload ${localOnlyCount} Local Record(s) to Cloud`}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                void authState.signOut();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </section>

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
                  When a student clicks "Copy Score Code" on an offline device, paste it here to add them to your gradebook.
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
                onClick={() => void handlePasteImport()}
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
              {stats.avgScore}{' '}
              <span className="text-sm font-normal text-slate-500">({stats.avgPct}%)</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Highest Score</p>
            <p className="font-mono-num text-2xl font-bold text-amber-600 mt-1">
              {stats.topScore}{' '}
              <span className="text-sm font-normal text-slate-500">/ 800</span>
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
              <button
                type="button"
                onClick={handleExportAllJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON
              </button>
            )}
            {localRoster.length > 0 && (
              <button
                type="button"
                onClick={handleClearLocal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Local Cache
              </button>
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
              Waiting for students to sign in with Google and complete challenges, or import offline .json result files above.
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
                            <p className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                              <span>{st.name}</span>
                              {st.source === 'cloud' && (
                                <Cloud
                                  className="h-3.5 w-3.5 text-emerald-700 shrink-0"
                                  aria-label="Synced in Firebase"
                                />
                              )}
                            </p>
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
                                void handleDeleteStudent(st);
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
                        Student Activity Details ·{' '}
                        {selectedStudent.source === 'cloud' ? 'Firebase Cloud' : 'Local File'}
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
                    {loadingActivitiesId === selectedStudent.id ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        Loading question activities from Firebase...
                      </p>
                    ) : filteredActivities.length === 0 ? (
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
