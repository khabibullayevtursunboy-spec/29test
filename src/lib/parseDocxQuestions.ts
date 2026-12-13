import mammoth from 'mammoth';
import type { TeacherQuestionDraft } from '../types';
import { normalizeOptionStrings } from './parseOptions';

function guessTitleFromFilename(name: string): string {
  const base = name.replace(/\.[^.]+$/i, '').trim();
  return base.length > 0 ? base.slice(0, 200) : 'Word fayldan test';
}

function isQuestionLine(line: string): boolean {
  return /^\d{1,4}[\.\)]\s+\S/.test(line.trim());
}

function isOptionLine(line: string): boolean {
  const t = line.trim();
  if (/^[A-Za-zА-Яа-яЁё]\s*[\)\.\:]\s*\S/.test(t)) return true;
  if (/^\d{1,2}\s*[\)\.\:]\s*\S/.test(t)) return true;
  if (/^[-–—•●]\s+\S/.test(t)) return true;
  return false;
}

/**
 * Client-side parsing: extracts text from .docx (mammoth) and splits into questions/options.
 * No network / no AI.
 */
export async function parseDocxFileToDrafts(file: File): Promise<{
  title: string;
  questions: TeacherQuestionDraft[];
  warnings: string[];
}> {
  const warnings: string[] = [];
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  const raw = (result.value || '').replace(/\r\n/g, '\n');
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    warnings.push('Hujjatdan yetarli matn topilmadi.');
    return { title: guessTitleFromFilename(file.name), questions: [], warnings };
  }

  const questions: TeacherQuestionDraft[] = [];
  let currentQ: string[] = [];
  let currentOpts: string[] = [];

  const flush = () => {
    if (currentQ.length === 0 && currentOpts.length === 0) return;
    const qText = currentQ.join(' ').trim();
    if (!qText) {
      currentQ = [];
      currentOpts = [];
      return;
    }
    const optTexts = normalizeOptionStrings(currentOpts);
    if (optTexts.length >= 2) {
      questions.push({
        questionType: 'single_choice',
        questionText: qText,
        points: 1,
        correctTextAnswer: '',
        options: optTexts.map((optionText, i) => ({ optionText, isCorrect: i === 0 })),
      });
    } else {
      warnings.push(`Savol o‘tkazib yuborildi (variantlar kam): "${qText.slice(0, 60)}${qText.length > 60 ? '…' : ''}"`);
    }
    currentQ = [];
    currentOpts = [];
  };

  for (const line of lines) {
    if (isQuestionLine(line)) {
      flush();
      currentQ.push(line.replace(/^\d{1,4}[\.\)]\s*/, '').trim());
      continue;
    }
    if (isOptionLine(line)) {
      currentOpts.push(line);
      continue;
    }
    if (currentOpts.length > 0) {
      currentOpts[currentOpts.length - 1] += ' ' + line;
    } else if (currentQ.length > 0) {
      currentQ[currentQ.length - 1] += ' ' + line;
    } else {
      currentQ.push(line);
    }
  }
  flush();

  if (result.messages && result.messages.length > 0) {
    warnings.push(`Hujjat o‘qishda ogohlantirishlar bor (${result.messages.length} ta). Natijani tekshiring.`);
  }
  if (questions.length === 0) {
    warnings.push('Savollar topilmadi. Format: "1. Savol..." va "A) ..." yoki "1) ..." qatorlari bo‘lsin.');
  }

  return {
    title: guessTitleFromFilename(file.name),
    questions: questions.slice(0, 80),
    warnings,
  };
}
