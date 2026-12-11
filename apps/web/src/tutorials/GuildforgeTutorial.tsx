import {useEffect,useReducer,useRef,useState} from 'react';
import type {RulesLocale} from '../Rules';
import {createGuildforgeTutorial,guildforgeTutorialReducer,guildforgeTutorialView} from './guildforge-model';
import './guildforge-tutorial.css';

const copies={
 en:{title:'Guildforge: Your first commission',opening:'Open the market to turn your Rivets into coins.',shopping:'Buy a Bench Seal. It goes to your discard pile and earns renown at the end of the game.',market:'Open market',buy:'Buy Bench Seal',rivet:'Rivet',seal:'Bench Seal',hand:'Your hand',coins:'Coins',buys:'Buys',stock:'Seals in stock',offer:'Bench Seal: {cost} coins · {points} renown',done:'Commission acquired',result:'Your Bench Seal is in your discard pile. It adds {points} renown to your final score.',skip:'Skip lesson',skipped:'Lesson skipped',retry:'Try again',language:'Lesson language'},
 de:{title:'Guildforge: Dein erster Auftrag',opening:'Öffne den Markt, um deine Nieten in Münzen umzuwandeln.',shopping:'Kaufe ein Werkbanksiegel. Es kommt auf deinen Ablagestapel und bringt bei Spielende Ruhm.',market:'Markt öffnen',buy:'Werkbanksiegel kaufen',rivet:'Niete',seal:'Werkbanksiegel',hand:'Deine Handkarten',coins:'Münzen',buys:'Käufe',stock:'Siegel im Vorrat',offer:'Werkbanksiegel: {cost} Münzen · {points} Ruhm',done:'Auftrag erworben',result:'Dein Werkbanksiegel liegt auf dem Ablagestapel. Bei Spielende bringt es dir {points} Ruhm.',skip:'Lektion überspringen',skipped:'Lektion übersprungen',retry:'Erneut versuchen',language:'Sprache der Lektion'},
 vi:{title:'Guildforge: Đơn đặt hàng đầu tiên',opening:'Mở chợ để đổi đinh tán lấy xu.',shopping:'Mua một Dấu Xưởng. Lá bài vào chồng bài bỏ và cho điểm danh vọng khi kết thúc ván.',market:'Mở chợ',buy:'Mua Dấu Xưởng',rivet:'Đinh tán',seal:'Dấu Xưởng',hand:'Bài trên tay',coins:'Xu',buys:'Lượt mua',stock:'Dấu trong kho',offer:'Dấu Xưởng: {cost} xu · {points} điểm danh vọng',done:'Đã mua đơn đặt hàng',result:'Dấu Xưởng nằm trong chồng bài bỏ và sẽ cộng {points} điểm danh vọng vào điểm cuối ván.',skip:'Bỏ qua bài học',skipped:'Đã bỏ qua bài học',retry:'Thử lại',language:'Ngôn ngữ bài học'},
};
export default function GuildforgeTutorial({initialLocale='en'}:{initialLocale?:RulesLocale}){
  const [locale,setLocale]=useState<RulesLocale>(initialLocale);
  const [state,dispatch]=useReducer(guildforgeTutorialReducer,0,createGuildforgeTutorial);
  const view=guildforgeTutorialView(state),t=copies[locale];
  const control=useRef<HTMLButtonElement>(null),result=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    if(view.status!=='playing')result.current?.focus();
    else if(view.attempt || view.revision)control.current?.focus();
  },[view.attempt,view.status,view.revision]);
  const act=(type:'market'|'buy')=>dispatch({type,attempt:view.attempt,revision:view.revision});
  return <main className="guildforge-lesson" lang={locale}>
    <h1>{t.title}</h1>
    <label>{t.language} <select value={locale} onChange={event=>setLocale(event.target.value as RulesLocale)}><option value="en">English</option><option value="de">Deutsch</option><option value="vi">Tiếng Việt</option></select></label>
    {view.status==='playing'?<>
      <p>{view.canMarket?t.opening:t.shopping}</p>
      <h2>{t.hand}</h2><ul className="guildforge-lesson-hand">{view.hand.map((card,index)=><li key={index}>{card==='rivet'?t.rivet:t.seal}</li>)}</ul>
      <dl><div><dt>{t.coins}</dt><dd>{view.coins}</dd></div><div><dt>{t.buys}</dt><dd>{view.buys}</dd></div><div><dt>{t.stock}</dt><dd>{view.stock}</dd></div></dl>
      {!view.canMarket&&<p>{t.offer.replace('{cost}',String(view.cost)).replace('{points}',String(view.points))}</p>}
      <div className="guildforge-lesson-actions">
        <button ref={control} disabled={!view.canMarket&&!view.canBuy} onClick={()=>act(view.canMarket?'market':'buy')}>{view.canMarket?t.market:t.buy}</button>
        <button onClick={()=>dispatch({type:'skip'})}>{t.skip}</button>
      </div>
    </>:<>
      <h2 ref={result} tabIndex={-1}>{view.status==='done'?t.done:t.skipped}</h2>
      {view.status==='done'&&<p>{t.result.replace('{points}',String(view.renown))}</p>}
      <button onClick={()=>dispatch({type:'retry'})}>{t.retry}</button>
    </>}
  </main>;
}
