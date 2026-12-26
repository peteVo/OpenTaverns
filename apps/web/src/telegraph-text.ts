import type { PatternShape, SignalType } from '@opentaverns/telegraph/client';
import type { SupportedLocale } from './i18n/registry';

export const telegraphText: Record<SupportedLocale, {
  title: string;
  round: string;
  turn: string;
  target: string;
  boardLabel: string;
  signals: Record<SignalType, string>;
  shapes: Record<PatternShape, string>;
  handLabel: string;
  rotateLabel: string;
  swapHint: string;
  swapReset: string;
  waiting: string;
  spectator: string;
  standings: string;
  score: string;
  patterns: string;
  winner: string;
  shared: string;
  playAgain: string;
}> = {
  en: {
    title: 'Telegraph',
    round: 'Round',
    turn: 'Turn',
    target: 'Target',
    boardLabel: '4×4 relay board',
    signals: { dot: 'Dot', dash: 'Dash', pulse: 'Pulse', relay: 'Relay' },
    shapes: { 'line-3': '3 in a line', 'square-2x2': '2×2 square', 'l-shape': 'L-shape (3 in 2×2)', 'diag-3': '3 diagonal' },
    handLabel: 'Your secret patterns',
    rotateLabel: 'Rotate 2×2 clockwise',
    swapHint: 'Tap two adjacent tiles to swap them, or rotate a 2×2 relay block.',
    swapReset: 'Clear selection',
    waiting: 'Waiting for rival operator…',
    spectator: 'Observing the telegraph desk.',
    standings: 'Operators',
    score: 'pts',
    patterns: 'patterns',
    winner: 'Winner',
    shared: 'Shared victory',
    playAgain: 'Play again',
  },
  de: {
    title: 'Telegraph',
    round: 'Runde',
    turn: 'Am Zug',
    target: 'Ziel',
    boardLabel: '4×4-Relaisfeld',
    signals: { dot: 'Punkt', dash: 'Strich', pulse: 'Puls', relay: 'Relais' },
    shapes: { 'line-3': '3 in einer Reihe', 'square-2x2': '2×2-Quadrat', 'l-shape': 'L-Form (3 in 2×2)', 'diag-3': '3 diagonal' },
    handLabel: 'Deine geheimen Muster',
    rotateLabel: '2×2 im Uhrzeigersinn drehen',
    swapHint: 'Tippe zwei benachbarte Felder zum Tauschen an oder drehe einen 2×2-Block.',
    swapReset: 'Auswahl löschen',
    waiting: 'Warte auf anderen Betrieb…',
    spectator: 'Du beobachtest das Telegrafenamt.',
    standings: 'Funker',
    score: 'Pkt.',
    patterns: 'Muster',
    winner: 'Sieg',
    shared: 'Geteilter Sieg',
    playAgain: 'Nochmal spielen',
  },
  vi: {
    title: 'Telegraph',
    round: 'Vòng',
    turn: 'Lượt',
    target: 'Mục tiêu',
    boardLabel: 'Bảng rơ-le 4×4',
    signals: { dot: 'Chấm', dash: 'Gạch', pulse: 'Xung', relay: 'Rơ-le' },
    shapes: { 'line-3': '3 thẳng hàng', 'square-2x2': 'Vuông 2×2', 'l-shape': 'Chữ L (3 trong 2×2)', 'diag-3': '3 chéo' },
    handLabel: 'Các mẫu bí mật của bạn',
    rotateLabel: 'Xoay 2×2 theo chiều kim đồng hồ',
    swapHint: 'Chạm hai ô kề nhau để hoán đổi, hoặc xoay một khối 2×2.',
    swapReset: 'Bỏ chọn',
    waiting: 'Chờ điện báo viên khác…',
    spectator: 'Đang quan sát bàn điện báo.',
    standings: 'Điện báo viên',
    score: 'điểm',
    patterns: 'mẫu',
    winner: 'Chiến thắng',
    shared: 'Đồng chiến thắng',
    playAgain: 'Chơi lại',
  },
  fr: {
    title: 'Telegraph',
    round: 'Manche',
    turn: 'Tour',
    target: 'Cible',
    boardLabel: 'Grille relais 4×4',
    signals: { dot: 'Point', dash: 'Trait', pulse: 'Pulsation', relay: 'Relais' },
    shapes: { 'line-3': '3 en ligne', 'square-2x2': 'Carré 2×2', 'l-shape': 'Forme L (3 en 2×2)', 'diag-3': '3 en diagonale' },
    handLabel: 'Vos motifs secrets',
    rotateLabel: 'Pivoter 2×2 (horaire)',
    swapHint: 'Touchez deux tuiles adjacentes pour échanger, ou pivotez un bloc 2×2.',
    swapReset: 'Effacer',
    waiting: 'En attente de l’opérateur…',
    spectator: 'Observation du poste.',
    standings: 'Opérateurs',
    score: 'pts',
    patterns: 'motifs',
    winner: 'Vainqueur',
    shared: 'Victoire partagée',
    playAgain: 'Rejouer',
  },
  es: {
    title: 'Telegraph',
    round: 'Ronda',
    turn: 'Turno',
    target: 'Objetivo',
    boardLabel: 'Tablero relé 4×4',
    signals: { dot: 'Punto', dash: 'Raya', pulse: 'Pulso', relay: 'Relé' },
    shapes: { 'line-3': '3 en línea', 'square-2x2': 'Cuadrado 2×2', 'l-shape': 'Forma L (3 en 2×2)', 'diag-3': '3 diagonal' },
    handLabel: 'Tus patrones secretos',
    rotateLabel: 'Rotar 2×2 horario',
    swapHint: 'Toca dos fichas adyacentes para intercambiarlas o rota un bloque 2×2.',
    swapReset: 'Limpiar',
    waiting: 'Esperando al operador…',
    spectator: 'Observando el telégrafo.',
    standings: 'Operadores',
    score: 'pts',
    patterns: 'patrones',
    winner: 'Ganador',
    shared: 'Victoria compartida',
    playAgain: 'Jugar de nuevo',
  },
};
