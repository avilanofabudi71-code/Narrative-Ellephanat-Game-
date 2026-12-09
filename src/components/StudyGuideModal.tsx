import React, { useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { STORY_PASSAGES, STUDY_VERBS, STUDY_VOCABULARY } from '../data/questions';
import { LevelId } from '../types/game';
import { soundEngine } from '../utils/audio';

interface StudyGuideModalProps {
  initialLevel: LevelId;
  onClose: () => void;
}

export const StudyGuideModal: React.FC<StudyGuideModalProps> = ({
  initialLevel,
  onClose,
}) => {
  const [tab, setTab] = useState<LevelId>(initialLevel);
  const [vocabFilter, setVocabFilter] = useState<string>('All');

  const categories = ['All', 'Animals', 'Feelings', 'Character Traits', 'Actions'];
  const filteredVocab =
    vocabFilter === 'All'
      ? STUDY_VOCABULARY
      : STUDY_VOCABULARY.filter((v) => v.category === vocabFilter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              English for Nusantara · Grade VIII Study Reference
            </p>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Learning Materials & Pronunciation Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close study guide"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Level Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-white px-6 py-3 overflow-x-auto">
          {([1, 2, 3, 4] as LevelId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab(id);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {id === 1 && 'Level 1: Vocabulary'}
              {id === 2 && 'Level 2: Grammar & Was/Were'}
              {id === 3 && 'Level 3: Simple Past Verbs'}
              {id === 4 && 'Level 4: Stories'}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {tab === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setVocabFilter(cat);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      vocabFilter === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredVocab.map((v) => (
                  <div
                    key={v.word}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-base font-bold text-slate-900">
                          {v.word}
                        </span>
                        <span className="ml-2 text-xs text-emerald-700 font-semibold">
                          ({v.indonesian})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => soundEngine.speakEnglish(`${v.word}. ${v.example}`)}
                        aria-label={`Pronounce ${v.word}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">{v.category}</p>
                    <p className="text-xs text-slate-700">{v.definition}</p>
                    <p className="text-xs italic text-slate-600">“{v.example}”</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 2 && (
            <div className="space-y-5 text-sm text-slate-700">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900">
                  1. Basic English Word Order (S + V + O)
                </h3>
                <p>
                  English sentences start with a <strong>Subject</strong> (who does the action), followed by a <strong>Verb</strong> (the action or linking verb), and an <strong>Object / Complement</strong>.
                </p>
                <p className="font-mono-num text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                  The brave elephant (Subject) + helped (Verb) + the frightened rabbit (Object).
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900">
                  2. Using Was and Were (Past To-Be)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-lg bg-emerald-50 p-3 border border-emerald-200">
                    <p className="font-bold text-emerald-900">WAS (Singular / Tunggal)</p>
                    <p className="text-xs mt-1">Used with: I, He, She, It, The elephant, The rabbit</p>
                    <p className="text-xs italic mt-1">Example: The elephant was kind.</p>
                  </div>
                  <div className="rounded-lg bg-sky-50 p-3 border border-sky-200">
                    <p className="font-bold text-sky-900">WERE (Plural / Jamak)</p>
                    <p className="text-xs mt-1">Used with: You, We, They, The animals, My friends and I</p>
                    <p className="text-xs italic mt-1">Example: The animals were happy.</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900">
                  3. Adjectives Before Nouns
                </h3>
                <p>
                  In English, describing words (adjectives) go <strong>before</strong> the noun: say <em>“the green frog”</em>, not <em>“the frog green”</em>.
                </p>
              </div>
            </div>
          )}

          {tab === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-1">
                <p className="font-semibold text-slate-900">
                  Time Connectives (Kata Hubung Waktu):
                </p>
                <p>
                  One day · First · Then · Next · After that · The next day · Finally
                </p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Verb 1 (Base)</th>
                      <th className="px-4 py-2.5">Verb 2 (Past)</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Indonesian</th>
                      <th className="px-4 py-2.5">Listen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {STUDY_VERBS.map((vp) => (
                      <tr key={vp.v1} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium text-slate-900">{vp.v1}</td>
                        <td className="px-4 py-2.5 font-semibold text-emerald-800">{vp.v2}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">{vp.type}</td>
                        <td className="px-4 py-2.5 text-slate-600">{vp.indonesian}</td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => soundEngine.speakEnglish(`${vp.v1}, ${vp.v2}. ${vp.example}`)}
                            className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 4 && (
            <div className="space-y-6">
              {(['A', 'B'] as const).map((m) => {
                const story = STORY_PASSAGES[m];
                return (
                  <article
                    key={m}
                    className="rounded-xl border border-slate-200 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-900">
                          {story.title}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {story.subtitle} · {story.indonesianTitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          soundEngine.speakEnglish(
                            story.sections.flatMap((s) => s.paragraphs).join(' ')
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                        Listen to Story
                      </button>
                    </div>

                    {story.sections.map((sec) => (
                      <div key={sec.structureLabel} className="space-y-1.5">
                        <p className="text-xs font-bold text-emerald-800">
                          {sec.structureLabel} — {sec.indonesianLabel}
                        </p>
                        {sec.paragraphs.map((p, idx) => (
                          <p key={idx} className="text-sm leading-relaxed text-slate-700">
                            {p}
                          </p>
                        ))}
                      </div>
                    ))}

                    <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs font-medium text-amber-950">
                      Moral Value: {story.moralValue}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
