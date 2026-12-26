import type { Charter, Terrain } from '@opentaverns/ink-and-ridge/client';
import type { SupportedLocale } from './i18n/registry';

export const inkRidgeText: Record<SupportedLocale, {
  title: string;
  round: string;
  draw: string;
  locked: string;
  waiting: string;
  spectator: string;
  terrains: Record<Terrain, string>;
  charters: Record<Charter, string>;
  chartersLabel: string;
  yourSheet: string;
  emptyCell: string;
  score: string;
  playAgain: string;
  winner: string;
  shared: string;
  standings: string;
}> = {
  en: {
    title: 'Ink & Ridge',
    round: 'Round',
    draw: 'Draw',
    locked: 'Locked — waiting for others',
    waiting: 'Choosing…',
    spectator: 'Observing the survey.',
    terrains: { forest: 'Forest', river: 'River', ridge: 'Ridge', village: 'Village' },
    charters: {
      'corner-forest': 'Corner Forest (+4)',
      'center-village': 'Center Village (+4)',
      'ridge-line': '2+ Ridge Line (+4)',
      'river-span': 'River Span (+4)',
    },
    chartersLabel: 'Public charters',
    yourSheet: 'Your 4×4 survey sheet',
    emptyCell: 'Empty',
    score: 'pts',
    playAgain: 'Play again',
    winner: 'Winner',
    shared: 'Shared victory',
    standings: 'Survey standings',
  },
  de: {
    title: 'Ink & Ridge',
    round: 'Runde',
    draw: 'Zeichne',
    locked: 'Gesichert – warte auf andere',
    waiting: 'Wählt…',
    spectator: 'Du beobachtest die Vermessung.',
    terrains: { forest: 'Wald', river: 'Fluss', ridge: 'Grat', village: 'Dorf' },
    charters: {
      'corner-forest': 'Eckwald (+4)',
      'center-village': 'Zentrumsdorf (+4)',
      'ridge-line': '2+ Gratlinie (+4)',
      'river-span': 'Flussbrücke (+4)',
    },
    chartersLabel: 'Offene Urkunden',
    yourSheet: 'Dein 4×4-Vermessungsblatt',
    emptyCell: 'Frei',
    score: 'Pkt.',
    playAgain: 'Nochmal spielen',
    winner: 'Sieg',
    shared: 'Geteilter Sieg',
    standings: 'Zwischenstand',
  },
  vi: {
    title: 'Ink & Ridge',
    round: 'Vòng',
    draw: 'Vẽ',
    locked: 'Đã khóa — chờ người khác',
    waiting: 'Đang chọn…',
    spectator: 'Đang xem bản đồ khảo sát.',
    terrains: { forest: 'Rừng', river: 'Sông', ridge: 'Sống núi', village: 'Làng' },
    charters: {
      'corner-forest': 'Rừng ở góc (+4)',
      'center-village': 'Làng trung tâm (+4)',
      'ridge-line': '2+ Sống núi (+4)',
      'river-span': 'Dải sông xuyên (+4)',
    },
    chartersLabel: 'Hiến chương công khai',
    yourSheet: 'Bảng khảo sát 4×4 của bạn',
    emptyCell: 'Trống',
    score: 'điểm',
    playAgain: 'Chơi lại',
    winner: 'Chiến thắng',
    shared: 'Đồng chiến thắng',
    standings: 'Bảng điểm',
  },
  fr: {
    title: 'Ink & Ridge',
    round: 'Manche',
    draw: 'Tracer',
    locked: 'Verrouillé — attente des autres',
    waiting: 'Choix…',
    spectator: 'Observation du relevé.',
    terrains: { forest: 'Forêt', river: 'Rivière', ridge: 'Crête', village: 'Village' },
    charters: {
      'corner-forest': 'Forêt d’angle (+4)',
      'center-village': 'Village central (+4)',
      'ridge-line': 'Ligne de 2+ crêtes (+4)',
      'river-span': 'Traversée rivière (+4)',
    },
    chartersLabel: 'Chartes publiques',
    yourSheet: 'Votre grille 4×4',
    emptyCell: 'Vide',
    score: 'pts',
    playAgain: 'Rejouer',
    winner: 'Vainqueur',
    shared: 'Victoire partagée',
    standings: 'Classement',
  },
  es: {
    title: 'Ink & Ridge',
    round: 'Ronda',
    draw: 'Dibujar',
    locked: 'Bloqueado — esperando al resto',
    waiting: 'Eligiendo…',
    spectator: 'Observando el mapa.',
    terrains: { forest: 'Bosque', river: 'Río', ridge: 'Cresta', village: 'Aldea' },
    charters: {
      'corner-forest': 'Bosque en esquina (+4)',
      'center-village': 'Aldea central (+4)',
      'ridge-line': 'Línea 2+ crestas (+4)',
      'river-span': 'Cruce de río (+4)',
    },
    chartersLabel: 'Cartas públicas',
    yourSheet: 'Tu hoja 4×4',
    emptyCell: 'Vacío',
    score: 'pts',
    playAgain: 'Jugar de nuevo',
    winner: 'Ganador',
    shared: 'Victoria compartida',
    standings: 'Clasificación',
  },
};
