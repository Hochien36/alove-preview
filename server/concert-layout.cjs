'use strict';
function concertLayout(show,seats){
 if(show.kind!=='concert')return null;
 const data=JSON.parse(show.data||'{}'),sample=!!show.is_sample,prices=typeof show.prices==='string'?JSON.parse(show.prices):show.prices;
 const mapped=!!data.venueMap&&show.room_id?.startsWith('layout-v1-'),specs=data.venueMap&&!mapped?data.legacyConcertZones:data.concertZones,configured=Array.isArray(specs)?specs:[],order=configured.length?configured.map(z=>z.tier):['vvip','vip','standard'];
 return {stage:data.stageLabel||'SÂN KHẤU',venueMap:mapped?data.venueMap:null,isSample:sample,zones:[...new Set(seats.map(s=>s.tier))].sort((a,b)=>order.indexOf(a)-order.indexOf(b)).map(tier=>{
 const spec=configured.find(z=>z.tier===tier)||{},mode=spec.mode==='standing'?'standing':spec.mode==='seated'?'seated':sample&&tier==='standard'?'standing':'seated',units=seats.filter(s=>s.tier===tier);
 return {tier,name:typeof spec.name==='string'?spec.name:({standard:mode==='standing'?'GA · Khu đứng':'Standard · Khu ngồi',vip:'VIP · Khu ngồi',vvip:'VVIP · Khu ngồi'})[tier]||tier,mode,price:prices[tier],capacity:units.length,available:units.filter(s=>s.state==='available').length,held:units.filter(s=>s.state==='held').length,sold:units.filter(s=>s.state==='sold').length};})};
}
module.exports={concertLayout};
