import { useMemo } from 'react';
import { motion } from 'motion/react';
import { BarChart3, GraduationCap, Users } from 'lucide-react';
import type { SchoolClass, TestResultRow } from '../types';
import { ClassBarChart } from './Charts';

type Group = {
  key: string;
  label: string;
  sublabel: string;
  count: number;
  avgPercentage: number;
  avgGrade: number;
  correct: number;
  totalQuestions: number;
};

function average(values: number[]) {
  return values.length ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10 : 0;
}

function buildGroups(rows: TestResultRow[], keyFn: (row: TestResultRow) => { key: string; label: string; sublabel: string }) {
  const map = new Map<string, Group & { percentages: number[]; grades: number[] }>();
  for (const row of rows) {
    const base = keyFn(row);
    const current = map.get(base.key) || {
      ...base,
      count: 0,
      avgPercentage: 0,
      avgGrade: 0,
      correct: 0,
      totalQuestions: 0,
      percentages: [],
      grades: [],
    };
    current.count += 1;
    current.correct += Number(row.correct_count || 0);
    current.totalQuestions += Number(row.total_questions || 0);
    current.percentages.push(Number(row.percentage || 0));
    const grade = Number(row.grade || 0);
    if (grade >= 2 && grade <= 5) current.grades.push(grade);
    current.avgPercentage = average(current.percentages);
    current.avgGrade = average(current.grades);
    map.set(base.key, current);
  }
  return Array.from(map.values());
}

export function ResultsAnalytics({ results, classes }: { results: TestResultRow[]; classes: SchoolClass[] }) {
  const classGrade = useMemo(() => new Map(classes.map((item) => [item.id, Number(item.grade_level || 0)])), [classes]);

  const studentGroups = useMemo(
    () =>
      buildGroups(results, (row) => ({
        key: String(row.student_id),
        label: `${row.first_name} ${row.last_name}`.trim(),
        sublabel: `${row.class_name} · ${row.student_code}`,
      })).sort((a, b) => b.avgPercentage - a.avgPercentage),
    [results]
  );

  const classGroups = useMemo(
    () =>
      buildGroups(results, (row) => ({
        key: String(row.class_id),
        label: row.class_name,
        sublabel: `${classGrade.get(row.class_id) || 0}-sinf`,
      })).sort((a, b) => b.avgPercentage - a.avgPercentage),
    [results, classGrade]
  );

  const gradeGroups = useMemo(() => {
    const base = Array.from({ length: 7 }, (_, idx) => idx + 5).map((grade) => ({ grade, rows: [] as TestResultRow[] }));
    for (const row of results) {
      const grade = classGrade.get(row.class_id) || Number(row.class_name.match(/\d+/)?.[0] || 0);
      const target = base.find((item) => item.grade === grade);
      if (target) target.rows.push(row);
    }
    return base.map(({ grade, rows }) => {
      const groups = buildGroups(rows, () => ({ key: String(grade), label: `${grade}-sinf`, sublabel: 'Maktab' }));
      return groups[0] || {
        key: String(grade),
        label: `${grade}-sinf`,
        sublabel: 'Maktab',
        count: 0,
        avgPercentage: 0,
        avgGrade: 0,
        correct: 0,
        totalQuestions: 0,
      };
    });
  }, [results, classGrade]);

  const sections = [
    {
      key: 'students',
      title: 'Har bir o‘quvchi',
      icon: Users,
      rows: studentGroups,
      empty: 'O‘quvchi natijalari hali mavjud emas',
    },
    {
      key: 'classes',
      title: 'Har bir sinf',
      icon: BarChart3,
      rows: classGroups,
      empty: 'Sinf natijalari hali mavjud emas',
    },
    {
      key: 'grades',
      title: '5–11 sinflar maktab kesimi',
      icon: GraduationCap,
      rows: gradeGroups,
      empty: 'Maktab natijalari hali mavjud emas',
    },
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600">Analytics</p>
          <h3 className="text-xl font-bold text-slate-950">Natijalar diagrammasi</h3>
          <p className="text-sm text-slate-500 mt-1">Har bir o‘quvchi, sinf va 5–11 sinflar bo‘yicha o‘rtacha foiz.</p>
        </div>
        <span className="rounded-full border border-white/80 bg-white/75 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
          {results.length} ta natija
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {sections.map((section, sectionIdx) => {
          const Icon = section.icon;
          return (
            <motion.div
              key={section.key}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: sectionIdx * 0.07, duration: 0.35 }}
              className="glass-surface-strong rounded-[1.65rem] p-5 border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]"
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/15 to-indigo-500/15 text-indigo-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h4 className="font-semibold text-slate-950">{section.title}</h4>
              </div>
              <ClassBarChart
                data={section.rows.map((row) => ({
                  label: row.label,
                  value: row.avgPercentage,
                  sublabel: `${row.count} natija · ${row.avgGrade || 0} baho`,
                }))}
                emptyText={section.empty}
              />
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
