'use strict';
let catalogClockOffset=0,detailCalendar=null;
const vnDay=stamp=>new Date(stamp+7*3600000).toISOString().slice(0,10);
const dayStamp=day=>Date.parse(day+'T00:00:00+07:00');
function normalized(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().trim();}
function eventGenres(event){return String(event.genre||'').split(/[,/·]/).map(genre=>genre.trim()).filter(Boolean);}
function catalogMatches(e,{query='',city='all',genre='all',period='all',now=Date.now()+catalogClockOffset}={}){
 if(query&&!normalized([e.title,e.cast,e.genre].join(' ')).includes(normalized(query)))return false;
 if(genre!=='all'&&!eventGenres(e).some(value=>normalized(value)===normalized(genre)))return false;
 const cityMatch=value=>city==='all'||normalized(value).replace(/tp\.?\s*hcm/g,'tp. ho chi minh').includes(normalized(city));
 const from=dayStamp(vnDay(now)),date=new Date(now+7*3600000),until=period==='week'?from+7*86400000:Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1)-7*3600000;
 if(e.scheduleSummary?.length)return e.scheduleSummary.some(s=>cityMatch(s.city)&&(period==='all'||s.startsAt>=now&&s.startsAt>=from&&s.startsAt<until));
 if(!cityMatch(e.city))return false;if(period==='all')return true;
 const stamp=dayStamp(e.date||e.releaseDate||'');return Number.isFinite(stamp)&&stamp>=from&&stamp<until;
}
function firstDayWithShows(shows,start){const until=vnDay(dayStamp(start)+7*86400000);return shows.map(s=>vnDay(s.starts_at)).find(day=>day>=start&&day<until)||start;}
const showClock=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const shortWeekday=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',weekday:'short'});

function movieShowtimesMarkup(shows){
 const groups=new Map();
 for(const show of shows){
  const key=JSON.stringify([show.venue,show.room,show.city,Boolean(show.is_sample)]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(show);
 }
 return `<div class="movie-show-groups">${[...groups.values()].map(group=>{
  const {venue,room,city,is_sample}=group[0];
  const location=[room,city].filter(Boolean).join(' · ');
  return `<section class="movie-show-group">
   <div class="movie-show-venue"><h5>${esc(venue)}</h5>${location?`<p>${esc(location)}</p>`:''}${is_sample?'<small>Suất thử nghiệm</small>':''}</div>
   <div class="show-grid movie-show-times">${group.map(show=>{
    const time=showClock.format(show.starts_at);
    const label=[time,dateLabel(vnDay(show.starts_at)),venue,location,is_sample?'Suất thử nghiệm':''].filter(Boolean).join(' · ');
    return `<button type="button" class="schedule-button" data-show="${esc(show.id)}" aria-label="${esc(label)}"><strong>${time}</strong></button>`;
   }).join('')}</div>
  </section>`;
 }).join('')}</div>`;
}
function calendarMarkup(){
 const calendar=detailCalendar,first=dayStamp(calendar.week);
 const days=Array.from({length:7},(_,index)=>vnDay(first+index*86400000));
 const daily=calendar.shows.filter(show=>vnDay(show.starts_at)===calendar.day);
 const slots=daily.length
  ?calendar.movie?movieShowtimesMarkup(daily):`<div class="show-grid">${daily.map(show=>`<button class="schedule-button" data-show="${esc(show.id)}"><strong>${timeLabel(show.starts_at)}</strong><span>${esc(show.venue)} · ${esc(show.room)}</span>${show.is_sample?'<small>Lịch thử nghiệm</small>':''}</button>`).join('')}</div>`
  :'<p class="notice empty-day" role="status">Ngày này chưa có suất mở bán. Chọn ngày khác hoặc chuyển tuần.</p>';
 return `<div class="week-navigation"><button class="btn secondary" data-week="-1" aria-label="Tuần trước">←</button><strong>${dateLabel(days[0])} – ${dateLabel(days[6])}</strong><button class="btn secondary" data-week="1" aria-label="Tuần sau">→</button></div>
  <div class="week-days" role="group" aria-label="Chọn ngày chiếu">${days.map(day=>{
   const count=calendar.shows.filter(show=>vnDay(show.starts_at)===day).length;
   const state=day<calendar.today?'Đã qua':count?count+' suất':calendar.movie?'0 suất':'Không có suất';
   return `<button type="button" data-date="${day}" ${day<calendar.today?'disabled':''} aria-pressed="${day===calendar.day}" aria-label="${dateLabel(day)} · ${state}" class="${day===calendar.day?'selected':''}"><strong>${shortWeekday.format(dayStamp(day))}</strong><span>${day.slice(8)}/${day.slice(5,7)}</span>${calendar.movie?'':`<small>${state}</small>`}</button>`;
  }).join('')}</div>
  <h4 class="show-day-heading">Suất ngày ${dateLabel(calendar.day)}</h4>${slots}`;
}
function bindCalendar(){
 document.querySelectorAll('[data-date]').forEach(button=>button.onclick=()=>{
  detailCalendar.day=button.dataset.date;
  refreshCalendar(`[data-date="${button.dataset.date}"]`);
 });
 document.querySelectorAll('[data-week]').forEach(button=>button.onclick=()=>{
  detailCalendar.week=vnDay(dayStamp(detailCalendar.week)+Number(button.dataset.week)*7*86400000);
  detailCalendar.day=firstDayWithShows(detailCalendar.shows,detailCalendar.week);
  refreshCalendar(`[data-week="${button.dataset.week}"]`);
 });
 document.querySelectorAll('[data-show]').forEach(button=>button.onclick=()=>requireAuth(()=>startBooking(button.dataset.show)));
}
function refreshCalendar(focus){
 $('#schedule-calendar').innerHTML=calendarMarkup();
 bindCalendar();
 $(focus)?.focus({preventScroll:true});
}
function initialCalendar(shows,{movie=false}={}){
 const today=vnDay(Date.now()+catalogClockOffset),city=$('#city').value;
 const candidates=shows.filter(show=>city==='all'||normalized(show.city).includes(normalized(city)));
 const day=candidates.length?vnDay(candidates[0].starts_at):today;
 detailCalendar={shows:candidates,day,week:day,today,movie};
 return `<div id="schedule-calendar">${calendarMarkup()}</div>`;
}
function concertSeatsMarkup(){
 const {concertLayout:layout}=booking.data;
 if(!layout)return '';
 if(layout.venueMap&&!layout.zones.some(zone=>zone.tier===booking.focusTier))booking.focusTier=layout.zones[0]?.tier;
 const zones=layout.venueMap?layout.zones.filter(zone=>zone.tier===booking.focusTier):layout.zones;
 const legend=`<div class="seat-legend" aria-label="Trạng thái ghế"><span>Trống</span><span class="picked">Đang chọn</span><span class="held-key">Đang giữ</span><span class="sold">Đã bán</span></div>`;
 const plan=`<div class="concert-plan"><div class="concert-stage">${esc(layout.stage)}</div><div class="concert-direction" aria-hidden="true"><span>↑</span> Hướng nhìn về sân khấu</div><div class="concert-zones">${zones.map(concertZoneMarkup).join('')}</div></div>`;
 return `<section class="concert-map" aria-label="Sơ đồ và vị trí vé">
  <div class="concert-map-title"><div><h3>Sơ đồ khu vé</h3><p>${layout.venueMap?'Chọn một khu trên sơ đồ để xem chỗ còn trống.':'Bấm số ghế trong khu ngồi hoặc chọn số lượng ở khu đứng.'}</p></div>${layout.isSample?'<span>Sơ đồ mô phỏng</span>':''}</div>
  ${layout.venueMap?venueMapMarkup(layout.venueMap,layout.zones,booking.focusTier)+`<div class="concert-zones mapped-selection">${zones.map(concertZoneMarkup).join('')}</div>`:plan}
  ${zones.some(zone=>zone.mode==='seated')?legend:''}
 </section>`;
}
function concertZoneMarkup(zone){
 const units=booking.data.seats.filter(seat=>seat.tier===zone.tier);
 const selected=units.filter(seat=>booking.seats.includes(seat.id));
 const tier=esc(zone.tier),name=esc(zone.name);
 const controls=zone.mode==='standing'? `<div class="concert-standing">
  <p>Khu đứng tự do</p>
  <div class="standing-quantity"><button type="button" class="btn secondary" data-standing="${tier}" data-delta="-1" aria-label="Giảm vé ${name}" ${!selected.length?'disabled':''}>−</button><strong>${selected.length} vé</strong><button type="button" class="btn primary" data-standing="${tier}" data-delta="1" aria-label="Thêm vé ${name}" ${selected.length>=zone.available||booking.seats.length>=booking.data.maxSelectable?'disabled':''}>+</button></div>
 </div>`:`<div class="concert-seat-grid" style="--seat-columns:${Math.max(1,Math.min(units.length,units.length===12?6:10))}">${units.map(seat=>{
  const picked=booking.seats.includes(seat.id);
  const state=seat.state==='sold'?'Đã bán':seat.state==='held'?'Đang giữ':picked?'Đang chọn':'Trống';
  return `<button type="button" class="seat ${picked?'selected':''} ${seat.state==='sold'?'sold':seat.state==='held'?'held':''}" data-seat="${esc(seat.id)}" ${seat.state!=='available'?'disabled':''} aria-pressed="${picked}" aria-label="Ghế ${esc(seat.label)} · ${name} · ${state}">${esc(seat.label)}</button>`;
 }).join('')}</div>`;
 return `<section class="concert-zone zone-${tier}" data-zone="${tier}">
  <div class="zone-heading"><div><h4>${name}</h4><span>${zone.available?'Còn '+zone.available+' vé':'Hết vé'}</span></div><strong>${money(zone.price)} <small>/ vé</small></strong></div>
  ${controls}
 </section>`;
}
function concertSelectionMarkup(){
 const {concertLayout:layout,seats,show}=booking.data;
 const selected=seats.filter(seat=>booking.seats.includes(seat.id));
 const total=selected.reduce((sum,seat)=>sum+(show.prices[seat.tier]||0),0);
 const groups=(layout?.zones||[]).map(zone=>{
  const tickets=selected.filter(seat=>seat.tier===zone.tier);
  if(!tickets.length)return '';
  const detail=zone.mode==='standing'?`${tickets.length} vé đứng`:`Ghế ${tickets.map(seat=>esc(seat.label)).join(', ')}`;
  return `<li><div><strong>${esc(zone.name)}</strong><small>${detail}</small></div><b>${money(tickets.length*zone.price)}</b></li>`;
 }).join('');
 return `<div class="concert-selection" aria-live="polite"><p id="seat-selection">${selected.length} vé được chọn</p>
  ${groups?`<ul>${groups}</ul>`:'<p>Chọn ghế hoặc vé đứng trên sơ đồ.</p>'}
  <div class="concert-total"><span>Tạm tính trước ưu đãi</span><strong>${money(total)}</strong></div>
 </div>`;
}
function bindStanding(){document.querySelectorAll('[data-standing]').forEach(b=>b.onclick=()=>{const tier=b.dataset.standing,units=booking.data.seats.filter(s=>s.tier===tier),selected=units.filter(s=>booking.seats.includes(s.id));booking.promo=$('#promo-input').value;if(b.dataset.delta==='-1'){if(selected.length)booking.seats=booking.seats.filter(id=>id!==selected.at(-1).id);}else{const unit=units.find(s=>s.state==='available'&&!booking.seats.includes(s.id));if(!unit||booking.seats.length>=booking.data.maxSelectable)return;booking.seats.push(unit.id);}renderSeats();});}
