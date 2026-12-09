import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Cloud,
  Download,
  GraduationCap,
  HelpCircle,
  LogIn,
  LogOut,
  Map,
  Play,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { FirebaseAuthState } from '../services/firestoreSync';
import { GameProgress, LevelId, StudentProfile } from '../types/game';
import { soundEngine } from '../utils/audio';

interface TitleScreenProps {
  existingProgress: GameProgress;
  authState: FirebaseAuthState;
  cloudSyncing: boolean;
  onEnterMapWithProfile: (profile: StudentProfile) => void;
  onQuickStart3D: (profile: StudentProfile, levelId: LevelId) => void;
  onOpenHowToPlay: () => void;
  onOpenObjectives: () => void;
  onOpenTeacherGuide: () => void;
  onOpenCollector: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingProgress,
  authState,
  cloudSyncing,
  onEnterMapWithProfile,
  onQuickStart3D,
  onOpenHowToPlay,
  onOpenObjectives,
  onOpenTeacherGuide,
  onOpenCollector,
}) => {
  const [name, setName] = useState(
    existingProgress.profile?.name ?? authState.user?.displayName ?? ''
  );
  const [studentClass, setStudentClass] = useState(
    existingProgress.profile?.studentClass ?? 'VIII-A · SMP Negeri 4 Jember'
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (!name && existingProgress.profile?.name) {
      setName(existingProgress.profile.name);
    } else if (!name && authState.user?.displayName) {
      setName(authState.user.displayName.slice(0, 80));
    }
    if (existingProgress.profile?.studentClass) {
      setStudentClass(existingProgress.profile.studentClass);
    }
  }, [existingProgress.profile, authState.user?.displayName]);

  const hasSaved = Boolean(existingProgress.profile);
  const resumeLevel = existingProgress.lastPlayedLevel || 1;

  const buildProfile = (allowGuestFallback: boolean): StudentProfile | null => {
    const trimmedName = name.trim().slice(0, 80);
    const trimmedClass = studentClass.trim().slice(0, 80);
    if (!trimmedName) {
      if (allowGuestFallback) {
        return {
          name: (authState.user?.displayName || 'Student Explorer').slice(0, 80),
          studentClass: trimmedClass || 'VIII-A · SMP Negeri 4 Jember',
          createdAt: new Date().toISOString(),
        };
      }
      setError('Please enter your name (or click Quick Play as Guest).');
      return null;
    }
    return {
      name: trimmedName,
      studentClass: trimmedClass || 'VIII-A · SMP Negeri 4 Jember',
      createdAt: existingProgress.profile?.createdAt ?? new Date().toISOString(),
    };
  };

  const handleDirectPlay = (e: React.FormEvent) => {
    e.preventDefault();
    const profile = buildProfile(false);
    if (!profile) return;
    soundEngine.playCorrect();
    onQuickStart3D(profile, resumeLevel);
  };

  const handleOpenMap = () => {
    const profile = buildProfile(false);
    if (!profile) return;
    soundEngine.playClick();
    onEnterMapWithProfile(profile);
  };

  const handleGuestPlay = () => {
    const profile = buildProfile(true)!;
    soundEngine.playCorrect();
    onQuickStart3D(profile, resumeLevel);
  };

  return (
    <div className="min-h-screen w-full bg-[#F6F8F5] text-[#17231C] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white px-4 sm:px-6 py-3.5">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <span className="font-display text-lg font-bold tracking-tight text-emerald-900 whitespace-nowrap shrink-0">
            The Elephant's Adventure
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenHowToPlay();
              }}
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How to Play
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenObjectives();
              }}
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Learning Objectives
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenTeacherGuide();
              }}
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Teacher Guide
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenCollector();
              }}
              className="hover:text-emerald-800 font-semibold text-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authState.isTeacher ? 'Collect Scores' : 'Teacher Admin'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {authState.user ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  void authState.signOut();
                }}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                title={`Signed in as ${authState.user.email ?? 'Google User'}`}
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" />
                Sign Out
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
                {authState.signingIn ? 'Signing in...' : 'Google Sign-In'}
              </button>
            )}

            <button
              type="button"
              onClick={handleGuestPlay}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {hasSaved ? `Play Level ${resumeLevel}` : 'Quick Play 3D'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Story Pitch */}
          <div className="lg:col-span-7 space-y-5">
            <p className="text-sm font-medium text-emerald-800">
              English for Nusantara · Grade VIII · Chapters 1 & 2
            </p>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              A 3D English Adventure of Kindness, Courage, and Friendship
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Explore four interactive 3D worlds alongside a brave, kind elephant. Help forest animals, cross the Grammar Bridge, reconstruct past-tense memories, and master narrative stories from SMP Negeri 4 Jember’s Grade VIII curriculum.
            </p>

            {/* Quick Info Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenHowToPlay();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <HelpCircle className="h-4 w-4 text-emerald-700" />
                How to Play
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenObjectives();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-amber-600" />
                Learning Objectives
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenTeacherGuide();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4 text-sky-700" />
                Download Offline HTML
              </button>

              {authState.isTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenCollector();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <GraduationCap className="h-4 w-4 text-emerald-700" />
                  Collect Student Scores
                </button>
              )}
            </div>

            {/* Clean unboxed level overview strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-slate-200">
              <div>
                <p className="text-xs font-medium text-slate-500">Level 1</p>
                <p className="font-display text-sm font-bold text-slate-900 mt-0.5">
                  Forest of Words
                </p>
                <p className="text-xs text-slate-600 mt-0.5">Vocabulary Mastery</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Level 2</p>
                <p className="font-display text-sm font-bold text-slate-900 mt-0.5">
                  Grammar Bridge
                </p>
                <p className="text-xs text-slate-600 mt-0.5">Word Order & Was/Were</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Level 3</p>
                <p className="font-display text-sm font-bold text-slate-900 mt-0.5">
                  Past Tense Valley
                </p>
                <p className="text-xs text-slate-600 mt-0.5">Verb 2 & Connectives</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Level 4</p>
                <p className="font-display text-sm font-bold text-slate-900 mt-0.5">
                  Story Castle
                </p>
                <p className="text-xs text-slate-600 mt-0.5">Reading & Narratives</p>
              </div>
            </div>
          </div>

          {/* Right Student Card — Ready Immediately (No Extra Click Needed) */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleDirectPlay}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Start Your 3D Adventure
                    </h2>
                    <p className="text-xs text-slate-500">
                      Masukkan nama dan kelas, lalu langsung bermain
                    </p>
                  </div>
                </div>
              </div>

              {/* Firebase Google Cloud Account Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Cloud
                    className={`h-4 w-4 shrink-0 ${
                      authState.user ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    {authState.user ? (
                      <>
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {authState.user.displayName || authState.user.email}
                        </p>
                        <p className="text-[11px] text-emerald-800 truncate">
                          {cloudSyncing
                            ? 'Syncing with Firebase...'
                            : authState.isTeacher
                            ? 'Teacher Cloud Access Active'
                            : 'Cloud Save Active'}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-slate-800">
                          Cloud Sync (Optional)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Sign in to save scores directly to teacher
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {authState.user ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      void authState.signOut();
                    }}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authState.signingIn || !authState.authReady}
                    onClick={() => {
                      soundEngine.playClick();
                      void authState.signIn();
                    }}
                    className="shrink-0 rounded-lg bg-white border border-emerald-300 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
                  >
                    {authState.signingIn ? 'Opening...' : 'Sign in Google'}
                  </button>
                )}
              </div>

              {authState.authError && (
                <p className="text-xs text-rose-600">{authState.authError}</p>
              )}

              <div>
                <label
                  htmlFor="student-name"
                  className="block text-sm font-semibold text-slate-700 mb-1"
                >
                  Student Name / Nama Siswa
                </label>
                <input
                  id="student-name"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. Galang Pratama"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="student-class"
                  className="block text-sm font-semibold text-slate-700 mb-1"
                >
                  Class / Kelas
                </label>
                <input
                  id="student-class"
                  type="text"
                  maxLength={80}
                  value={studentClass}
                  onChange={(e) => {
                    setStudentClass(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. VIII-A · SMP Negeri 4 Jember"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  {hasSaved ? `Continue Level ${resumeLevel} in 3D` : 'Start Level 1 in 3D'}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleOpenMap}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <Map className="h-3.5 w-3.5 text-emerald-700" />
                    Level Map
                  </button>

                  <button
                    type="button"
                    onClick={handleGuestPlay}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    Quick Play (Guest)
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
                <GraduationCap className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>
                  {authState.user
                    ? '80 questions · 4 3D worlds · Synced to Firebase & browser'
                    : '80 questions · 4 3D worlds · Saved in browser'}
                </span>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
