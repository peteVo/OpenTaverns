import type { GameId } from '@opentaverns/game-catalog';

export function CatalogueArt({ game }: { game: GameId }) {
  return <svg className="club-cover-art" viewBox="0 0 320 198" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {game === 'cipher' && <g><path fill="#182739" d="M0 0h320v198H0z"/><g transform="rotate(-9 160 110)">{Array.from({length:15},(_,i)=><g key={i} transform={`translate(${19+(i%5)*57} ${40+Math.floor(i/5)*42})`}><rect width="49" height="34" rx="3" fill={i===6?'#e4ad55':i===9?'#aabde8':'#e5d7b9'}/><path d="M8 22h28m-28-6h18" stroke="#394152" strokeWidth="2"/></g>)}</g></g>}
    {game === 'guildforge' && <g><path fill="#213b36" d="M0 0h320v198H0z"/><g fill="#e9c988" stroke="#71442d" strokeWidth="4"><rect x="76" y="34" width="93" height="130" rx="6" transform="rotate(-14 122 99)"/><rect x="148" y="34" width="93" height="130" rx="6" transform="rotate(13 194 99)"/></g><path fill="#693e2d" d="M127 86h64l-12 17-11 3-2 14h13v6h-46v-6h13l-2-14-14-4-18-14z"/><path fill="#edb65a" d="m163 42 5 15 13 5-13 5-5 15-6-15-13-5 13-5z"/></g>}
    {game === 'collector' && <g><path fill="#3a2822" d="M0 0h320v198H0z"/><g stroke="#d9b26f" strokeWidth="3" fill="#efe3cb"><rect x="34" y="30" width="76" height="138" rx="4"/><rect x="122" y="30" width="76" height="138" rx="4"/><rect x="210" y="30" width="76" height="138" rx="4"/></g><polygon points="72,62 94,86 85,126 59,126 50,86" fill="#c77b24"/><path d="M160 58c-20 14-26 42 0 70 26-28 20-56 0-70z" fill="#3f7349"/><polygon points="248,60 274,122 222,122" fill="#82467c"/><path d="M24 176h272" stroke="#d9b26f" strokeWidth="4"/></g>}
    {game === 'labyrinth' && <g><path fill="#183246" d="M0 0h320v198H0z"/><g fill="none" stroke="#dce7f0" strokeWidth="14" strokeLinecap="square"><path d="M40 40h100v50h60V40h80"/><path d="M40 90v68h70v-30h110v30h60V90"/><path d="M160 128V70"/></g><circle cx="40" cy="40" r="10" fill="#e5ad4c"/><circle cx="280" cy="158" r="10" fill="#d96e52"/><path d="M160 128l10-16 10 16-10 16z" fill="#e5ad4c"/></g>}
    {game === 'deepvault' && <g><path fill="#211813" d="M0 0h320v198H0z"/><path d="M0 140 65 78l42 42 54-76 58 84 44-40 57 52v58H0z" fill="#4f3728"/><path d="M0 164 80 126l70 28 75-32 95 42v34H0z" fill="#2e2119"/><circle cx="160" cy="96" r="24" fill="#e0a943"/><polygon points="160,64 176,96 160,128 144,96" fill="#fff0c9"/><path d="M126 166h68v10h-68z" fill="#d9a14c"/></g>}
    {game === 'watchtower' && <g><path fill="#1b2c3b" d="M0 0h320v198H0z"/><circle cx="242" cy="48" r="20" fill="#f0d98c"/><path d="M0 156 90 112l90 36 80-40 60 28v62H0z" fill="#2b4257"/><rect x="134" y="64" width="52" height="96" fill="#c7b99e"/><path d="M126 64h68v14h-68z" fill="#9a8b71"/><rect x="148" y="38" width="24" height="26" fill="#e67f35"/><polygon points="160,24 178,44 142,44" fill="#fff1b8"/><rect x="150" y="128" width="20" height="32" rx="10" fill="#1e2a35"/></g>}
    {game === 'ink-and-ridge' && <g><path fill="#ede4ce" d="M0 0h320v198H0z"/><path d="M0 130c55-35 95-15 150-50s110-40 170-10v128H0z" fill="#c8d6be"/><path d="M0 162c70-26 125-4 190-30s90-18 130 4v62H0z" fill="#81b0cf"/><path d="M72 122 104 72l32 50zM198 110l28-46 28 46z" fill="#2e664b"/><path d="M148 82l24-30 24 30z" fill="#6f5a4a"/><path d="M24 36h272v126H24z" fill="none" stroke="#625647" strokeWidth="3" strokeDasharray="8 6"/></g>}
    {game === 'gilded-bid' && <g><path fill="#261c14" d="M0 0h320v198H0z"/><circle cx="160" cy="99" r="68" fill="#8a5a10" opacity=".45"/><path d="M100 136h120l-14-56-28 24-18-40-18 40-28-24z" fill="#e0b052"/><rect x="102" y="140" width="116" height="14" fill="#fff0c4"/><circle cx="160" cy="54" r="9" fill="#fff0c4"/></g>}
    {game === 'crownlands' && <g><path fill="#1b2636" d="M0 0h320v198H0z"/><path d="M40 156L92 78l44 48 42-66 48 56 54-38v78z" fill="#2c4a70"/><path d="M40 156L92 78l44 48 42-66 48 56 54-38" fill="none" stroke="#e0b458" strokeWidth="4"/><path d="M178 44l6 14 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill="#e0b458"/><circle cx="92" cy="78" r="5" fill="#fff0c4"/><circle cx="280" cy="78" r="5" fill="#fff0c4"/></g>}
    {game === 'telegraph' && <g><path fill="#231914" d="M0 0h320v198H0z"/><path d="M24 99h272" stroke="#9e7f68" strokeWidth="3" strokeDasharray="8 8"/><rect x="64" y="64" width="44" height="44" rx="6" fill="#9c4a24"/><circle cx="86" cy="86" r="10" fill="#fff3e3"/><rect x="138" y="64" width="44" height="44" rx="6" fill="#e08d5a"/><rect x="148" y="81" width="24" height="10" rx="2" fill="#231914"/><rect x="212" y="64" width="44" height="44" rx="6" fill="#9c4a24"/><path d="M234 74l12 22h-24z" fill="#fff3e3"/><path d="M96 138h36m16 0h12m16 0h48" stroke="#e08d5a" strokeWidth="6" strokeLinecap="round"/></g>}
    {game === 'railwright' && <g><path fill="#1b2329" d="M0 0h320v198H0z"/><path d="M28 148L110 68l100 58 82-76" fill="none" stroke="#df7b6f" strokeWidth="6"/><path d="M28 96l110 56 154-36" fill="none" stroke="#70a9e0" strokeWidth="4" strokeDasharray="8 6"/><circle cx="28" cy="148" r="7" fill="#fffcf6"/><circle cx="110" cy="68" r="7" fill="#fffcf6"/><circle cx="210" cy="126" r="7" fill="#fffcf6"/><circle cx="292" cy="50" r="8" fill="#e0b458"/></g>}
    {game === 'millbrook' && <g><path fill="#1d2417" d="M0 0h320v198H0z"/><circle cx="160" cy="100" r="64" fill="#4c662b" opacity=".5"/><circle cx="160" cy="100" r="38" fill="none" stroke="#e4d6a8" strokeWidth="6"/><path d="M160 40v120M100 100h120M118 58l84 84M202 58l-84 84" stroke="#9cc468" strokeWidth="5"/><rect x="60" y="148" width="200" height="22" fill="#3a3022"/></g>}
    {game === 'marketbell' && <g><path fill="#12211e" d="M0 0h320v198H0z"/><path d="M40 150l55-42 50 24 65-68 70 32" fill="none" stroke="#55b8a8" strokeWidth="6"/><path d="M126 122h68l-8-46a26 26 0 0 0-52 0z" fill="#e0b458"/><circle cx="160" cy="130" r="9" fill="#fff3cc"/></g>}
    {game === 'ironbridge' && <g><path fill="#1e1c21" d="M0 0h320v198H0z"/><path d="M0 142h320v56H0z" fill="#182735"/><path d="M18 134h284" stroke="#d8cfc2" strokeWidth="8"/><path d="M36 134q124-112 248 0" fill="none" stroke="#e0b458" strokeWidth="6"/><path d="M74 134V94m44 40V76m42 58V68m42 66V76m44 58V94" stroke="#9ea6ad" strokeWidth="4"/><circle cx="96" cy="134" r="7" fill="#5e9ad6"/><circle cx="224" cy="134" r="7" fill="#df6e57"/></g>}
    {game === 'lanterns' && <g><path fill="#191624" d="M0 0h320v198H0z"/><path d="M0 32q160 44 320 0" fill="none" stroke="#85756a" strokeWidth="2.5"/><g transform="translate(82 62)"><circle r="34" fill="#f0b451" opacity=".2"/><rect x="-18" y="-12" width="36" height="44" rx="16" fill="#e8a33a"/><path d="M-10-12h20m-16 44h12" stroke="#2d2018" strokeWidth="4"/></g><g transform="translate(160 76)"><circle r="40" fill="#f27482" opacity=".24"/><rect x="-20" y="-14" width="40" height="50" rx="18" fill="#d94e5f"/><path d="M-12-14h24m-18 50h12" stroke="#2d2018" strokeWidth="4"/></g><g transform="translate(238 62)"><circle r="34" fill="#6bc497" opacity=".2"/><rect x="-18" y="-12" width="36" height="44" rx="16" fill="#469e74"/><path d="M-10-12h20m-16 44h12" stroke="#2d2018" strokeWidth="4"/></g></g>}
    {game === 'chalice' && <g><path fill="#26181c" d="M0 0h320v198H0z"/><circle cx="110" cy="100" r="46" fill="#e5d7b9" stroke="#8c2d3e" strokeWidth="4"/><circle cx="110" cy="100" r="18" fill="#b44353"/><circle cx="210" cy="100" r="46" fill="#2b2528" stroke="#d9b26f" strokeWidth="4"/><circle cx="210" cy="94" r="15" fill="#f1e4cb"/><rect x="200" y="106" width="20" height="10" rx="2" fill="#f1e4cb"/></g>}
    {game === 'scriptorium' && <g><path fill="#1e241f" d="M0 0h320v198H0z"/><rect x="64" y="34" width="84" height="130" rx="5" fill="#efe3cb" stroke="#b38c49" strokeWidth="4" transform="rotate(-8 106 99)"/><rect x="172" y="34" width="84" height="130" rx="5" fill="#f5ecd6" stroke="#8f3f2b" strokeWidth="4" transform="rotate(8 214 99)"/><path d="M126 146l68-94" stroke="#8f3f2b" strokeWidth="5" strokeLinecap="round"/><circle cx="196" cy="52" r="8" fill="#d9b26f"/></g>}
    {game === 'courtyard' && <g><path fill="#ede4ce" d="M0 0h320v198H0z"/><g transform="translate(88 27)"><rect x="0" y="0" width="44" height="44" fill="#8c8273"/><rect x="48" y="0" width="44" height="44" fill="#b8536a"/><rect x="96" y="0" width="44" height="44" fill="#b8536a"/><rect x="0" y="48" width="44" height="44" fill="#8c8273"/><rect x="48" y="48" width="44" height="44" fill="#366c8a"/><rect x="96" y="48" width="44" height="44" fill="#b8536a"/><rect x="48" y="96" width="44" height="44" fill="#8c8273"/><rect x="96" y="96" width="44" height="44" fill="#8c8273"/></g></g>}
    {game === 'beacon' && <g><path fill="#142333" d="M0 0h320v198H0z"/><path d="M160 56L28 24v78zM160 56l132-32v78z" fill="#f0c869" opacity=".28"/><circle cx="160" cy="56" r="18" fill="#ffe9a8"/><path d="M140 68h40l14 130h-68z" fill="#e5d7b9"/><path d="M135 126h50m-54 34h58" stroke="#9e3d2d" strokeWidth="14"/><rect x="132" y="40" width="56" height="8" rx="3" fill="#2b2628"/></g>}
    {game === 'compass' && <g><path fill="#1b2a30" d="M0 0h320v198H0z"/><circle cx="160" cy="99" r="64" fill="none" stroke="#d9b26f" strokeWidth="4"/><circle cx="160" cy="99" r="52" fill="none" stroke="#d9b26f" strokeWidth="1.5" strokeDasharray="6 6"/><polygon points="160,34 176,99 160,115 144,99" fill="#c7543c"/><polygon points="160,164 176,99 160,83 144,99" fill="#e8dcc2"/><circle cx="160" cy="99" r="8" fill="#262426"/></g>}
    {game === 'hearthlands' && <g>
      <circle cx="224" cy="70" r="53" fill="#edb453"/>
      <path d="M0 158 94 79l47 39 38-23 141 75v28H0z" fill="#ca7444"/>
      <path d="M0 173 98 133l65 27 66-29 91 32v35H0z" fill="#664233"/>
      <path d="M0 179q60 0 95-18t70 4q27 19 67 11l88-17v19l-84 18q-48 8-80-11t-62-4q-48 16-94 16z" fill="#f2d89a"/>
      <path d="M159 144v-25l22-21 25 21v25zm66-12v-19l15-14 17 14v19z" fill="#f5e1b4"/>
      <path d="M179 145v-14h8v14m52-13v-10h5v10" fill="#664233"/>
    </g>}
    {game === 'saigon-grid' && <g>
      <circle cx="238" cy="60" r="49" fill="#e4a834"/>
      <path d="M0 156h320v42H0z" fill="#dfba70"/>
      <path d="m0 188 130-32h77L98 198H0zm159 10 92-42h30l-48 42z" fill="#fbdf9b"/>
      <path d="M23 156V97h34V75h66v81zm104 0V58h69v98zm73 0v-36h71V91h27v65z" fill="#184e4b"/>
      <path d="M136 68h50v10h-50zm0 28h50v10h-50zm0 28h50v10h-50zM42 110h12v31H42zm24-21h39v12H66zm0 25h39v12H66zm154 16h37v13h-37z" fill="#f1cc7b"/>
      <path d="M122 59h80v6h-80zm-5 41h93v5h-93zm-9 42h112v5H108z" fill="#bd5540"/>
    </g>}
    {game === 'blackout' && <g>
      <path d="M0 155h24v-34h35v34h25v-55h42v55h51v-46h34v46h21v-69h52v69h36v43H0z" fill="#151f25"/>
      <circle cx="166" cy="87" r="68" fill="#c25840"/>
      <circle cx="166" cy="87" r="59" fill="none" stroke="#e9bb6a" strokeWidth="1"/>
      <path d="m175 30-45 62h31l-13 51 51-69h-33z" fill="#fae4a2"/>
      <path d="M0 114h46l20-27h31m133 0h32l26 24h32M34 170h28m191 0h31" fill="none" stroke="#e6b15c" strokeWidth="3"/>
    </g>}
    {game === 'tidecall' && <g>
      <circle cx="211" cy="75" r="44" fill="#d68b58"/>
      <path d="M0 102q52-29 107 0t107 0 106 0v97H0z" fill="#4c8f93"/>
      <path d="M0 122q52-29 107 0t107 0 106 0m-320 27q52-29 107 0t107 0 106 0m-320 27q52-29 107 0t107 0 106 0" fill="none" stroke="#c2dad0" strokeWidth="5"/>
      <path d="m128 54-45 65h45zm8 16v49h47zM70 128h124l-18 17H89z" fill="#f9ebc6"/>
    </g>}
    {game === 'werewolf' && <g>
      <circle cx="157" cy="84" r="57" fill="#dbad72"/>
      <path d="M0 173 59 135l42 19 40-30 47 23 43-22 89 38v35H0z" fill="#6d3e51"/>
      <path d="m117 107 13-38 21 22h23l20-22 9 40-16 30-26 20-30-19z" fill="#2a283a"/>
      <path d="m140 112 15 3-10 5zm42 0-15 3 10 5z" fill="#e5b878"/>
      <path d="M14 198v-19H1l23-37 25 37H36v19zm265 0v-21h-14l26-44 27 44h-14v21z" fill="#2a283a"/>
    </g>}
    {game === 'mosaic' && <g transform="translate(161 113) rotate(-22)">
      <path d="M-101-101H-8v93h-93z" fill="#c35439"/><path d="M8-101h93v93H8z" fill="#29677d"/>
      <path d="M-101 8H-8v93h-93z" fill="#567546"/><path d="M8 8h93v93H8z" fill="#d79c32"/>
      <circle cx="-54" cy="-54" r="33" fill="#e8b44e"/>
      <path d="M15-92h77v77zm-107 107q0 78 78 78V15zm105 7 28 35-28 35h81l-28-35 28-35z" fill="#f0d7a4"/>
    </g>}
    {game === 'clockwork-couriers' && <g>
      <path d="M0 70h320M0 168h320M73 22v176m166-176v176" fill="none" stroke="#9ab3a0" strokeWidth="27"/>
      <path d="M0 70h320M0 168h320M73 22v176m166-176v176" fill="none" stroke="#ead5a0" strokeWidth="2" strokeDasharray="7 7"/>
      <g transform="translate(62 68) rotate(-11)"><rect width="87" height="69" rx="8" fill="#824433"/><rect x="5" y="4" width="77" height="53" rx="6" fill="#d07842"/><path d="M20 17h46v25H20z" fill="#f2d58e"/><path d="M33 25h5v7h-5zm17 0h5v7h-5z" fill="#53332d"/><circle cx="18" cy="65" r="8" fill="#272d29"/><circle cx="70" cy="65" r="8" fill="#272d29"/></g>
      <path d="m207 102 30-21 34 21v38h-64z" fill="#e1ab4a"/><path d="m207 102 34 19 30-19m-30 19v19" fill="none" stroke="#513e30" strokeWidth="2"/>
    </g>}
    {game === 'night-transit' && <g fill="none">
      <path d="M-10 170h340M-10 124h340M-10 78h340M51 0v198m62-198v198m62-198v198m62-198v198m62-198v198" stroke="#344e52" strokeWidth="2"/>
      <path d="M0 153h84l41-46h83l38-43h74" stroke="#d76b51" strokeWidth="8"/>
      <path d="M38 198v-74l58-65h83l60 60h81" stroke="#e0aa55" strokeWidth="6" strokeDasharray="13 6"/>
      <path d="M0 77h112l49 56v65" stroke="#8bbbc0" strokeWidth="5"/>
      {[[84,153],[125,107],[208,107],[246,64],[38,125],[96,59],[179,59],[239,119],[112,77],[161,133]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="6" fill="#f0d5a0" stroke="#1c343a" strokeWidth="2"/>)}
    </g>}
    {game === 'starloom' && <g>
      <circle cx="171" cy="102" r="60" fill="#354d7a"/>
      <circle cx="171" cy="102" r="39" fill="#d09d64"/>
      <circle cx="157" cy="90" r="34" fill="#e0b778"/>
      <g fill="none" stroke="#eed091" strokeWidth="1.3"><ellipse cx="171" cy="102" rx="109" ry="29" transform="rotate(-22 171 102)"/><ellipse cx="171" cy="102" rx="109" ry="29" transform="rotate(40 171 102)"/></g>
      <path d="M46 57v24m-12-12h24m199 77v28m-14-14h28m6-119v18m-9-9h18M96 16v17m-9-8h18" stroke="#eed091" strokeWidth="2"/>
      <circle cx="65" cy="120" r="5" fill="#e99c72"/><circle cx="257" cy="69" r="7" fill="#9eb4d2"/>
    </g>}
    {game === 'wildways' && <g>
      <path d="M0 134 72 64l59 52 64-77 125 105v54H0z" fill="#849562"/>
      <path d="M0 155 79 133l45 34 80-63 116 38v56H0z" fill="#486f52"/>
      <path d="M123 198q-10-19 35-30t55-16q11-10-8-29 31 16 24 31t-53 28q-16 9-10 16z" fill="#c5dabc"/>
      <path d="M29 166h19l-16-26h13l-21-35-21 35h12L0 166h16v16h13zm264 5h21l-17-24h13l-24-36-24 36h13l-17 24h21v15h14z" fill="#24493f"/>
      <circle cx="191" cy="81" r="7" fill="#d49e4f"/>
    </g>}
  </svg>;
}
