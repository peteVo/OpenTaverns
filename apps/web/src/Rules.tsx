import { useEffect, useRef, useState } from 'react';
import { cipherText } from './cipher-text';
import { text as guildText } from './guildforge-text';
import { collectorText } from './collector-text';
import { labyrinthText } from './labyrinth-text';
import { deepvaultText } from './deepvault-text';
import type { GameId } from '@opentaverns/game-catalog';
import { rules as hearthlandsRules } from '@opentaverns/hearthlands/rules';
import { rules as saigonGridRules } from '@opentaverns/saigon-grid/rules';
import { rules as blackoutRules } from '@opentaverns/blackout/rules';
import { rules as tidecallRules } from '@opentaverns/tidecall/rules';
import { rules as werewolfRules } from '@opentaverns/werewolf/rules';
import { rules as mosaicRules } from '@opentaverns/mosaic/rules';
import { rulesByLanguage as wildwaysRulesByLanguage } from '@opentaverns/wildways/rules';
import { rulesByLanguage as nightRulesByLanguage } from '@opentaverns/night-transit/rules';
import { rulesByLanguage as starloomRulesByLanguage } from '@opentaverns/starloom/rules';
import { rulesByLanguage as clockworkRulesByLanguage } from '@opentaverns/clockwork-couriers/rules';
import './rules.css';

export type RulesGame = GameId;
export type RulesLocale = 'en' | 'de' | 'vi';
type Section = { id: string; title: string; paragraphs: readonly string[]; example?: string };
type Rules = { title: string; summary: string; quick: readonly string[]; sections: readonly Section[] };
const content: Record<Exclude<RulesGame, 'cipher' | 'guildforge' | 'collector' | 'labyrinth' | 'deepvault' | 'wildways' | 'clockwork-couriers' | 'starloom' | 'night-transit'>, Rules> = { hearthlands: hearthlandsRules, 'saigon-grid': saigonGridRules, blackout: blackoutRules, tidecall: tidecallRules, werewolf: werewolfRules, mosaic: mosaicRules };
const labels: Record<RulesLocale, { eyebrow: string; close: string; nav: string; quick: string; back: string; rules: string; details: string }> = {
  en: { eyebrow: 'OPEN TAVERNS / HOW TO PLAY', close: 'Close', nav: 'Rules sections', quick: 'Quick rules', back: '↑ Back to quick rules', rules: 'rules', details: 'rule details' },
  de: { eyebrow: 'OPEN TAVERNS / SPIELANLEITUNG', close: 'Schließen', nav: 'Regelabschnitte', quick: 'Kurzregeln', back: '↑ Zurück zu den Kurzregeln', rules: 'Regeln', details: 'Regeldetails' },
  vi: { eyebrow: 'OPEN TAVERNS / CÁCH CHƠI', close: 'Đóng', nav: 'Các mục luật chơi', quick: 'Luật nhanh', back: '↑ Trở lại luật nhanh', rules: 'luật chơi', details: 'chi tiết luật chơi' },
};

export function RulesSheet({ gameId, section, onClose, locale = 'en' }: { gameId: RulesGame; section?: string; onClose: () => void; locale?: RulesLocale }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState(section || 'top');
  const c=cipherText[locale], g=guildText[locale], cl=collectorText[locale], lb=labyrinthText[locale], dv=deepvaultText[locale];
  const rules: Rules = gameId === 'cipher' ? {title:c.title, summary:c.sub, quick:[c.hint,c.pick], sections:[{id:'key',title:c.key,paragraphs:[{en:'Only clue writers see the key. Find all your team’s words; uncovering the trap loses the game.',de:'Nur Hinweisgeber sehen den Schlüssel. Findet alle Wörter eures Teams; wer die Falle aufdeckt, verliert.',vi:'Chỉ người ra gợi ý thấy bảng mã. Tìm hết từ của đội; lật trúng bẫy sẽ thua.'}[locale]]}]} : gameId === 'guildforge' ? {title:'Guildforge',summary:g.rulesDeck,quick:[g.workshopHelp,g.marketHelp],sections:[{id:'end',title:g.renown,paragraphs:[g.rulesWin]}]} : gameId === 'collector' ? {title:cl.title,summary:cl.rulesSummary,quick:cl.rulesQuick,sections:[{id:'scoring',title:cl.rulesScoringTitle,paragraphs:[cl.rulesScoring]}]} : gameId === 'labyrinth' ? {title:lb.title,summary:lb.rulesSummary,quick:lb.rulesQuick,sections:[{id:'relics',title:lb.rulesRelicsTitle,paragraphs:[lb.rulesRelics]}]} : gameId === 'deepvault' ? {title:dv.title,summary:dv.rulesSummary,quick:dv.rulesQuick,sections:[{id:'hazards',title:dv.rulesHazardsTitle,paragraphs:[dv.rulesHazards]}]} : gameId === 'night-transit' ? nightRulesByLanguage[locale] : gameId === 'starloom' ? starloomRulesByLanguage[locale] : gameId === 'clockwork-couriers' ? clockworkRulesByLanguage[locale] : gameId === 'wildways' ? wildwaysRulesByLanguage[locale] : content[gameId];
  const rulesLanguage = Object.hasOwn(content, gameId) ? 'en' : locale;
  const text = labels[locale];

  useEffect(() => {
    const dialog = ref.current;
    const article = dialog?.querySelector('article');
    if (!dialog || !article) return;
    if (!dialog.open) dialog.showModal();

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
  }, [section]);

  function go(id: string, instant = false) {
    const target = ref.current?.querySelector<HTMLElement>(`#rules-${CSS.escape(id)}`);
    target?.scrollIntoView({ block: 'start', behavior: instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    setCurrent(id);
  }

  return <dialog ref={ref} className={`ot-rules ot-rules-${gameId}`} lang={locale} aria-label={`${rules.title} ${text.rules}`} onClose={onClose}>
    <div className="ot-rules-head"><span>{text.eyebrow}</span><button type="button" autoFocus onClick={() => ref.current?.close()} aria-label={`${text.close} ${text.rules}`}>{text.close} ×</button></div>
    <div className="ot-rules-layout">
      <nav aria-label={text.nav}>
        <label className="ot-rules-picker">{text.nav}
          <select value={current} onChange={event => go(event.target.value, true)}>
            <option value="top">{text.quick}</option>
            {rules.sections.map(item => <option key={item.id} value={item.id} lang={rulesLanguage}>{item.title}</option>)}
          </select>
        </label>
        <button type="button" className={current === 'top' ? 'active' : ''} aria-current={current === 'top' ? 'location' : undefined} onClick={() => go('top')}>{text.quick}</button>
        {rules.sections.map(item => <button type="button" key={item.id} lang={rulesLanguage} className={current === item.id ? 'active' : ''} aria-current={current === item.id ? 'location' : undefined} onClick={() => go(item.id)}>{item.title}</button>)}
      </nav>
      <article tabIndex={0} aria-label={`${rules.title} ${text.details}`}>
        <section id="rules-top" data-rules-section="top">
          <h2 lang={rulesLanguage}>{rules.title}</h2><p className="ot-rules-summary" lang={rulesLanguage}>{rules.summary}</p><h3>{text.quick}</h3>
          <ol lang={rulesLanguage}>{rules.quick.map(line => <li key={line}>{line}</li>)}</ol>
        </section>
        {rules.sections.map(item => <section key={item.id} id={`rules-${item.id}`} data-rules-section={item.id} lang={rulesLanguage}>
          <h3>{item.title}</h3>{item.paragraphs.map(text => <p key={text}>{text}</p>)}{item.example && <aside>{item.example}</aside>}
        </section>)}
        <button type="button" className="ot-rules-top" onClick={() => go('top')}>{text.back}</button>
      </article>
    </div>
  </dialog>;
}

export function RulesButton({ gameId, label = 'Rules', className, locale }: { gameId: RulesGame; label?: string; className?: string; locale?: RulesLocale }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>{open && <RulesSheet gameId={gameId} onClose={() => setOpen(false)} locale={locale} />}</>;
}
