import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { STORY_PASSAGES } from '../data/questions';
import { AnswerRecord, Question, StationMeta } from '../types/game';
import { soundEngine } from '../utils/audio';

interface ChallengeModalProps {
  station: StationMeta;
  questions: Question[];
  existingRecords: Record<string, AnswerRecord>;
  onRecordAnswer: (record: AnswerRecord) => void;
  onClose: () => void;
}

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  station,
  questions,
  existingRecords,
  onRecordAnswer,
  onClose,
}) => {
  // Find first unanswered question, or start at 0 if reviewing
  const initialIdx = useMemo(() => {
    const idx = questions.findIndex((q) => !existingRecords[q.id]);
    return idx >= 0 ? idx : 0;
  }, [questions, existingRecords]);

  const [qIndex, setQIndex] = useState(initialIdx);
  const [showHint, setShowHint] = useState(false);
  const [showStoryDrawer, setShowStoryDrawer] = useState(false);

  // Format-specific interactive states
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [shortInput, setShortInput] = useState<string>('');
  const [scramblePicked, setScramblePicked] = useState<number[]>([]);
  const [matchSelectedLeft, setMatchSelectedLeft] = useState<string | null>(null);
  const [matchMap, setMatchMap] = useState<Record<string, string>>({});
  const [sequenceOrder, setSequenceOrder] = useState<string[]>([]);

  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    message: string;
    points: number;
  } | null>(null);

  const question = questions[qIndex];
  const alreadyRecord = existingRecords[question.id];

  // Reset per-question interaction state
  const resetQuestionInputs = (nextQ: Question) => {
    setSelectedOption('');
    setShortInput('');
    setScramblePicked([]);
    setMatchSelectedLeft(null);
    setMatchMap({});
    setSequenceOrder(nextQ.sequenceItems ? nextQ.sequenceItems.map((s) => s.id) : []);
    setShowHint(false);
    setFeedback(null);
  };

  // Initialize sequenceOrder on mount or q change if needed
  React.useEffect(() => {
    if (question.format === 'sequence' && question.sequenceItems && sequenceOrder.length === 0) {
      setSequenceOrder(question.sequenceItems.map((s) => s.id));
    }
  }, [question, sequenceOrder.length]);

  const shuffledRightMatch = useMemo(() => {
    if (!question.matchPairs) return [];
    const arr = question.matchPairs.map((p) => p.right);
    // Deterministic gentle shuffle by length/char so order differs from left column
    return [...arr].sort((a, b) => a.localeCompare(b));
  }, [question]);

  const handleCheck = () => {
    if (alreadyRecord || feedback) return;

    let isCorrect = false;
    let studentAnswerText = '';

    if (question.format === 'multiple-choice' || question.format === 'true-false') {
      if (!selectedOption) return;
      studentAnswerText = selectedOption;
      isCorrect = selectedOption === question.correctAnswer;
    } else if (question.format === 'short-answer') {
      const cleaned = shortInput.trim().toLowerCase();
      if (!cleaned) return;
      studentAnswerText = shortInput.trim();
      const accepted = question.acceptableAnswers ?? [question.correctAnswer.toLowerCase()];
      isCorrect = accepted.includes(cleaned);
    } else if (question.format === 'scramble') {
      if (!question.scrambledWords || scramblePicked.length !== question.scrambledWords.length) return;
      studentAnswerText = scramblePicked.map((i) => question.scrambledWords![i]).join(' ');
      isCorrect =
        studentAnswerText.trim().toLowerCase() === question.correctAnswer.trim().toLowerCase();
    } else if (question.format === 'match') {
      if (!question.matchPairs || Object.keys(matchMap).length < question.matchPairs.length) return;
      const allCorrect = question.matchPairs.every((p) => matchMap[p.id] === p.right);
      studentAnswerText = question.matchPairs
        .map((p) => `${p.left} → ${matchMap[p.id] || '?'}`)
        .join('; ');
      isCorrect = allCorrect;
    } else if (question.format === 'sequence') {
      if (!question.correctSequenceIds || !question.sequenceItems) return;
      isCorrect = question.correctSequenceIds.every((id, idx) => sequenceOrder[idx] === id);
      studentAnswerText = sequenceOrder
        .map((id) => question.sequenceItems!.find((s) => s.id === id)?.text ?? '')
        .join(' → ');
    }

    const pointsEarned = isCorrect ? 10 : 0;
    if (isCorrect) soundEngine.playCorrect();
    else soundEngine.playWrong();

    setFeedback({
      isCorrect,
      message: question.explanation,
      points: pointsEarned,
    });

    onRecordAnswer({
      questionId: question.id,
      level: question.level,
      prompt: question.prompt,
      studentAnswer: studentAnswerText,
      correctAnswer:
        question.format === 'match'
          ? question.matchPairs!.map((p) => `${p.left} → ${p.right}`).join('; ')
          : question.format === 'sequence'
          ? question.correctSequenceIds!
              .map((id) => question.sequenceItems!.find((s) => s.id === id)?.text ?? '')
              .join(' → ')
          : question.correctAnswer,
      isCorrect,
      usedHint: showHint,
      pointsEarned,
      explanation: question.explanation,
    });
  };

  const canSubmit = (() => {
    if (alreadyRecord || feedback) return false;
    if (question.format === 'multiple-choice' || question.format === 'true-false')
      return Boolean(selectedOption);
    if (question.format === 'short-answer') return shortInput.trim().length > 0;
    if (question.format === 'scramble')
      return scramblePicked.length === (question.scrambledWords?.length ?? 0);
    if (question.format === 'match')
      return Object.keys(matchMap).length === (question.matchPairs?.length ?? 0);
    if (question.format === 'sequence') return sequenceOrder.length > 0;
    return false;
  })();

  const moveSequenceItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sequenceOrder.length) return;
    const copy = [...sequenceOrder];
    const tmp = copy[index];
    copy[index] = copy[target];
    copy[target] = tmp;
    setSequenceOrder(copy);
    soundEngine.playClick();
  };

  const passage = question.mission ? STORY_PASSAGES[question.mission] : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6">
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {station.npcName} · {question.category}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {station.title}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-num text-xs font-semibold text-slate-600">
              Question {qIndex + 1} / {questions.length}
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              aria-label="Close challenge"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Question Navigator Dots */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-2.5">
          <div className="flex items-center gap-1.5">
            {questions.map((q, idx) => {
              const rec = existingRecords[q.id];
              const isActive = idx === qIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setQIndex(idx);
                    resetQuestionInputs(q);
                  }}
                  className={`h-7 min-w-[2rem] rounded-md px-2 font-mono-num text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-700 text-white'
                      : rec?.isCorrect
                      ? 'bg-emerald-100 text-emerald-800'
                      : rec && !rec.isCorrect
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {passage && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowStoryDrawer((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {showStoryDrawer ? 'Hide Story' : 'Read Story'}
              </button>
            )}
            {question.pronounceText && (
              <button
                type="button"
                onClick={() => soundEngine.speakEnglish(question.pronounceText!)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                Listen
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Optional Collapsible Reading Passage in Level 4 */}
          {passage && showStoryDrawer && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {passage.title}
                </h3>
                <span className="text-xs text-slate-500">{passage.indonesianTitle}</span>
              </div>
              {passage.sections.map((sec) => (
                <div key={sec.structureLabel} className="space-y-1.5">
                  <p className="text-xs font-bold text-sky-900">
                    {sec.structureLabel} — {sec.indonesianLabel}
                  </p>
                  {sec.paragraphs.map((p, i) => (
                    <p key={i} className="text-slate-700 leading-relaxed">
                      {p}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Prompt */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="capitalize">{question.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span>10 points</span>
            </div>
            <h3 className="font-display text-xl font-bold text-slate-900 leading-snug">
              {question.prompt}
            </h3>
            {question.contextSentence && (
              <p className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-sm italic text-slate-700">
                “{question.contextSentence}”
              </p>
            )}
          </div>

          {/* Indonesian Hint & English Definition */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowHint((h) => !h);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHint ? 'Hide Hint' : 'Show Meaning / Indonesian Hint'}
            </button>
          </div>

          {showHint && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs sm:text-sm text-amber-950 space-y-1">
              {question.englishDefinition && (
                <p>
                  <span className="font-semibold">Definition:</span> {question.englishDefinition}
                </p>
              )}
              <p>
                <span className="font-semibold">Petunjuk (ID):</span> {question.indonesianHint}
              </p>
            </div>
          )}

          {/* Already answered notice */}
          {alreadyRecord && !feedback && (
            <div
              className={`rounded-xl border p-4 text-sm space-y-1.5 ${
                alreadyRecord.isCorrect
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {alreadyRecord.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-700" />
                )}
                <span>
                  {alreadyRecord.isCorrect
                    ? 'Answered Correctly (+10 pts)'
                    : 'Previously Answered Incorrectly'}
                </span>
              </div>
              <p>
                <span className="font-semibold">Your answer:</span> {alreadyRecord.studentAnswer}
              </p>
              <p>
                <span className="font-semibold">Correct answer:</span> {alreadyRecord.correctAnswer}
              </p>
              <p className="text-slate-700 pt-1">{alreadyRecord.explanation}</p>
            </div>
          )}

          {/* Interactive Inputs when not yet answered */}
          {!alreadyRecord && (
            <div className="space-y-3">
              {/* Multiple Choice / True False */}
              {(question.format === 'multiple-choice' || question.format === 'true-false') &&
                question.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {question.options.map((opt, i) => {
                      const letter = String.fromCharCode(65 + i);
                      const isPicked = selectedOption === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedOption(opt);
                          }}
                          className={`flex items-center gap-3 rounded-xl border p-3.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                            isPicked
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                              : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono-num text-xs font-bold ${
                              isPicked
                                ? 'bg-emerald-700 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {letter}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

              {/* Short Answer */}
              {question.format === 'short-answer' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    disabled={Boolean(feedback)}
                    value={shortInput}
                    onChange={(e) => setShortInput(e.target.value)}
                    placeholder="Type your English answer here..."
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              )}

              {/* Word Scramble */}
              {question.format === 'scramble' && question.scrambledWords && (
                <div className="space-y-4">
                  <div className="min-h-[3.5rem] rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap gap-2 items-center">
                    {scramblePicked.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        Click the words below in order to build the sentence...
                      </span>
                    ) : (
                      scramblePicked.map((wordIdx, pos) => (
                        <button
                          key={`${wordIdx}-${pos}`}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => {
                            soundEngine.playClick();
                            setScramblePicked((prev) => prev.filter((_, idx) => idx !== pos));
                          }}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          {question.scrambledWords![wordIdx]}
                        </button>
                      ))
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {question.scrambledWords.map((w, idx) => {
                      const used = scramblePicked.includes(idx);
                      return (
                        <button
                          key={`${w}-${idx}`}
                          type="button"
                          disabled={used || Boolean(feedback)}
                          onClick={() => {
                            soundEngine.playClick();
                            setScramblePicked((prev) => [...prev, idx]);
                          }}
                          className={`rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                            used
                              ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-default'
                              : 'border-slate-300 bg-white text-slate-800 hover:bg-emerald-50 hover:border-emerald-400'
                          }`}
                        >
                          {w}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Pairs */}
              {question.format === 'match' && question.matchPairs && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Click an item on the left, then click its match on the right:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      {question.matchPairs.map((pair) => {
                        const assigned = matchMap[pair.id];
                        const isActive = matchSelectedLeft === pair.id;
                        return (
                          <button
                            key={pair.id}
                            type="button"
                            disabled={Boolean(feedback)}
                            onClick={() => {
                              soundEngine.playClick();
                              setMatchSelectedLeft(pair.id);
                            }}
                            className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              isActive
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                                : assigned
                                ? 'border-sky-300 bg-sky-50 text-slate-900'
                                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            <span>{pair.left}</span>
                            {assigned && (
                              <span className="text-xs font-medium text-sky-800">
                                → {assigned}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2">
                      {shuffledRightMatch.map((rightText) => {
                        const isUsed = Object.values(matchMap).includes(rightText);
                        return (
                          <button
                            key={rightText}
                            type="button"
                            disabled={Boolean(feedback) || !matchSelectedLeft}
                            onClick={() => {
                              if (!matchSelectedLeft) return;
                              soundEngine.playClick();
                              setMatchMap((prev) => ({
                                ...prev,
                                [matchSelectedLeft]: rightText,
                              }));
                              setMatchSelectedLeft(null);
                            }}
                            className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                              isUsed
                                ? 'border-sky-200 bg-sky-50/70 text-sky-900 font-medium'
                                : matchSelectedLeft
                                ? 'border-amber-300 bg-amber-50/50 text-slate-900 hover:bg-amber-50'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            {rightText}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Chronological Sequencing */}
              {question.format === 'sequence' && question.sequenceItems && (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-500">
                    Use the Up / Down arrows to put the events in the correct order (1 → {sequenceOrder.length}):
                  </p>
                  {sequenceOrder.map((id, idx) => {
                    const item = question.sequenceItems!.find((s) => s.id === id);
                    if (!item) return null;
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-3 text-sm text-slate-800">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono-num text-xs font-bold text-slate-700">
                            {idx + 1}
                          </span>
                          <span>{item.text}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || Boolean(feedback)}
                            onClick={() => moveSequenceItem(idx, -1)}
                            aria-label="Move up"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sequenceOrder.length - 1 || Boolean(feedback)}
                            onClick={() => moveSequenceItem(idx, 1)}
                            aria-label="Move down"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Immediate Feedback Banner */}
          {feedback && (
            <div
              className={`rounded-xl border p-4 space-y-2 ${
                feedback.isCorrect
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display text-base font-bold">
                  {feedback.isCorrect ? (
                    <>
                      <Sparkles className="h-5 w-5 text-emerald-700" />
                      <span>Great Job! +10 Points</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-rose-700" />
                      <span>Not Quite Right</span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-sm leading-relaxed text-slate-800">
                {feedback.message}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-4 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Back to 3D World
          </button>

          <div className="flex items-center gap-2">
            {!alreadyRecord && !feedback ? (
              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleCheck}
                className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-45 transition-colors cursor-pointer"
              >
                Check Answer
              </button>
            ) : qIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  const next = qIndex + 1;
                  setQIndex(next);
                  resetQuestionInputs(questions[next]);
                }}
                className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                Next Question
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                }}
                className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700 transition-colors cursor-pointer"
              >
                Finish Station
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
