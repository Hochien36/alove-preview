'use strict';
const fs=require('node:fs');const path=require('node:path');
const icons={
 chill:{name:'CHILL',color:'#b7e4ff',shape:'<path d="M95 130h62v35h-62zm72 0h62v35h-62z" fill="#141a12"/><path d="M150 140h24M86 128l12 8m125 0 12-8" stroke="#141a12" stroke-width="9"/>'},
 popcorn:{name:'BAP',color:'#ffe8a3',shape:'<path d="m111 112 13 81h70l14-81z" fill="#e97466"/><path d="m136 119 3 65m20-65v65m22-65-3 65" stroke="#fff8e8" stroke-width="10"/><g fill="#fff5cc" stroke="#c4a36d" stroke-width="2"><circle cx="123" cy="111" r="18"/><circle cx="148" cy="95" r="19"/><circle cx="173" cy="96" r="20"/><circle cx="196" cy="111" r="18"/><circle cx="156" cy="116" r="20"/></g>'},
 music:{name:'NHAC',color:'#d3b8ff',shape:'<path d="M111 158v-17a49 49 0 0 1 98 0v17" fill="none" stroke="#353241" stroke-width="15"/><rect x="101" y="144" width="24" height="42" rx="11" fill="#353241"/><rect x="195" y="144" width="24" height="42" rx="11" fill="#353241"/><path d="M151 120v42m0-40 28-7v40" fill="none" stroke="#fff" stroke-width="7"/><ellipse cx="142" cy="164" rx="12" ry="8" fill="#fff"/><ellipse cx="170" cy="157" rx="12" ry="8" fill="#fff"/>'},
 heart:{name:'TIM',color:'#ffb8d5',shape:'<path d="M160 183c-13-17-57-39-57-66 0-28 39-35 57-8 18-27 57-20 57 8 0 27-44 49-57 66" fill="#e94476" stroke="#922849" stroke-width="5"/>'},
 star:{name:'SAO',color:'#fff19b',shape:'<path d="m160 87 20 37 42 7-30 30 6 42-38-19-38 19 6-42-30-30 42-7z" fill="#ffa733" stroke="#9d5b22" stroke-width="5"/>'},
 ticket:{name:'VE',color:'#c5f36b',shape:'<path d="M99 111h122v23a15 15 0 0 0 0 30v23H99v-23a15 15 0 0 0 0-30z" fill="#f5fbe8" stroke="#344a22" stroke-width="5"/><path d="M183 115v68" stroke="#344a22" stroke-width="4" stroke-dasharray="6 7"/><path d="m121 145 12 12 24-26" fill="none" stroke="#82b23e" stroke-width="8"/>'}
};
fs.mkdirSync(path.join(__dirname,'../dist/assets'),{recursive:true});
for(const [key,s] of Object.entries(icons)){
 const face=key==='chill'?'':`<circle cx="115" cy="224" r="5" fill="#192316"/><circle cx="205" cy="224" r="5" fill="#192316"/>`;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320" role="img" aria-label="Sticker Alo ${s.name}"><path d="M49 76 83 43h154l34 33 18 158-51 51H82l-51-51z" fill="${s.color}" stroke="#fff" stroke-width="12" stroke-linejoin="round"/><path d="M60 76 89 53h142l29 23 17 154-44 43H87l-44-43z" fill="none" stroke="#192316" stroke-width="4" stroke-linejoin="round"/>${s.shape}${face}<path d="M143 225q17 15 34 0" fill="none" stroke="#192316" stroke-width="5" stroke-linecap="round"/><text x="160" y="260" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#192316">ALO / ${s.name}</text><g fill="#fff"><path d="m65 98 5 9 10 2-10 3-5 9-3-9-10-3 10-2z"/><circle cx="247" cy="217" r="6"/></g></svg>`;
 fs.writeFileSync(path.join(__dirname,'../dist/assets','sticker-'+key+'.svg'),svg);
}
console.log('Created six local AloVe SVG sticker assets.');
