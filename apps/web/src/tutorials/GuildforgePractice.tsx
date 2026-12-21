import {useEffect, useRef, useState} from 'react';
import {cardIds, spec, type Action, type Card} from '@opentaverns/guildforge/client';
import {cardName, text, type Locale} from '../guildforge-text';
import {createGuildforgePractice, guildforgePracticeView, learner, playGuildforgePractice} from './guildforge-practice-model';
import {PracticeDifficultyBar, type BotDifficulty} from './PracticeDifficultyBar';
import './guildforge-practice.css';

const copy = {
  en:{title:'Guildforge solo practice',exit:'Back to game shelf',language:'Language',intro:'Play twelve rounds against a local opponent. No table is created and no results are saved.',you:'You',opponent:'Practice opponent',restart:'New practice match'},
  de:{title:'Guildforge: Solo-Übung',exit:'Zur Spieleauswahl',language:'Sprache',intro:'Spiele zwölf Runden gegen einen lokalen Gegner. Es wird kein Tisch erstellt und kein Ergebnis gespeichert.',you:'Du',opponent:'Übungsgegner',restart:'Neue Übungspartie'},
  vi:{title:'Guildforge: Luyện tập một mình',exit:'Về kệ trò chơi',language:'Ngôn ngữ',intro:'Chơi mười hai vòng với đối thủ trên thiết bị này. Không tạo bàn hay lưu kết quả.',you:'Bạn',opponent:'Đối thủ luyện tập',restart:'Ván luyện tập mới'},
};
export default function GuildforgePractice({initialLocale='en'}:{initialLocale?:Locale}){
  const [locale,setLocale]=useState(initialLocale),[difficulty,setDifficulty]=useState<BotDifficulty>('standard'),[game,setGame]=useState(()=>createGuildforgePractice(42,'standard'));
  const status=useRef<HTMLHeadingElement>(null),focus=useRef(false);
  const c=copy[locale],t=text[locale],v=guildforgePracticeView(game),legal=v.self?.legal??[],over=v.phase==='GAME_OVER';
  const displayName=(id:string)=>id===learner?c.you:c.opponent;
  useEffect(()=>{if(focus.current){status.current?.focus();focus.current=false;}},[game]);
  const act=(action:Action)=>{focus.current=true;setGame(current=>current===game?playGuildforgePractice(current,action,difficulty):current);};
  const description=(card:Card)=>{
    const s=spec(card),e=s.effect;
    return [
      s.value ? t.coins+' +'+s.value : '', s.renown ? t.renown+' '+s.renown : '',
      e?.draw ? t.cardDraw+' '+e.draw : '', e?.actions ? t.actions+' +'+e.actions : '',
      e?.coins ? t.coins+' +'+e.coins : '', e?.buys ? t.buys+' +'+e.buys : '',
      e?.choice==='barter'?t.choiceBarter:e?.choice==='grant'?t.choiceGrant:'',
    ].filter(Boolean).join(' · ');
  };
  const button=(action:Action,label:string)=><button onClick={()=>act(action)}>{label}</button>;
  const cards=(entries:Card[],market:boolean)=><ul className="gfp-cards">{entries.map(card=>{
    const action=legal.find(a=>'card' in a&&a.card===card&&(market?a.type==='BUY'||a.type==='CHOOSE'&&v.pending==='grant':a.type==='PLAY'||a.type==='CHOOSE'&&v.pending==='barter'));
    const label=action?.type==='BUY'?t.buy:action?.type==='PLAY'?t.play:v.pending==='grant'?t.gain:t.barter;
    const name=cardName(card,locale),count=v.self?.hand.filter(held=>held===card).length??0;
    return <li key={card}><strong>{name}{!market&&count>1?' ×'+count:''}</strong><p>{description(card)}</p>
      {market&&<p>{t.cost}: {spec(card).cost} · {v.market[card]===0?t.sold:t.stock+': '+v.market[card]}</p>}
      {action&&button(action,label+': '+name)}</li>;
  })}</ul>;
  const controls=legal.filter(a=>a.type==='MARKET'||a.type==='END'||a.type==='CHOOSE'&&a.card===null);
  return <main className="gfp" lang={locale}>
    <header><a href="/#collection">{c.exit}</a><label>{c.language} <select aria-label={c.language} value={locale} onChange={event=>setLocale(event.currentTarget.value as Locale)}>
      <option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option>
    </select></label></header>
    <h1>{c.title}</h1><p>{c.intro}</p>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale}/>
    <h2 tabIndex={-1} ref={status}>{over?t.results:t.round+' '+v.round+' / 12'}</h2>
    {over?<><p>{v.winners.length>1?t.shared:t.winner}: {v.winners.map(displayName).join(' · ')}</p>
      <ul>{[...v.players].sort((a,b)=>(b.score??0)-(a.score??0)).map(p=><li key={p.id}>{displayName(p.id)}: {t.renown} {p.score}</li>)}</ul>
      <button onClick={()=>{focus.current=true;setGame(createGuildforgePractice((game.seed+1)>>>0,difficulty));}}>{c.restart}</button></>:<>
      <section aria-label={t.table}><h3>{v.phase==='ACTION'?t.workshop:v.phase==='MARKET'?t.market:t.choice}</h3>
        <p>{t.actions}: {v.actions} · {t.buys}: {v.buys} · {t.coins}: {v.coins}</p>
        <p>{v.phase==='ACTION'?t.workshopHelp:v.phase==='MARKET'?t.marketHelp:v.pending==='barter'?t.choiceBarter:t.choiceGrant}</p>
        <div className="gfp-controls">{controls.map(a=><span key={a.type}>{button(a,a.type==='MARKET'?t.enterMarket:a.type==='END'?t.end:t.skip)}</span>)}</div>
        <p>{c.opponent}: {t.cards} {v.players.find(p=>p.id!==learner)?.handCount}</p></section>
      <section aria-label={t.hand}><h3>{t.hand}</h3>{v.self?.hand.length?cards([...new Set(v.self.hand)],false):<p>{t.handEmpty}</p>}</section>
      <details open={v.phase==='MARKET'||v.pending==='grant'}><summary>{t.market}</summary>{cards(cardIds.filter(card=>v.market[card]!==undefined),true)}</details>
      <details><summary>{t.rules}</summary><p>{t.rulesDeck}</p><p>{t.rulesWin}</p></details>
    </>}
  </main>;
}
