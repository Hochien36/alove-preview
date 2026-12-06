'use strict';
function concertLayout(show,seats){
 if(show.kind!=='concert')return null;
 const data=JSON.parse(show.data||'{}'),sample=!!show.is_sample&&/^sample-/.test(show.room_id),prices=typeof show.prices==='string'?JSON.parse(show.prices):show.prices;
 const configured=Array.isArray(data.concertZones)?data.concertZones:[];
 return {stage:data.stageLabel||'SÂN KHẤU',isSample:sample,zones:[...new Set(seats.map(s=>s.tier))].sort((a,b)=>['vvip','vip','standard'].indexOf(a)-['vvip','vip','standard'].indexOf(b)).map(tier=>{
 const spec=configured.find(z=>z.tier===tier)||{},mode=spec.mode==='standing'?'standing':spec.mode==='seated'?'seated':sample&&tier==='standard'?'standing':'seated',units=seats.filter(s=>s.tier===tier);
 return {tier,name:typeof spec.name==='string'?spec.name:({standard:mode==='standing'?'GA · Khu đứng':'Standard · Khu ngồi',vip:'VIP · Khu ngồi',vvip:'VVIP · Khu ngồi'})[tier]||tier,mode,price:prices[tier],capacity:units.length,available:units.filter(s=>s.state==='available').length,held:units.filter(s=>s.state==='held').length,sold:units.filter(s=>s.state==='sold').length};})};
}
module.exports={concertLayout};
