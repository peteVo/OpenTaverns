import { useEffect, useRef, useState } from 'react';
import { gameCatalog, type GameId } from '@opentaverns/game-catalog';
import type { SupportedLocale } from './i18n/registry';
import './rules.css';

export type RulesGame = GameId;
export type RulesLocale = 'en' | 'de' | 'vi';
type SheetLocale = RulesLocale | 'fr' | 'es';
type Section = { id: string; title: string; paragraphs: readonly string[]; example?: string };
export type RulesData = { title: string; summary: string; quick: readonly string[]; sections: readonly Section[] };

const rulesCache = new Map<string, RulesData>();

const labels: Record<SheetLocale, { eyebrow: string; close: string; nav: string; quick: string; back: string; rules: string; details: string; loading: string }> = {
  en: { eyebrow: 'OPEN TAVERNS / HOW TO PLAY', close: 'Close', nav: 'Rules sections', quick: 'Quick rules', back: '↑ Back to quick rules', rules: 'rules', details: 'rule details', loading: 'Loading rules…' },
  de: { eyebrow: 'OPEN TAVERNS / SPIELANLEITUNG', close: 'Schließen', nav: 'Regelabschnitte', quick: 'Kurzregeln', back: '↑ Zurück zu den Kurzregeln', rules: 'Regeln', details: 'Regeldetails', loading: 'Regeln werden geladen…' },
  vi: { eyebrow: 'OPEN TAVERNS / CÁCH CHƠI', close: 'Đóng', nav: 'Các mục luật chơi', quick: 'Luật nhanh', back: '↑ Trở lại luật nhanh', rules: 'luật chơi', details: 'chi tiết luật chơi', loading: 'Đang tải luật chơi…' },
  fr: { eyebrow: 'OPEN TAVERNS / RÈGLES DU JEU', close: 'Fermer', nav: 'Sections', quick: 'Règles rapides', back: '↑ Retour aux règles rapides', rules: 'règles', details: 'détails des règles', loading: 'Chargement des règles…' },
  es: { eyebrow: 'OPEN TAVERNS / REGLAS DEL JUEGO', close: 'Cerrar', nav: 'Secciones', quick: 'Reglas rápidas', back: '↑ Volver a reglas rápidas', rules: 'reglas', details: 'detalles de las reglas', loading: 'Cargando reglas…' },
};

const toSheetLocale = (locale: SupportedLocale): SheetLocale =>
  locale === 'de' || locale === 'vi' || locale === 'fr' || locale === 'es' ? locale : 'en';

async function loadRules(gameId: RulesGame, rawLocale: SupportedLocale): Promise<RulesData> {
  const sheetLocale = toSheetLocale(rawLocale);
  const key = `${gameId}:${sheetLocale}`;
  const cached = rulesCache.get(key);
  if (cached) return cached;

  if (sheetLocale === 'fr') {
    const loaded = (await import('./i18n/rules-fr')).frenchRules[gameId];
    rulesCache.set(key, loaded);
    return loaded;
  }
  if (sheetLocale === 'es') {
    const loaded = (await import('./i18n/rules-es')).spanishRules[gameId];
    rulesCache.set(key, loaded);
    return loaded;
  }
  const locale: RulesLocale = sheetLocale;

  let loaded: RulesData;
  switch (gameId) {
    case 'hearthlands': loaded = (await import('@opentaverns/hearthlands/rules')).rulesByLanguage[locale]; break;
    case 'saigon-grid': loaded = (await import('@opentaverns/saigon-grid/rules')).rulesByLanguage[locale]; break;
    case 'blackout': loaded = (await import('@opentaverns/blackout/rules')).rulesByLanguage[locale]; break;
    case 'tidecall': loaded = (await import('@opentaverns/tidecall/rules')).rulesByLanguage[locale]; break;
    case 'werewolf': loaded = (await import('@opentaverns/werewolf/rules')).rulesByLanguage[locale]; break;
    case 'mosaic': loaded = (await import('@opentaverns/mosaic/rules')).rulesByLanguage[locale]; break;
    case 'wildways': loaded = (await import('@opentaverns/wildways/rules')).rulesByLanguage[locale]; break;
    case 'night-transit': loaded = (await import('@opentaverns/night-transit/rules')).rulesByLanguage[locale]; break;
    case 'starloom': loaded = (await import('@opentaverns/starloom/rules')).rulesByLanguage[locale]; break;
    case 'clockwork-couriers': loaded = (await import('@opentaverns/clockwork-couriers/rules')).rulesByLanguage[locale]; break;
    case 'cipher': {
      const c = (await import('./cipher-text')).cipherText[locale];
      loaded = {
        title: c.title,
        summary: c.sub,
        quick: [c.hint, c.pick],
        sections: [{ id: 'key', title: c.key, paragraphs: [{ en: 'Only clue writers see the key. Find all your team’s words; uncovering the trap loses the game.', de: 'Nur Hinweisgeber sehen den Schlüssel. Findet alle Wörter eures Teams; wer die Falle aufdeckt, verliert.', vi: 'Chỉ người ra gợi ý thấy bảng mã. Tìm hết từ của đội; lật trúng bẫy sẽ thua.' }[locale]] }],
      };
      break;
    }
    case 'guildforge': {
      const g = (await import('./guildforge-text')).text[locale];
      loaded = { title: 'Guildforge', summary: g.rulesDeck, quick: [g.workshopHelp, g.marketHelp], sections: [{ id: 'end', title: g.renown, paragraphs: [g.rulesWin] }] };
      break;
    }
    case 'collector': {
      const cl = (await import('./collector-text')).collectorText[locale];
      loaded = { title: cl.title, summary: cl.rulesSummary, quick: cl.rulesQuick, sections: [{ id: 'scoring', title: cl.rulesScoringTitle, paragraphs: [cl.rulesScoring] }] };
      break;
    }
    case 'labyrinth': {
      const lb = (await import('./labyrinth-text')).labyrinthText[locale];
      loaded = { title: lb.title, summary: lb.rulesSummary, quick: lb.rulesQuick, sections: [{ id: 'relics', title: lb.rulesRelicsTitle, paragraphs: [lb.rulesRelics] }] };
      break;
    }
    case 'deepvault': {
      const dv = (await import('./deepvault-text')).deepvaultText[locale];
      loaded = { title: dv.title, summary: dv.rulesSummary, quick: dv.rulesQuick, sections: [{ id: 'hazards', title: dv.rulesHazardsTitle, paragraphs: [dv.rulesHazards] }] };
      break;
    }
    case 'watchtower': loaded = (await import('@opentaverns/watchtower/rules')).rulesByLanguage[locale]; break;
    case 'ink-and-ridge': loaded = (await import('@opentaverns/ink-and-ridge/rules')).rulesByLanguage[locale]; break;
    case 'gilded-bid': loaded = (await import('@opentaverns/gilded-bid/rules')).rulesByLanguage[locale]; break;
    case 'crownlands': loaded = (await import('@opentaverns/crownlands/rules')).rulesByLanguage[locale]; break;
    case 'telegraph': loaded = (await import('@opentaverns/telegraph/rules')).rulesByLanguage[locale]; break;
    case 'railwright': loaded = (await import('@opentaverns/railwright/rules')).rulesByLanguage[locale]; break;
    case 'millbrook': loaded = (await import('@opentaverns/millbrook/rules')).rulesByLanguage[locale]; break;
    case 'marketbell': loaded = (await import('@opentaverns/marketbell/rules')).rulesByLanguage[locale]; break;
    case 'ironbridge': loaded = (await import('@opentaverns/ironbridge/rules')).rulesByLanguage[locale]; break;
    case 'lanterns': loaded = (await import('@opentaverns/lanterns/rules')).rulesByLanguage[locale]; break;
    case 'chalice': loaded = (await import('@opentaverns/chalice/rules')).rulesByLanguage[locale]; break;
    case 'scriptorium': loaded = (await import('@opentaverns/scriptorium/rules')).rulesByLanguage[locale]; break;
    case 'courtyard': loaded = (await import('@opentaverns/courtyard/rules')).rulesByLanguage[locale]; break;
    case 'beacon': loaded = (await import('@opentaverns/beacon/rules')).rulesByLanguage[locale]; break;
    case 'compass': loaded = (await import('@opentaverns/compass/rules')).rulesByLanguage[locale]; break;
  }
  rulesCache.set(key, loaded);
  return loaded;
}

export function RulesSheet({ gameId, section, onClose, locale = 'en' }: { gameId: RulesGame; section?: string; onClose: () => void; locale?: SupportedLocale }) {
  const ref = useRef<HTMLDialogElement>(null);
  const sheetLocale = toSheetLocale(locale);
  const [current, setCurrent] = useState(section || 'top');
  const [rules, setRules] = useState<RulesData | null>(() => rulesCache.get(`${gameId}:${sheetLocale}`) ?? null);
  const rulesLanguage = sheetLocale;
  const text = labels[sheetLocale];
  const dialogTitle = rules?.title ?? gameCatalog[gameId].name;

  useEffect(() => {
    let active = true;
    const cached = rulesCache.get(`${gameId}:${sheetLocale}`);
    if (cached) {
      setRules(cached);
      return;
    }
    setRules(null);
    void loadRules(gameId, sheetLocale).then(loaded => {
      if (active) setRules(loaded);
    });
    return () => { active = false; };
  }, [gameId, sheetLocale]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    const article = dialog?.querySelector('article');
    if (!dialog || !article || !rules) return;

    const updateCurrent = () => {
      const marker = article.getBoundingClientRect().top + 34;
      const sections = Array.from(article.querySelectorAll<HTMLElement>('[data-rules-section]'));
      const active = [...sections].reverse().find(item => item.getBoundingClientRect().top <= marker) ?? sections[0];
      const end = article.scrollHeight - article.clientHeight;
      const sectionAtMarker = end > 0 && article.scrollTop >= end - 1 ? sections.at(-1) : active;
      if (sectionAtMarker) setCurrent(sectionAtMarker.dataset.rulesSection || 'top');
    };
    article.addEventListener('scroll', updateCurrent, { passive: true });
    requestAnimationFrame(() => {
      if (section && section !== 'top') {
        const target = dialog.querySelector<HTMLElement>(`#rules-${CSS.escape(section)}`);
        target?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }
      updateCurrent();
    });
    return () => article.removeEventListener('scroll', updateCurrent);
  }, [section, rules]);

  function go(id: string, instant = false) {
    const target = ref.current?.querySelector<HTMLElement>(`#rules-${CSS.escape(id)}`);
    target?.scrollIntoView({ block: 'start', behavior: instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    setCurrent(id);
  }

  return <dialog ref={ref} className={`ot-rules ot-rules-${gameId}`} lang={locale} aria-label={`${dialogTitle} ${text.rules}`} onClose={onClose}>
    <div className="ot-rules-head"><span>{text.eyebrow}</span><button type="button" autoFocus onClick={() => ref.current?.close()} aria-label={`${text.close} ${text.rules}`}>{text.close} ×</button></div>
    {rules ? <div className="ot-rules-layout">
      <nav aria-label={text.nav}>
        <label className="ot-rules-picker">{text.nav}
          <select value={current} onChange={event => go(event.target.value, true)}>
            <option value="top">{text.quick}</option>
            {rules.sections.map(item => <option key={item.id} value={item.id} lang={rulesLanguage}>{item.title}</option>)}
          </select>
        </label>
        <button type="button" className={current === 'top' ? 'active' : ''} aria-current={current === 'top' ? 'location' : undefined} onClick={() => go('top')}>{text.quick}</button>
        {rules.sections.map(item => <button type="button" key={item.id} lang={rulesLanguage} className={current === item.id ? 'active' : ''} aria-current={current === 'top' ? undefined : current === item.id ? 'location' : undefined} onClick={() => go(item.id)}>{item.title}</button>)}
      </nav>
      <article tabIndex={0} aria-label={`${rules.title} ${text.details}`}>
        <section id="rules-top" data-rules-section="top">
          <h2 lang={rulesLanguage}>{rules.title}</h2><p className="ot-rules-summary" lang={rulesLanguage}>{rules.summary}</p><h3>{text.quick}</h3>
          <ol lang={rulesLanguage}>{rules.quick.map(line => <li key={line}>{line}</li>)}</ol>
        </section>
        {rules.sections.map(item => <section key={item.id} id={`rules-${item.id}`} data-rules-section={item.id} lang={rulesLanguage}>
          <h3>{item.title}</h3>{item.paragraphs.map(p => <p key={p}>{p}</p>)}{item.example && <aside>{item.example}</aside>}
        </section>)}
        <button type="button" className="ot-rules-top" onClick={() => go('top')}>{text.back}</button>
      </article>
    </div> : <p role="status" className="ot-rules-summary" style={{ padding: '24px' }}>{text.loading}</p>}
  </dialog>;
}

export function RulesButton({ gameId, label = 'Rules', className, locale }: { gameId: RulesGame; label?: string; className?: string; locale?: SupportedLocale }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>{open && <RulesSheet gameId={gameId} onClose={() => setOpen(false)} locale={locale} />}</>;
}
