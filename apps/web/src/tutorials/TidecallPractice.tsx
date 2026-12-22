import {useEffect,useRef,useState} from 'react';
import type {RulesLocale} from '../Rules';
import {createTidecallPractice,learner,playTidecallPractice,tidecallPracticeView} from './tidecall-practice-model';
import {tidecallLessonText} from './tidecall-tutorial-text';
import {PracticeDifficultyBar,type BotDifficulty} from './PracticeDifficultyBar';
import './tidecall-practice.css';

const en={title:'Tidecall solo practice',local:'Play ten rounds against two local opponents. No table is created and no results are saved.',you:'You',opponent:'Opponent',round:'Round',score:'Score',tricks:'Tricks won',forecast:'Forecast',hidden:'Not revealed',compass:'Compass: adjust your forecast once per match',keep:'Keep forecast',play:'Play a card that follows the lead suit when possible.',continue:'Continue',winner:'Winner',restart:'New practice match',complete:'Match complete',tide:'Current tide',dominant:'Dominant suit',none:'None',high:'Highest eligible card wins.',low:'Lowest card in the lead suit wins.',switch:'Wave dominates the first half, Reef the second.',shift:'The last winning suit dominates the next trick.',result:'Round scoring',change:'Points this round',forecastPrompt:'How many tricks will you win this round?'};
const words:Record<RulesLocale,typeof en>={en,
 de:{title:'Tidecall: Solo-Übung',local:'Spiele zehn Runden gegen zwei lokale Gegner. Es wird kein Tisch erstellt und kein Ergebnis gespeichert.',you:'Du',opponent:'Gegner',round:'Runde',score:'Punkte',tricks:'Gewonnene Stiche',forecast:'Vorhersage',hidden:'Nicht aufgedeckt',compass:'Kompass: Passe deine Vorhersage einmal pro Partie an',keep:'Vorhersage behalten',play:'Spiele möglichst eine Karte der angespielten Farbe.',continue:'Weiter',winner:'Gewinner',restart:'Neue Übungspartie',complete:'Partie beendet',tide:'Aktuelle Gezeit',dominant:'Trumpffarbe',none:'Keine',high:'Die höchste gültige Karte gewinnt.',low:'Die niedrigste Karte der angespielten Farbe gewinnt.',switch:'Welle ist in der ersten Hälfte Trumpf, Riff in der zweiten.',shift:'Die letzte Gewinnerfarbe wird im nächsten Stich Trumpf.',result:'Rundenwertung',change:'Punkte in dieser Runde',forecastPrompt:'Wie viele Stiche wirst du in dieser Runde gewinnen?'},
 vi:{title:'Tidecall: Luyện tập một mình',local:'Chơi mười vòng với hai đối thủ trên thiết bị này. Không tạo bàn hay lưu kết quả.',you:'Bạn',opponent:'Đối thủ',round:'Vòng',score:'Điểm',tricks:'Số lượt thắng',forecast:'Dự đoán',hidden:'Chưa công bố',compass:'La bàn: Điều chỉnh dự đoán một lần mỗi ván',keep:'Giữ nguyên dự đoán',play:'Đánh bài theo chất dẫn nếu có thể.',continue:'Tiếp tục',winner:'Người thắng',restart:'Ván luyện tập mới',complete:'Ván đấu kết thúc',tide:'Thủy triều hiện tại',dominant:'Chất chủ',none:'Không có',high:'Lá hợp lệ cao nhất thắng.',low:'Lá thấp nhất theo chất dẫn thắng.',switch:'Sóng là chất chủ ở nửa đầu, Rạn ở nửa sau.',shift:'Chất thắng trước đó là chất chủ của lượt kế tiếp.',result:'Tính điểm vòng',change:'Điểm vòng này',forecastPrompt:'Bạn sẽ thắng bao nhiêu lượt trong vòng này?'},
};
export default function TidecallPractice({initialLocale='en'}:{initialLocale?:RulesLocale}){
 const [locale,setLocale]=useState(initialLocale),[difficulty,setDifficulty]=useState<BotDifficulty>('standard'),[game,setGame]=useState(()=>createTidecallPractice(42));
 const heading=useRef<HTMLHeadingElement>(null),moveFocus=useRef(false);
 const t=words[locale],l=tidecallLessonText[locale],v=tidecallPracticeView(game),self=v.self!;
 useEffect(()=>{if(moveFocus.current){heading.current?.focus();moveFocus.current=false;}},[v.revision]);
 const act=(input:Parameters<typeof playTidecallPractice>[2])=>{moveFocus.current=true;setGame(g=>playTidecallPractice(g,v.revision,input,difficulty));};
 const name=(id:string)=>id===learner?t.you:t.opponent+' '+(id==='bot-a'?1:2);
 const card=(c:typeof self.hand[number])=>l.suits[c.suit]+' '+c.rank;
 const currentScore=v.phase==='ROUND_SCORING'?v.rounds.at(-1):undefined;
 return <main className="tcp" lang={locale}>
  <header><a href="/#collection">{l.exit}</a><label>{l.language} <select value={locale} onChange={e=>setLocale(e.currentTarget.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label></header>
  <h1>{t.title}</h1><p>{t.local}</p>
  <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
  <h2 tabIndex={-1} ref={heading}>{v.phase==='MATCH_OVER'?t.complete:`${t.round} ${v.round} / ${v.maxRounds}`}</h2>
  {v.tide&&<p><b>{t.tide}:</b> {v.tide.rule==='SWITCH'?t.switch:v.tide.rule==='SHIFT'?t.shift:v.tide.rule==='LOW'?t.low:t.high} {t.dominant}: {v.trick.dominant?l.suits[v.trick.dominant]:t.none}</p>}
  <ul className="tcp-players">{v.players.map(p=><li key={p.id}><strong>{name(p.id)}</strong><br/>{t.forecast}: {p.forecast??t.hidden}<br/>{t.tricks}: {p.tricks}<br/>{t.score}: {p.score}</li>)}</ul>
  {v.trick.cards.length>0&&<section><h3>{l.trick} {v.trick.number}</h3><ul>{v.trick.cards.map(p=><li key={p.card.id}>{name(p.player)}: {card(p.card)}</li>)}</ul>{v.trick.winner&&<p>{t.winner}: {name(v.trick.winner)}</p>}</section>}
  {currentScore&&<section><h3>{t.result}</h3><ul>{currentScore.scores.map(s=><li key={s.player}>{name(s.player)}: {t.change} {s.delta>=0?'+':''}{s.delta}</li>)}</ul></section>}
  {v.phase==='MATCH_OVER'?<><p>{t.winner}: {v.winners.map(name).join(' · ')}</p><button onClick={()=>{moveFocus.current=true;setGame(createTidecallPractice((game.startSeed+1)>>>0));}}>{t.restart}</button></>:<>
   {v.phase==='FORECAST_REQUIRED'?<section><h3>{t.forecastPrompt}</h3><div className="tcp-options">{Array.from({length:v.handSize+1},(_,n)=><button key={n} onClick={()=>act({type:'forecast',value:n})}>{n}</button>)}</div></section>:
    v.phase==='COMPASS_REQUIRED'?<section><h3>{t.compass}</h3><p>{t.forecast}: {self.forecast}</p><div className="tcp-options">{([-1,0,1] as const).filter(n=>self.forecast!+n>=0&&self.forecast!+n<=v.handSize).map(n=><button key={n} onClick={()=>act({type:'compass',value:n})}>{n===0?t.keep:n>0?'+1':'−1'}</button>)}</div></section>:
    v.phase==='TRICK_PLAY'?<p>{t.play}</p>:<button onClick={()=>act({type:'continue'})}>{t.continue}</button>}
   {self.hand.length>0&&<section><h3>{l.hand}</h3><ul className="tcp-options tcp-hand">{self.hand.map(c=><li key={c.id}>{v.phase==='TRICK_PLAY'?<button disabled={!self.legalCards.includes(c.id)} onClick={()=>act({type:'card',id:c.id})}>{card(c)}</button>:<span>{card(c)}</span>}</li>)}</ul></section>}
  </>}
 </main>;
}
