'use strict';
const EVENTS=[];
const $ = s => document.querySelector(s);
const money = n => new Intl.NumberFormat('vi-VN').format(n)+'đ';
const dateLabel = d => new Date(d+'T12:00:00+07:00').toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'});
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let type='movie',catalogTab='now';
function range(min,max){if(!Number.isFinite(min))return 'Chưa có giá';return min===max||!Number.isFinite(max)?money(min):money(min)+' – '+money(max);}
const hasProjectPoster=event=>Boolean(event.image?.startsWith('/assets/project-films/'));
function poster(e){return e.image?`<img ${e.kind==='concert'?'class="concert-poster-image"':hasProjectPoster(e)?'class="project-film-poster"':''} src="${esc(e.image)}" alt="Poster ${esc(e.title)}" loading="lazy">`:`<div class="concert-art"><span class="poster-brand">${e.kind==='movie'?'ALOVE CINEMA':'ALOVE LIVE'}</span><strong>${esc(e.title)}</strong><small>${esc(e.dateText||(e.releaseDate?dateLabel(e.releaseDate):'Lịch chưa cung cấp'))}<br>${esc(e.venue||'')}</small></div>`;}
function renderCatalog(){
 const filtered=EVENTS.filter(e=>(type==='all'||(catalogTab==='concert'?e.kind==='concert'&&e.catalogState!=='ended':e.kind==='movie'&&(catalogTab==='upcoming'?e.catalogState==='upcoming':e.catalogState!=='upcoming'&&e.catalogState!=='unverified')))&&catalogMatches(e,{query:$('#search').value,city:$('#city').value,genre:$('#genre').value,period:$('#period').value}));
 if(catalogTab==='upcoming')filtered.sort((a,b)=>(a.releaseDate||'9999-99-99').localeCompare(b.releaseDate||'9999-99-99'));
 if(catalogTab==='now'&&type==='movie')filtered.sort((a,b)=>Number(hasProjectPoster(b))-Number(hasProjectPoster(a)));
 $('#event-grid').innerHTML=filtered.map(e=>`<article class="event-card"><button class="poster-button" data-detail="${e.id}" aria-label="Xem ${esc(e.title)}">${poster(e)}${e.posterCaption?.startsWith('Poster tham khảo')?`<span class="poster-reference">Ảnh tham khảo</span>`:''}${e.age&&!e.metadataDraft?`<span class="poster-top">${esc(e.age)}</span>`:''}${e.formats?`<span class="poster-format">${esc(e.formats)}</span>`:''}<span class="poster-play" aria-hidden="true">▷</span></button>${e.isDemo?'<p class="event-sample">'+(e.kind==='movie'?'PHIM HƯ CẤU':'CONCERT MÔ PHỎNG')+'</p>':''}<h3><button data-detail="${e.id}">${esc(e.title)}</button></h3><div class="movie-metadata">${e.kind==='movie'?`<p><b>Thể loại:</b> ${esc(e.genre)}</p><p><b>Thời lượng:</b> ${e.duration?esc(e.duration)+' phút':'Chưa cung cấp'}</p>${e.releaseDate?`<p><b>${e.catalogState==='upcoming'?'Dự kiến khởi chiếu':'Khởi chiếu'}:</b> ${dateLabel(e.releaseDate)}</p>${e.releaseNote?`<p>${esc(e.releaseNote)}</p>`:''}`:''}`:`<p><b>${e.bookable?'Suất kế tiếp':'Lịch công bố'}:</b> ${e.bookable&&e.date?timeLabel(e.scheduleSummary[0].startsAt):esc(e.dateText||'Chưa có lịch')}</p><p><b>Địa điểm:</b> ${esc(e.venue)}</p><p><b>Đặt vé:</b> ${e.bookable?'Đang mở lịch':esc(e.catalogStatus||e.status)}</p>`}${e.kind==='concert'&&e.bookingMode==='reference'?'<p class="notice">Thông tin tham khảo · Không bán vé trên Alove</p>':''}${e.catalogState==='upcoming'?'':`<p class="price-range">${e.kind==='movie'?'Ghế thường (2D)':'Giá vé theo khu'}: ${range(e.price,e.priceMax)}</p>`}</div><button class="buy-ticket ${e.bookable?'':'unavailable'}" data-detail="${e.id}" ${e.kind==='movie'&&e.catalogState==='upcoming'?'disabled':''}>${e.kind==='movie'&&e.catalogState==='upcoming'?'CHƯA MỞ BÁN':e.bookable?'MUA VÉ':e.kind==='movie'?'XEM CHI TIẾT':esc((e.catalogStatus||e.status).toUpperCase())}</button></article>`).join('');
 $('#results-count').textContent=`${filtered.length} sự kiện`;$('#no-results').classList.toggle('hidden',filtered.length>0);
 $('#catalog-title').textContent=catalogTab==='concert'?'Concert & show':catalogTab==='upcoming'?'Phim sắp chiếu':'Phim đang chiếu';document.querySelectorAll('[data-catalog]').forEach(b=>{b.classList.toggle('active',type!=='all'&&b.dataset.catalog===catalogTab);b.setAttribute('aria-pressed',String(type!=='all'&&b.dataset.catalog===catalogTab));});
}
$('#search').addEventListener('input',renderCatalog);['city','period','genre'].forEach(id=>$('#'+id).addEventListener('change',renderCatalog));
document.addEventListener('click',e=>{const b=e.target.closest('[data-catalog]');if(b){catalogTab=b.dataset.catalog;type=catalogTab==='concert'?'concert':'movie';renderCatalog();}});
$('#reset-filter').onclick=()=>{$('#search').value='';['city','period','genre'].forEach(id=>$('#'+id).value='all');$('#header-city').value='all';renderCatalog();};

let heroIndex=0;
function renderHero(){
 const slides=[
  '<div class="hero-slide"><div class="hero-copy"><p class="eyebrow">ALOVE CINEMA</p><h2>Lịch chiếu phim</h2><button class="btn primary" data-detail="trai-buon-nguoi">Xem lịch Trại Buôn Người</button></div></div>',
  '<div class="hero-slide"><div class="hero-copy"><p class="eyebrow">ALOVE LIVE</p><h2>Concert &amp; show</h2><button class="btn primary" data-page="concerts">Xem lịch concert</button></div></div>',
  '<div class="hero-slide"><div class="hero-copy"><p class="eyebrow">ALOVÉ</p><h2>Ưu đãi thành viên</h2><button class="btn primary" data-page="offers">Xem ưu đãi</button></div></div>'
 ];
 $('#hero-stage').innerHTML=slides[heroIndex];
 $('#hero-dots').innerHTML=slides.map((_,i)=>`<button data-slide="${i}" class="${i===heroIndex?'active':''}" aria-label="Banner ${i+1}" aria-pressed="${i===heroIndex}"></button>`).join('');
 document.querySelectorAll('[data-slide]').forEach(b=>b.onclick=()=>{heroIndex=Number(b.dataset.slide);renderHero();});
}
$('#hero-prev').onclick=()=>{heroIndex=(heroIndex+2)%3;renderHero();};$('#hero-next').onclick=()=>{heroIndex=(heroIndex+1)%3;renderHero();};renderHero();
