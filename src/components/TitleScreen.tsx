import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  GraduationCap,
  HelpCircle,
  Play,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { GameProgress, StudentProfile } from '../types/game';
import { soundEngine } from '../utils/audio';

interface TitleScreenProps {
  existingProgress: GameProgress;
  onStartWithProfile: (profile: StudentProfile) => void;
  onOpenHowToPlay: () => void;
  onOpenObjectives: () => void;
  onOpenTeacherGuide: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingProgress,
  onStartWithProfile,
  onOpenHowToPlay,
  onOpenObjectives,
  onOpenTeacherGuide,
}) => {
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [name, setName] = useState(existingProgress.profile?.name ?? '');
  const [studentClass, setStudentClass] = useState(
    existingProgress.profile?.studentClass ?? 'VIII-A · SMP Negeri 4 Jember'
  );
  const [error, setError] = useState('');

  const hasSaved = Boolean(existingProgress.profile);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedClass = studentClass.trim();
    if (!trimmedName) {
      setError('Please enter your name before starting the adventure.');
      return;
    }
    if (!trimmedClass) {
      setError('Please enter your class (for example: VIII-A).');
      return;
    }
    soundEngine.playCorrect();
    onStartWithProfile({
      name: trimmedName,
      studentClass: trimmedClass,
      createdAt: existingProgress.profile?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-[#F6F8F5] text-[#17231C] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white/95 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8">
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
              Teacher Guide & Download
            </button>
          </nav>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowProfileForm(true);
            }}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hasSaved ? 'Continue Adventure' : 'Start Game'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Hero Story Pitch */}
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-medium text-emerald-800">
              English for Nusantara · Grade VIII · Chapters 1 & 2
            </p>

            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              A 3D English Adventure of Kindness, Courage, and Friendship
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Explore four interactive 3D worlds alongside a brave, kind elephant. Help forest animals, cross the Grammar Bridge, reconstruct past-tense memories, and master narrative stories from SMP Negeri 4 Jember’s Grade VIII curriculum.
            </p>

            {/* Primary CTA + Secondary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowProfileForm(true);
                }}
                className="inline-flex items-center gap-2.5 rounded-xl bg-emerald-700 px-6 py-3.5 text-base font-semibold text-white shadow-sm hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                <Play className="h-5 w-5" />
                {hasSaved
                  ? `Play as ${existingProgress.profile?.name}`
                  : 'Start Adventure'}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenHowToPlay();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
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
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-amber-600" />
                Learning Objectives
              </button>
            </div>

            {/* Clean unboxed level overview strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-slate-200">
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

          {/* Right Student Card / Registration Box */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
              {!showProfileForm && !hasSaved ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Compass className="h-6 w-6" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-bold text-slate-900">
                        Ready to Explore in 3D?
                      </h2>
                      <p className="text-xs text-slate-500">
                        Siap Bertualang Bahasa Inggris 3D?
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-3 text-sm text-slate-700">
                    <li className="flex items-start gap-2.5">
                      <Sparkles className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                      <span>80 interactive questions across 4 distinct 3D worlds with audio pronunciation & Indonesian hints.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <GraduationCap className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                      <span>Covers Chapter 1 (Celebrating Independence Day) and Chapter 2 (Kindness Begins with Me).</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Download className="h-4 w-4 text-sky-600 mt-0.5 shrink-0" />
                      <span>Automatic browser progress saving, printable score report, and downloadable offline HTML file.</span>
                    </li>
                  </ul>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setShowProfileForm(true);
                    }}
                    className="w-full rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                  >
                    Enter Student Details & Begin
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenTeacherGuide();
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Teacher Guide & Download Standalone HTML
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        Student Information
                      </h2>
                      <p className="text-xs text-slate-500">
                        Masukkan nama dan kelas sebelum memulai
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="student-name"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      Student Name / Nama Siswa
                    </label>
                    <input
                      id="student-name"
                      type="text"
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
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      Class / Kelas
                    </label>
                    <input
                      id="student-class"
                      type="text"
                      value={studentClass}
                      onChange={(e) => {
                        setStudentClass(e.target.value);
                        setError('');
                      }}
                      placeholder="e.g. VIII-A · SMP Negeri 4 Jember"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  {error && (
                    <p className="text-xs font-medium text-rose-600">{error}</p>
                  )}

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                  >
                    Enter Level Map
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
