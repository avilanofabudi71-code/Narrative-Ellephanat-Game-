import React from 'react';
import { Download, X } from 'lucide-react';
import { soundEngine } from '../utils/audio';

interface ModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<ModalProps> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
    <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            How to Play · Cara Bermain
          </h2>
          <p className="text-xs text-slate-500">Controls & Adventure Loop</p>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="space-y-4 text-sm text-slate-700">
        <div>
          <h3 className="font-semibold text-slate-900">1. Move Your 3D Elephant</h3>
          <p className="mt-1">
            Use <strong>W, A, S, D</strong> or the <strong>Arrow Keys</strong> on your keyboard, or use the on-screen touch pad on tablets and smartphones. Press <strong>Space</strong> to jump, and drag the screen to rotate the camera.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            (Gunakan tombol W/A/S/D atau panah untuk bergerak, Spasi untuk melompat, dan geser layar untuk memutar kamera.)
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-slate-900">2. Explore & Interact with Friends</h3>
          <p className="mt-1">
            Walk up to glowing golden rings and press <strong>E</strong> / <strong>Enter</strong>, click directly on an animal or gate in 3D, or tap any station button on the bottom dock to walk there automatically.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-slate-900">3. Answer, Learn & Unlock</h3>
          <p className="mt-1">
            Each level contains 20 curriculum questions (10 points each, 200 points maximum). Score at least <strong>120 points (60%)</strong> to earn that level’s Star and unlock the next 3D world! Use the <strong>Listen</strong> button for English pronunciation and <strong>Show Meaning</strong> for Indonesian hints whenever you need help.
          </p>
        </div>
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  </div>
);

export const ObjectivesModal: React.FC<ModalProps> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
    <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Learning Objectives
          </h2>
          <p className="text-xs text-slate-500">
            Aligned with English for Nusantara Grade VIII · SMP Negeri 4 Jember
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <ul className="space-y-2.5 text-sm text-slate-700 list-disc pl-5">
        <li>Identify vocabulary for animals, feelings, character traits, and actions through context.</li>
        <li>Construct simple English sentences using proper Subject + Verb + Object word order.</li>
        <li>Use <strong>was</strong> and <strong>were</strong> accurately with singular and plural subjects.</li>
        <li>Recognize regular and irregular past-tense verbs (Verb 1 → Verb 2) and construct Simple Past Tense sentences.</li>
        <li>Sequence past experiences using time connectives (<em>First, Then, Next, After that, Finally</em>).</li>
        <li>Identify orientation, complication, resolution, characters, feelings, and moral values in <em>Elephant and Friends</em> and <em>The Ugly Duckling</em>.</li>
      </ul>

      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-950">
        <strong>Character Values:</strong> Kindness · Friendship · Respect for Differences · Courage · Honesty · Empathy · Helping Others
      </div>

      <div className="pt-1 flex justify-end">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  </div>
);

export const TeacherGuideModal: React.FC<ModalProps> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
    <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Teacher Guide & Offline Standalone Download
          </h2>
          <p className="text-xs text-slate-500">
            Panduan Guru SMP Negeri 4 Jember
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="space-y-4 text-sm text-slate-700">
        <div>
          <h3 className="font-semibold text-slate-900">Classroom Implementation</h3>
          <p className="mt-1">
            Students enter their name and class on the start screen. Progress saves automatically in their browser via <code>localStorage</code> with no login required. At the end, students can print or save their Final Achievement Report as PDF.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-slate-900">Internet & Offline Use</h3>
          <p className="mt-1">
            When opened from this web app URL, an internet connection loads the web page initially. For <strong>100% offline classroom use</strong> (no internet needed on lab computers), download the single self-contained HTML file below—Three.js and all 3D models, audio, and 80 questions are bundled directly inside it!
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-emerald-950">
              Standalone Single-File HTML Game
            </p>
            <p className="text-xs text-emerald-800">
              Works directly in Chrome/Edge/Firefox even without internet (double-click to play).
            </p>
          </div>
          <a
            href="/elephants-adventure-3d.html"
            download="elephants-adventure-3d.html"
            onClick={() => soundEngine.playClick()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Download HTML File
          </a>
        </div>
      </div>

      <div className="pt-1 flex justify-end">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  </div>
);
