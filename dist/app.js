'use strict';
const EVENTS=[];
const $ = s => document.querySelector(s);
const money = n => new Intl.NumberFormat('vi-VN').format(n)+'đ';
const dateLabel = d => new Date(d+'T12:00:00+07:00').toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'});
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let type='movie',catalogTab='now';
function range(min,max){if(!Number.isFinite(min))return 'Chưa có giá';return min===max||!Number.isFinite(max)?money(min):money(min)+' – '+money(max);}
const hasProjectPoster=event=>Boolean(event.image?.startsWith('/assets/project-films/'));
function poster(e){return e.image?`<img src="${esc(e.image)}" alt="Poster ${esc(e.title)}" loading="lazy">`:`<div class="concert-art"><span class="poster-brand">${e.kind==='movie'?'ALOVE CINEMA':'ALOVE LIVE'}</span><strong>${esc(e.title)}</strong><small>${esc(e.dateText||(e.releaseDate?dateLabel(e.releaseDate):'Lịch chưa cung cấp'))}<br>${esc(e.venue||'')}</small></div>`;}
function renderCatalog(){
 const events=EVENTS.filter(e=>type==='all'||(catalogTab==='concert'?e.kind==='concert'&&e.catalogState!=='ended':e.kind==='movie'&&(catalogTab==='upcoming'?e.catalogState==='upcoming':e.catalogState!=='upcoming'&&e.catalogState!=='unverified')));
 const genreSelect=$('#genre');
 const selectedGenre=genreSelect.value;
 const genres=[...new Map(events.flatMap(eventGenres).map(genre=>[normalized(genre),genre])).values()].sort((a,b)=>a.localeCompare(b,'vi'));
 const options=['all',...genres];
 if(options.length!==genreSelect.options.length||options.some((value,index)=>value!==genreSelect.options[index].value)){
  genreSelect.replaceChildren(new Option('Tất cả thể loại','all'),...genres.map(genre=>new Option(genre,genre)));
  genreSelect.value=genres.find(genre=>normalized(genre)===normalized(selectedGenre))||'all';
 }
 const filtered=events.filter(e=>catalogMatches(e,{query:$('#search').value,city:$('#city').value,genre:genreSelect.value,period:$('#period').value}));
 if(catalogTab==='concert')filtered.sort((a,b)=>Number(Boolean(b.image))-Number(Boolean(a.image)));
 if(catalogTab==='upcoming')filtered.sort((a,b)=>(a.releaseDate||'9999-99-99').localeCompare(b.releaseDate||'9999-99-99'));
 if(catalogTab==='now'&&type==='movie')filtered.sort((a,b)=>Number(hasProjectPoster(b))-Number(hasProjectPoster(a)));
 $('#event-grid').innerHTML=filtered.map(e=>`<article class="event-card"><button class="poster-button" data-detail="${e.id}" aria-label="Xem ${esc(e.title)}">${poster(e)}${e.posterCaption?.startsWith('Poster tham khảo')?`<span class="poster-reference">Ảnh tham khảo</span>`:''}${e.age&&!e.metadataDraft?`<span class="poster-top">${esc(e.age)}</span>`:''}${e.formats?`<span class="poster-format">${esc(e.formats)}</span>`:''}${e.trailer?'<span class="poster-play" aria-hidden="true">▷</span>':''}</button>${e.isDemo?'<p class="event-sample">'+(e.kind==='movie'?'PHIM HƯ CẤU':'CONCERT MÔ PHỎNG')+'</p>':''}<h3><button data-detail="${e.id}">${esc(e.title)}</button></h3><div class="movie-metadata">${e.kind==='movie'?`<p><b>Thể loại:</b> ${esc(e.genre)}</p><p><b>Thời lượng:</b> ${e.duration?esc(e.duration)+' phút':'Chưa cung cấp'}</p>${e.releaseDate?`<p><b>${e.catalogState==='upcoming'?'Dự kiến khởi chiếu':'Khởi chiếu'}:</b> ${dateLabel(e.releaseDate)}</p>${e.releaseNote?`<p>${esc(e.releaseNote)}</p>`:''}`:''}`:`<p><b>${e.bookable?'Suất kế tiếp':'Lịch công bố'}:</b> ${e.bookable&&e.date?timeLabel(e.scheduleSummary[0].startsAt):esc(e.dateText||'Chưa có lịch')}</p><p><b>Địa điểm:</b> ${esc(e.venue||e.city||'Chưa công bố')}</p><p><b>Đặt vé:</b> ${e.bookable?'Đang mở lịch':esc(e.catalogStatus||e.status)}</p>`}${e.kind==='concert'&&e.bookingMode==='reference'?'<p class="notice">Thông tin tham khảo · Không bán vé trên Alove</p>':''}${e.catalogState==='upcoming'?'':`<p class="price-range">${e.kind==='movie'?'Ghế thường (2D)':'Giá vé theo khu'}: ${range(e.price,e.priceMax)}</p>`}</div><button class="buy-ticket ${e.bookable?'':'unavailable'}" data-detail="${e.id}" ${e.kind==='movie'&&e.catalogState==='upcoming'?'disabled':''}>${e.kind==='movie'&&e.catalogState==='upcoming'?'CHƯA MỞ BÁN':e.bookable?'MUA VÉ':e.kind==='movie'?'XEM CHI TIẾT':esc((e.catalogStatus||e.status).toUpperCase())}</button></article>`).join('');
 $('#results-count').textContent=`${filtered.length} sự kiện`;$('#no-results').classList.toggle('hidden',filtered.length>0);
 $('#catalog-title').textContent=catalogTab==='concert'?'Concert & show':catalogTab==='upcoming'?'Phim sắp chiếu':'Phim đang chiếu';document.querySelectorAll('[data-catalog]').forEach(b=>{b.classList.toggle('active',type!=='all'&&b.dataset.catalog===catalogTab);b.setAttribute('aria-pressed',String(type!=='all'&&b.dataset.catalog===catalogTab));});
}
$('#event-grid').addEventListener('load', ({target: image}) => {
 if (!image.matches('.poster-button > img:not(.poster-backdrop)') || image.naturalWidth <= image.naturalHeight) return;
 const backdrop = image.cloneNode();
 backdrop.className = 'poster-backdrop';
 backdrop.alt = '';
 backdrop.setAttribute('aria-hidden', 'true');
 image.before(backdrop);
}, true);
$('#search').addEventListener('input',renderCatalog);['city','period','genre'].forEach(id=>$('#'+id).addEventListener('change',renderCatalog));
$('#reset-filter').onclick=()=>{$('#search').value='';['city','period','genre'].forEach(id=>$('#'+id).value='all');$('#header-city').value='all';renderCatalog();};

const heroSlides=[
 {page:'movies',label:'ALOVE CINEMA',title:'Lịch chiếu phim',action:'Xem phim đang chiếu',image:'/assets/project-films/a-dream-of-nora-banner.png'},
 {page:'concerts',label:'ALOVE LIVE',title:'Concert & show',action:'Xem lịch concert',image:'/assets/project-concerts/mong-viet-banner.png'},
 {page:'offers',label:'ALOVÉ',title:'Ưu đãi thành viên',action:'Xem ưu đãi',stickers:['star','ticket','popcorn']}
];
let heroIndex=0;
function renderHero(){
 const slide=heroSlides[heroIndex];
 const artwork=slide.image
  ?`<img class="hero-banner" src="${slide.image}" alt="" decoding="async">`
  :`<div class="hero-stickers">${slide.stickers.map(sticker=>`<img src="/assets/sticker-${sticker}.svg" alt="">`).join('')}</div>`;
 $('#hero-stage').innerHTML=`<div class="hero-slide hero-${slide.page}">
  <div class="hero-visual" aria-hidden="true">${artwork}</div>
  <div class="hero-copy"><p class="eyebrow">${esc(slide.label)}</p><h2>${esc(slide.title)}</h2><button class="btn primary" data-page="${slide.page}">${esc(slide.action)}</button></div>
 </div>`;
 $('#hero-dots').innerHTML=heroSlides.map(({title},index)=>`<button data-slide="${index}" class="${index===heroIndex?'active':''}" aria-label="${esc(title)}" aria-pressed="${index===heroIndex}"></button>`).join('');
 document.querySelectorAll('[data-slide]').forEach(button=>button.onclick=()=>{
  heroIndex=Number(button.dataset.slide);
  renderHero();
  $(`[data-slide="${heroIndex}"]`).focus({preventScroll:true});
 });
}
$('#hero-prev').onclick=()=>{heroIndex=(heroIndex+heroSlides.length-1)%heroSlides.length;renderHero();};
$('#hero-next').onclick=()=>{heroIndex=(heroIndex+1)%heroSlides.length;renderHero();};
renderHero();
