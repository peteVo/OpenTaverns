import type { RulesLocale } from '../Rules';
import './practice-difficulty.css';

export type BotDifficulty = 'casual' | 'standard';

const copy: Record<RulesLocale, { label: string; casual: string; standard: string }> = {
  en: { label: 'Bot level', casual: 'Casual', standard: 'Standard' },
  de: { label: 'Bot-Stufe', casual: 'Locker', standard: 'Standard' },
  vi: { label: 'Độ khó máy', casual: 'Nhẹ nhàng', standard: 'Tiêu chuẩn' },
};

export function PracticeDifficultyBar({
  difficulty,
  onChange,
  locale,
}: {
  difficulty: BotDifficulty;
  onChange: (next: BotDifficulty) => void;
  locale: RulesLocale;
}) {
  const t = copy[locale];
  return (
    <div className="practice-difficulty" role="group" aria-label={t.label}>
      <span className="practice-difficulty-label">{t.label}:</span>
      {(['casual', 'standard'] as const).map(level => (
        <button
          key={level}
          type="button"
          aria-pressed={difficulty === level}
          onClick={() => onChange(level)}
        >
          {t[level]}
        </button>
      ))}
    </div>
  );
}
