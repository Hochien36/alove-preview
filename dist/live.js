'use strict';
let serverClockOffset=0,user=null,csrf=null,config=null,activeView='discover',booking=null,currentOrder=null,toastTimer,adminSection='orders',adminPage=1,adminRows=[],adminSchemas={};
const modal=$('#modal');
const catalogViews=['discover','movies','upcoming','concerts'];
let releaseRefreshTimer;
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
const timeLabel=n=>new Date(n).toLocaleString('vi-VN',{timeZone:'Asia/Bangkok'});
const stateLabels={held:'Đang giữ ghế',awaiting_review:'Chờ đối soát chuyển khoản',expired:'Hết hạn giữ ghế',cancelled:'Đã hủy',paid:'Đã xác nhận thanh toán',needs_reconciliation:'Cần xử lý đối soát',rejected:'Đã từ chối',refund_requested:'Đang yêu cầu hoàn',refunded:'Đã hoàn tiền',valid:'Vé chưa sử dụng',used:'Vé đã sử dụng',owned:'Trong kho quà',requested:'Chờ bàn giao',redeemed:'Đã nhận quà',pending:'Chưa xác nhận',reported:'Khách đã báo chuyển khoản',confirmed:'Đã đối soát',simulated:'Đã đối soát thử',completed:'Đã hoàn tất'};
const label=s=>stateLabels[s]||s;
const orderLabel=o=>label(o.payment?.status==='simulated'?'simulated':o.status);
function notify(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),6000);}
async function api(path,{method='GET',body,key}={}){const headers={};if(method!=='GET'){headers['Content-Type']='application/json';if(csrf)headers['X-CSRF-Token']=csrf;if(key)headers['Idempotency-Key']=key;}const res=await fetch('/api'+path,{method,headers,credentials:'same-origin',body:body===undefined?undefined:JSON.stringify(body)});const receivedAt=Number(res.headers.get('X-Alove-Time'));if(receivedAt>0)serverClockOffset=receivedAt-Date.now();const data=await res.json();if(!res.ok)throw Object.assign(Error(data.error||'Không thể kết nối máy chủ.'),{status:res.status});return data;}
const act=fn=>async(...args)=>{try{return await fn(...args);}catch(e){notify(e.message);}};
if(document.modelContext?.registerTool){
 const lifecycle=new AbortController();
 try{Promise.resolve(document.modelContext.registerTool({name:'search_alove_events',title:'Tìm sự kiện ALOVE',description:'Tìm danh mục sự kiện đã tải từ máy chủ và cập nhật bộ lọc.',inputSchema:{type:'object',properties:{query:{type:'string'},type:{type:'string',enum:['all','movie','concert']}},required:['query'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},async execute(input){if(typeof input?.query!=='string'||input.query.length>200||input.type&&!['all','movie','concert'].includes(input.type))throw Error('Bộ lọc không hợp lệ.');await showView('discover');$('#search').value=input.query;type=input.type||'all';catalogTab=type==='concert'?'concert':'now';renderCatalog();return {query:input.query,type,resultCount:$('#event-grid').children.length};}},{signal:lifecycle.signal})).catch(()=>{});}catch{}
 window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
}
function openModal(title,content,{wide=false,order=false}={}){modal.classList.toggle('wide-modal',wide);modal.classList.toggle('order-modal',order);modal.setAttribute('aria-labelledby','modal-title');$('#modal-content').innerHTML=`<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2><button type="button" class="close-btn" id="close-modal" aria-label="Đóng">×</button></div><div class="modal-body">${content}</div>`;if(!modal.open)modal.showModal();$('#close-modal').onclick=()=>modal.close();}
modal.addEventListener('close',()=>{if(modal.open)return;modal.querySelector('video')?.pause();if(booking)clearBookingDraft();booking=null;currentOrder=null;stopCamera();});
function requireAuth(fn){if(user)return act(fn)();showAuth('login',fn);}
function showAuth(mode='login',next){openModal('Tài khoản Alove',`<div class="auth-tabs"><button data-auth="login">Đăng nhập</button><button data-auth="register">Đăng ký</button></div><form id="auth-form" class="fields">${mode==='register'?'<label class="field">Họ tên<input name="name" maxlength="60" required autocomplete="name"></label>':''}<label class="field">Email<input type="email" name="email" required maxlength="120" autocomplete="email"></label><label class="field">Mật khẩu<input type="password" name="password" required minlength="10" maxlength="128" autocomplete="${mode==='register'?'new-password':'current-password'}"></label><p class="notice">Tài khoản được lưu trên máy chủ Alove. Khôi phục mật khẩu hiện được hỗ trợ qua quản trị; chưa bật email tự động.</p><p id="auth-error" class="form-error" role="alert"></p><button class="btn primary">${mode==='register'?'Tạo tài khoản':'Đăng nhập'}</button>${mode==='login'?'<button type="button" class="auth-forgot" id="forgot-password">Quên mật khẩu?</button>':''}</form>`);
 if($('#forgot-password'))$('#forgot-password').onclick=()=>showPasswordRecovery($('#auth-form [name=email]').value.trim());
 document.querySelectorAll('[data-auth]').forEach(b=>b.onclick=()=>showAuth(b.dataset.auth,next));
 $('#auth-form').onsubmit=async ev=>{ev.preventDefault();const btn=ev.currentTarget.querySelector('button');btn.disabled=true;try{const result=await api('/'+(mode==='register'?'register':'login'),{method:'POST',body:Object.fromEntries(new FormData(ev.currentTarget))});user=result.user;csrf=result.csrf;modal.close();updateAccountUI();notify('Đăng nhập thành công.');if(next)await next();else if(user.role==='admin'){adminSection='orders';await showView('admin');}}catch(e){$('#auth-error').textContent=e.message;}finally{btn.disabled=false;}};
}
function updateAccountUI(){updateNotificationButton();$('#account-button').textContent=user?user.name:'Đăng nhập';$('#register-button').hidden=!!user;$('#admin-nav').hidden=user?.role!=='admin';$('#staff-nav').hidden=!['admin','staff'].includes(user?.role);}
async function showView(view,{scroll=true}={}){
 document.body.classList.toggle('admin-workspace',view==='admin'&&user?.role==='admin');
 activeView=view;
 booking=null;
 currentOrder=null;
 stopCamera();
 const home=catalogViews.includes(view);
 $('#discovery').classList.toggle('hidden',!home);
 for(const id of ['tickets','account','pricing','offers','admin','staff'])$('#'+id+'-view').classList.toggle('hidden',id!==view);
 history.replaceState(null,'','#'+view);
 document.querySelectorAll('.cinema-nav [data-page]').forEach(a=>a.classList.toggle('active',a.dataset.page===(home?'discover':view)));
 if(home){
  catalogTab=view==='concerts'?'concert':view==='upcoming'?'upcoming':'now';
  type=catalogTab==='concert'?'concert':'movie';
  renderCatalog();
 }else if(view==='tickets')await renderTickets();
 else if(view==='account')renderAccount();
 else if(view==='pricing')renderPricing();
 else if(view==='offers')await renderOffers();
 else if(view==='admin')await renderAdmin();
 else if(view==='staff')await renderStaff();
 if(scroll)window.scrollTo({top:0});
}
function findEvent(id){return EVENTS.find(e=>e.id===id);}
function eventArtwork(event){
 if(!event.artwork?.length)return '';
 return `<div class="event-artwork">${event.artwork.map((src,index)=>`<img src="${esc(src)}" alt="Ảnh ${index+1} của ${esc(event.title)}" loading="lazy" decoding="async">`).join('')}</div>`;
}
async function showDetail(id){
 const event=findEvent(id);
 if(!event)return;
 const {shows}=await api('/events/'+encodeURIComponent(id)+'/shows');
 const sourceLink=event.sourceUrl&&/^https:\/\//.test(event.sourceUrl)
  ?`<a class="btn secondary" href="${esc(event.sourceUrl)}" target="_blank" rel="noopener noreferrer">${event.kind==='movie'?'Thông tin phim':'Thông tin sự kiện'} · ${esc(event.sourceName||'Nguồn chính thức')}</a>`:'';
 if(event.kind==='movie'){
  renderMovieDetail(event,shows,sourceLink);
  return;
 }
 openModal('Chi tiết sự kiện',`<div class="event-detail-layout"><section class="event-overview"><div class="detail-layout"><div>${poster(event)}</div><div>
  <span class="badge lime">CONCERT</span><h2>${esc(event.title)}</h2><p>${esc(event.description||'')}</p><p>${esc(event.genre||'')}${event.cast?' · '+esc(event.cast):''}</p>
  ${event.dateText?`<p>${event.isDemo?'Lịch trên poster':'Thời gian theo nguồn'}: ${esc(event.dateText)}</p>`:''}
  ${sourceLink}${event.posterCaption?`<p class="notice">${esc(event.posterCaption)}</p>`:''}
  ${event.venueMap?'<button class="btn primary" id="venue-map-open">Xem sơ đồ & vị trí vé</button>':''}
 </div></div>${eventArtwork(event)}</section><section class="event-schedules"><h3>${event.bookingMode==='reference'?'Thông tin lịch công bố':'Chọn suất trên Alove'}</h3>
  ${event.bookingMode==='reference'?'<p class="notice">Sự kiện tham khảo. Xem lịch tại nguồn công bố trên trang chi tiết.</p>':initialCalendar(shows)}
  ${shows.length?'<p class="notice">Lịch thử nghiệm dùng để kiểm tra hệ thống, không phải vé sự kiện thực tế. Không chuyển tiền thật cho lịch thử nghiệm.</p>':''}
 </section></div>`,{wide:true});
 bindCalendar();
 if($('#venue-map-open'))$('#venue-map-open').onclick=()=>openVenueMap(id);
}

function renderMovieDetail(event,shows,sourceLink){
 const upcoming=event.catalogState==='upcoming';
 const release=event.releaseDate?`${upcoming?'Dự kiến khởi chiếu':'Khởi chiếu'} ${dateLabel(event.releaseDate)}`:event.dateText;
 const facts=[event.genre,event.duration?`${event.duration} phút`:null,event.formats,event.metadataDraft&&event.age?event.age+' (gợi ý)':event.age,release].filter(Boolean);
 const artwork=event.image?poster(event):`<div class="movie-detail-art" aria-hidden="true"><span>ALOVE CINEMA</span><strong>${esc(event.title)}</strong></div>`;
 openModal(event.title,`<div class="movie-detail">
  <div class="movie-detail-intro">
   <div class="movie-detail-visual">${artwork}</div>
   <div class="movie-detail-copy">
    ${facts.length?`<ul class="movie-detail-facts" aria-label="Thông tin phim">${facts.map(fact=>`<li>${esc(fact)}</li>`).join('')}</ul>`:''}
    ${event.description?`<p class="movie-detail-synopsis">${esc(event.description)}</p>`:''}
    ${event.director||event.cast?`<p class="movie-detail-credits">${[event.director?'Đạo diễn: '+event.director:null,event.cast?'Diễn viên: '+event.cast:null].filter(Boolean).map(esc).join(' · ')}</p>`:''}
    ${event.metadataDraft?'<p class="movie-detail-credits movie-metadata-note">Thông tin giới thiệu minh họa cho bản Preview.</p>':''}
    ${sourceLink}
   </div>
  </div>
  ${event.trailer?`<section class="movie-trailer" aria-labelledby="trailer-heading">
   <h3 id="trailer-heading">Trailer</h3>
   <video aria-labelledby="trailer-heading" controls playsinline preload="none" src="${esc(event.trailer)}" poster="${esc(event.artwork?.[0]||event.image)}"></video>
  </section>`:''}
  <section class="event-schedules movie-schedules" aria-label="${upcoming?'Phim sắp chiếu':'Lịch chiếu'}">
   ${upcoming||event.bookingMode==='reference'?`<h3>${upcoming?'Phim sắp chiếu':'Lịch công bố'}</h3>`:''}
   ${upcoming?'<p class="notice upcoming-notice">Phim sắp chiếu · Chưa mở đặt vé.</p>':event.bookingMode==='reference'?'<p class="notice">Xem lịch chiếu tại nguồn công bố.</p>':initialCalendar(shows,{movie:true})}
   ${shows.some(show=>show.is_sample)?'<p class="notice movie-sample-notice">Suất thử nghiệm của Alove · Không chuyển tiền thật hoặc dùng vé để vào rạp.</p>':''}
  </section>
  ${eventArtwork(event)}
 </div>`,{wide:true});
 bindCalendar();
}
function clearBookingDraft(){if(history.state?.booking)history.replaceState(null,'');}
function saveBookingDraft(){const {showId,seats,promo,ticketClass,concessions,submission}=booking;history.replaceState({booking:{userId:user.id,showId,seats,promo,ticketClass,concessions,submission}},'');}
function reconcileBooking(current,data){
 const available=new Map(data.seats.filter(seat=>seat.state==='available').map(seat=>[seat.id,seat]));
 const remaining=[];
 let capacity=data.maxSelectable;
 for(const id of current.seats){
  const seat=available.get(id);
  if(!seat||movieSeatSize(seat)>capacity)continue;
  remaining.push(id);
  capacity-=movieSeatSize(seat);
 }
 const removed=remaining.length!==current.seats.length;
 current.seats=remaining;current.data=data;
 return removed;
}
async function startBooking(showId,draft){
 const session=await api('/session');user=session.user;csrf=session.csrf;
 if(!user)return showAuth('login',()=>startBooking(showId));
 const data=await api('/shows/'+encodeURIComponent(showId)+'/seats');
 booking={showId,seats:[],promo:pendingVoucher,ticketClass:'regular',concessions:{},...(draft?.userId===user.id?draft:{}),data};
 if(reconcileBooking(booking,data))notify('Một số ghế đã thay đổi trạng thái. Vui lòng kiểm tra lại.');
 if(reconcileBookingFood(booking,data))notify('Số lượng bắp nước đã thay đổi theo tồn kho.');
 renderSeats();
}
async function refreshBooking(current){
 if(!current||current.refreshing||current.submitting||!modal.open||document.hidden)return;
 current.refreshing=true;
 try{
  const data=await api('/shows/'+encodeURIComponent(current.showId)+'/seats');
  if(booking!==current||current.submitting||!modal.open)return;
  const previous=current.data;
  if(reconcileBooking(current,data))notify('Số ghế khả dụng đã thay đổi. Vui lòng kiểm tra lại.');
  const foodChanged=reconcileBookingFood(current,data);
  if(foodChanged)notify('Số lượng bắp nước đã thay đổi theo tồn kho.');
  saveBookingDraft();
  const changed=Object.keys(data).some(key=>key!=='serverTime'&&JSON.stringify(data[key])!==JSON.stringify(previous[key]));
  if(changed||current.needsRender){current.needsRender=true;if(foodChanged||!document.activeElement?.matches('[data-food],#ticket-class,#promo-input'))renderSeats();}
 }catch(error){if(booking===current&&[404,409].includes(error.status)){modal.close();notify(error.message);}}
 finally{current.refreshing=false;}
}
const movieSeatSize=seat=>seat.tier==='couple'?2:1;
const movieSeatNames={standard:'Thường',vip:'VIP',vvip:'VVIP',u22:'U22',couple:'Ghế đôi'};

function movieSeatMap(seats){
 const rows=new Map();
 for(const seat of seats){
  const row=/^[a-z]+(?=\d)/i.exec(seat.label)?.[0].toUpperCase()||'–';
  if(!rows.has(row))rows.set(row,[]);
  rows.get(row).push(seat);
 }
 const columns=Math.max(1,...[...rows.values()].map(row=>row.filter(seat=>seat.tier!=='couple').length));
 const groups=[...rows].map(([row,units])=>{
  const pairs=units.every(seat=>seat.tier==='couple');
  const buttons=units.map(seat=>{
   const selected=booking.seats.includes(seat.id);
   const pair=seat.tier==='couple';
   const state=seat.state==='sold'?'đã bán':seat.state==='held'?'đang giữ':'trống';
   const caption=pair?'Ghế đôi '+seat.label+' · 2 chỗ':'Ghế '+seat.label+' · '+(movieSeatNames[seat.tier]||seat.tier);
   const disabled=seat.state!=='available'||(pair&&booking.ticketClass==='u22');
   return `<button type="button" class="seat ${pair?'movie-seat-pair':''} ${selected?'selected':''} ${seat.state==='sold'?'sold':seat.state==='held'?'held':''}" data-seat="${esc(seat.id)}" ${disabled?'disabled':''} aria-pressed="${selected}" aria-label="${esc(caption)} · ${state}">${esc(seat.label)}${pair?'<small>2 chỗ</small>':''}</button>`;
  }).join('');
  return `<div class="movie-seat-row" role="group" aria-label="Hàng ${esc(row)}${pairs?' · Ghế đôi':''}" data-movie-row="${esc(row)}"><span aria-hidden="true">${esc(row)}</span><div class="movie-seat-row-units${pairs?' movie-seat-row-pairs':''}">${buttons}</div></div>`;
 }).join('');
 return `<div class="movie-seat-scroll" tabindex="0" aria-label="Sơ đồ ghế theo hàng"><div class="movie-seat-map" style="--movie-seat-columns:${columns}">${groups}</div></div>`;
}

function renderSeats(){
 if(!booking||booking.submitting)return;
 booking.needsRender=false;
 saveBookingDraft();
 const scrollTop=$('#hold-form')?$('#modal .modal-body')?.scrollTop||0:0,mapScrollLeft=$('.venue-map-scroll')?.scrollLeft||0,seatScrollLeft=$('.movie-seat-scroll')?.scrollLeft||0;
 const {show,seats}=booking.data,prices=show.prices,concert=show.kind==='concert';
 const selectedPlaces=seats.filter(seat=>booking.seats.includes(seat.id)).reduce((count,seat)=>count+movieSeatSize(seat),0);
 const priorFocus=document.activeElement;
 const priorControl=priorFocus.closest('.concert-checkout,.movie-seat-map')?[...priorFocus.attributes].filter(attribute=>['data-seat','data-standing','data-delta','data-zone-focus'].includes(attribute.name)).map(attribute=>`[${attribute.name}="${CSS.escape(attribute.value)}"]`).join(''):'';
 const form=`<form id="hold-form" class="fields">
  ${show.kind==='movie'&&prices.u22?u22BookingMarkup(show)+`<label class="field">Ưu đãi vé<select id="ticket-class"><option value="regular">Giá theo hạng ghế</option><option value="u22" ${booking.ticketClass==='u22'?'selected':''} ${canUseU22(show)?'':'disabled'}>U22 · ${money(prices.u22)} (cần xác minh)</option></select></label>`:''}
  <label class="field">Mã ưu đãi / voucher AloVé (không bắt buộc)<input name="promo" id="promo-input" value="${esc(booking.promo)}" maxlength="30" placeholder="ALOVE10 hoặc mã trong kho quà"></label>
  <p class="notice">ALOVE10 giảm 10%, tối đa 50.000đ, đơn từ 100.000đ. ${concert?`Tài khoản còn có thể đặt ${booking.data.maxSelectable} vé cho suất này.`:'Tối đa 6 chỗ mỗi đơn. Hệ thống kiểm tra chỗ và tính tiền khi tạo đơn.'}</p>
  ${concert?'':bookingFoodMarkup()+`<div class="booking-estimate" id="booking-estimate" aria-live="polite">${bookingEstimate()}</div>`}
  <button type="submit" id="create-order-btn" class="btn primary" ${booking.seats.length?'':'disabled'}>${concert?'Giữ vé & tạo đơn':'Giữ ghế & tạo đơn'}</button>
 </form>`;
 const cinema=concert?'':`<p>${Object.entries(prices).map(([tier,price])=>`${esc(movieSeatNames[tier]||tier)}: ${money(price)}${tier==='couple'?' / cặp':''}`).join(' · ')}</p>
  <div class="screen">MÀN HÌNH</div>${movieSeatMap(seats)}${prices.couple?'<p class="movie-pair-note">Hàng F · Mỗi ghế đôi giữ 2 chỗ và dùng chung một mã vé.</p>':''}
  <div class="seat-legend"><span>Trống</span><span class="picked">Đang chọn</span><span class="held-key">Đang giữ</span><span class="sold">Đã bán</span></div><p id="seat-selection">${selectedPlaces} chỗ được chọn</p>${form}`;
 openModal(concert?'Chọn khu & vé concert':'Chọn ghế',`<div class="${concert?'concert-booking-header':''}"><h2>${esc(show.title)}</h2><p>${esc(show.venue)} · ${esc(show.room)} · ${timeLabel(show.starts_at)}</p>
  ${show.is_sample?'<p class="notice">Lịch thử nghiệm: không chuyển tiền thật và không dùng vé để vào sự kiện thực.</p>':''}</div>
  ${concert?`<div class="concert-checkout">${concertSeatsMarkup()}<aside class="concert-checkout-panel" aria-label="Tóm tắt vé"><h3>Vé của bạn</h3>${concertSelectionMarkup()}${form}</aside></div>`:cinema}`,{wide:concert});
 if(priorControl){
  const sameControl=$(priorControl+':not(:disabled)');
  const otherStandingButton=priorFocus.dataset.standing&&$(`[data-standing="${CSS.escape(priorFocus.dataset.standing)}"]:not(:disabled)`);
  const matchingZone=priorFocus.dataset.zoneFocus&&$(`.${priorFocus.classList.contains('venue-block')?'venue-block':'map-legend-item'}${priorControl}`);
  (matchingZone||sameControl||otherStandingButton)?.focus({preventScroll:true});
 }
 document.querySelectorAll('[data-seat]').forEach(b=>b.onclick=()=>{if(!booking)return;booking.promo=$('#promo-input').value;if(booking.seats.includes(b.dataset.seat))booking.seats=booking.seats.filter(s=>s!==b.dataset.seat);else if(selectedPlaces+movieSeatSize(seats.find(seat=>seat.id===b.dataset.seat))<=booking.data.maxSelectable)booking.seats.push(b.dataset.seat);else return notify(booking.data.show.kind==='concert'?'Đã đạt giới hạn vé của tài khoản cho suất này.':'Tối đa 6 chỗ mỗi đơn.');renderSeats();});
 $('#modal .modal-body').scrollTop=scrollTop;if($('.venue-map-scroll'))$('.venue-map-scroll').scrollLeft=mapScrollLeft;if($('.movie-seat-scroll'))$('.movie-seat-scroll').scrollLeft=seatScrollLeft;bindBookingFood();bindStanding();bindVenueMapBooking();if($('#request-u22'))$('#request-u22').onclick=act(openU22Form);
 if($('#ticket-class'))$('#ticket-class').onchange=ev=>{booking.promo=$('#promo-input').value;booking.ticketClass=ev.target.value;if(booking.ticketClass==='u22')booking.seats=booking.seats.filter(id=>seats.find(seat=>seat.id===id)?.tier!=='couple');renderSeats();};
 $('#promo-input').oninput=ev=>{booking.promo=ev.target.value;saveBookingDraft();};
 $('#hold-form').onsubmit=act(async ev=>{
  ev.preventDefault();const selected=booking;
  if(!selected||selected.submitting||!selected.seats.length)return;
  const body={showId:selected.showId,seats:[...selected.seats].sort(),promo:selected.promo.trim().toUpperCase(),ticketClass:selected.ticketClass,concessions:bookingFoodSelection().sort((a,b)=>a.productId.localeCompare(b.productId))};
  const signature=JSON.stringify(body);
  if(selected.submission?.signature!==signature)selected.submission={signature,key:uid()};
  saveBookingDraft();selected.submitting=true;$('#create-order-btn').disabled=true;
  try{
   const o=await api('/orders',{method:'POST',body,key:selected.submission.key});
   if(booking===selected&&modal.open){clearBookingDraft();booking=null;pendingVoucher='';await showOrder(o);}
  }catch(error){
   selected.submitting=false;
   if(booking===selected&&error.status===409)await refreshBooking(selected);
   throw error;
  }finally{selected.submitting=false;if(booking===selected&&modal.open)renderSeats();}
 });
}
async function showOrder(input){booking=null;const o=typeof input==='string'?await api('/orders/'+encodeURIComponent(input)):input;currentOrder=o;openModal('Chi tiết đơn hàng',orderDetailMarkup(o),{wide:true,order:true});
 bindCopies();bindBankDownload(o);if(config.developmentPayments&&o.snapshot.isSample&&['held','awaiting_review'].includes(o.status)){$('#refresh-order').insertAdjacentHTML('afterend','<section class="dev-payment-panel"><strong>THỬ NGHIỆM CỤC BỘ · KHÔNG CHUYỂN TIỀN</strong><p>Mô phỏng thanh toán thành công để kiểm tra lượt mua, lượt mở túi và ưu đãi.</p><button class="btn secondary" id="simulate-payment">Giả lập thanh toán thành công</button></section>');$('#simulate-payment').onclick=act(async()=>{const button=$('#simulate-payment');button.disabled=true;try{await showOrder(await api('/development/orders/'+o.id+'/pay',{method:'POST',body:{}}));notify('Đã mô phỏng thanh toán; không có giao dịch ngân hàng.');}finally{button.disabled=false;}});}if($('#refresh-auto-payment'))$('#refresh-auto-payment').onclick=act(()=>showOrder(o.id));if($('#report-transfer'))$('#report-transfer').onclick=act(async()=>{await api('/orders/'+o.id+'/report-transfer',{method:'POST',body:{}});notify('Đã gửi yêu cầu kiểm tra. Chưa xác nhận thanh toán và chưa phát vé.');await showOrder(o.id);});if($('#cancel-order'))$('#cancel-order').onclick=act(async()=>showOrder(await api('/orders/'+o.id+'/cancel',{method:'POST',body:{}})));$('#refresh-order').onclick=act(()=>showOrder(o.id));if($('#request-refund'))$('#request-refund').onclick=()=>refundForm(o);bindTickets(o);bindOrderPresentation(o);updateCountdown();}
function copyRow(title,value){return `<div class="copy-row"><span>${esc(title)}: <strong>${esc(value)}</strong></span><button class="btn secondary" data-copy="${esc(value)}">Sao chép</button></div>`;}
function bindCopies(){document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=act(async()=>{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(b.dataset.copy);else{const input=document.createElement('textarea');input.value=b.dataset.copy;document.body.append(input);input.select();const ok=document.execCommand('copy');input.remove();if(!ok)throw Error('Trình duyệt không cho sao chép. Hãy chọn và sao chép văn bản bên cạnh.');}notify('Đã sao chép.');}));}
function qrMarkup(t){const qr=qrcode(0,'M');qr.addData('ALOVE:'+t.token);qr.make();return qr.createSvgTag({cellSize:4,margin:16,scalable:true});}
function ticketMarkup(t,o){const seat=o.items.find(i=>i.seat_id===t.seat_id);return `<article class="ticket-card printable-ticket"><div><h3>${esc(o.snapshot.title)}</h3><p>${timeLabel(o.snapshot.startsAt)} · ${esc(o.snapshot.venue)} · ${esc(o.snapshot.room)}<br>${esc(ticketPlace(o,seat))} · ${esc(label(t.status))}</p><p>Mã vé: ${esc(t.id)}</p>${o.snapshot.isSample?'<strong>Vé lịch thử nghiệm — không có giá trị tại sự kiện bên ngoài.</strong>':''}<div class="profile-actions"><button class="btn secondary" data-print="${esc(t.id)}">In vé</button><button class="btn secondary" data-download="${esc(t.id)}">Tải vé</button></div></div><div class="qr">${qrMarkup(t)}</div></article>`;}
function bindTickets(o){for(const t of o.tickets){const markup=ticketMarkup(t,o).replace(/<div class="profile-actions">[\s\S]*?<\/div>/,'');const doc=`<!doctype html><html lang="vi"><meta charset="utf-8"><title>Vé ${esc(t.id)}</title><style>body{font:16px sans-serif;padding:30px;color:#111}.qr{max-width:260px}svg{width:100%}</style><body>${markup}</body></html>`;const p=document.querySelector(`[data-print="${t.id}"]`);if(p)p.onclick=()=>{let area=$('#print-area');if(!area){area=document.createElement('div');area.id='print-area';document.body.append(area);}area.innerHTML=markup;window.print();};const a=document.querySelector(`[data-download="${t.id}"]`);if(a)a.onclick=()=>download('alove-ticket-'+t.id+'.html',doc,'text/html');}}
function download(filename,data,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function refundForm(o){openModal('Yêu cầu hủy / hoàn',`<p>Đơn ${esc(o.id)}. Chưa ghi nhận hoàn tiền cho đến khi quản trị xác nhận đã chuyển khoản hoàn.</p><form id="refund-form" class="fields"><label class="field">Lý do<textarea name="reason" required maxlength="1000"></textarea></label><label class="field">Ngân hàng, số tài khoản, chủ tài khoản nhận hoàn<textarea name="payoutDetails" required maxlength="500"></textarea></label><button class="btn primary">Gửi yêu cầu</button></form>`);$('#refund-form').onsubmit=act(async ev=>{ev.preventDefault();await showOrder(await api('/orders/'+o.id+'/refund',{method:'POST',body:Object.fromEntries(new FormData(ev.currentTarget))}));});}
function updateCountdown(){if(!currentOrder||!$('#order-countdown'))return;const left=Math.max(0,Math.ceil((currentOrder.expires_at-(Date.now()+serverClockOffset))/1000));const instructions=$('[data-active-payment]');if(instructions&&!left)instructions.hidden=true;$('#order-countdown').textContent=left?`Thời gian giữ còn ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`:'Đã hết hạn giữ ghế — không chuyển tiền khi chưa kiểm tra lại.';}
async function renderTickets(){if(!user)return showAuth('login',()=>showView('tickets'));const {orders}=await api('/orders');$('#tickets-view').innerHTML=`<p class="eyebrow">TÀI KHOẢN ALOVE</p><h1>Vé & đơn hàng của tôi</h1><button class="btn secondary" id="reload-tickets">Làm mới</button>${orders.length?orders.map(o=>`<article class="profile-card"><h2>${esc(o.snapshot.title)}</h2><p>${esc(o.id)} · ${timeLabel(o.snapshot.startsAt)} · Ghế ${o.items.map(i=>esc(i.label)).join(', ')}</p><p>${esc(orderLabel(o))} · ${money(o.payment.status==='simulated'?0:o.total)}${o.snapshot.isSample?' · LỊCH THỬ NGHIỆM':''}</p><button class="btn primary" data-order="${esc(o.id)}">Xem đơn / vé / chuyển khoản</button></article>`).join(''):'<p>Chưa có đơn hàng.</p>'}`;$('#reload-tickets').onclick=act(renderTickets);document.querySelectorAll('[data-order]').forEach(b=>b.onclick=act(()=>showOrder(b.dataset.order)));$('#ticket-count').textContent=String(orders.reduce((n,o)=>n+o.tickets.filter(t=>t.status==='valid').length,0));}
function renderAccount(){if(!user)return showAuth('login',()=>showView('account'));$('#account-view').innerHTML=`<h1>Xin chào, ${esc(user.name)}</h1><p>${esc(user.email)} · ${esc(user.role)}</p><form id="profile-form" class="fields profile-card"><label class="field">Họ tên<input name="name" required maxlength="60" value="${esc(user.name)}"></label><button class="btn primary">Lưu hồ sơ</button></form><form id="password-form" class="fields profile-card"><h2>Đổi mật khẩu</h2><label class="field">Mật khẩu hiện tại<input type="password" name="currentPassword" required autocomplete="current-password"></label><label class="field">Mật khẩu mới<input type="password" name="newPassword" minlength="10" maxlength="128" required autocomplete="new-password"></label><button class="btn secondary">Đổi mật khẩu và kết thúc các phiên cũ</button></form><div id="u22-account-card" class="profile-card">Đang tải trạng thái U22…</div><div class="profile-card"><h2>Dữ liệu demo cũ</h2><p>Dữ liệu cũ trong trình duyệt được giữ nguyên. Có thể xuất đơn demo hoặc lưu bản lưu trữ của đơn cùng email lên server. Không chuyển đơn demo thành vé hoặc khoản thu thật.</p><button class="btn secondary" id="export-legacy">Xuất đơn demo</button><button class="btn secondary" id="import-legacy">Lưu trữ đơn demo của tôi</button></div><button class="btn secondary" id="logout">Đăng xuất</button>`;
 $('#profile-form').onsubmit=act(async ev=>{ev.preventDefault();user=(await api('/profile',{method:'PATCH',body:Object.fromEntries(new FormData(ev.currentTarget))})).user;updateAccountUI();notify('Đã lưu hồ sơ.');});$('#password-form').onsubmit=act(async ev=>{ev.preventDefault();const r=await api('/account/password',{method:'POST',body:Object.fromEntries(new FormData(ev.currentTarget))});csrf=r.csrf;renderAccount();notify('Đã đổi mật khẩu.');});$('#logout').onclick=act(async()=>{await api('/logout',{method:'POST',body:{}});user=null;csrf=null;updateAccountUI();await showView('discover');});
 const legacyOrders=()=>{try{return JSON.parse(localStorage.getItem('alove-demo-v1')||'{}').orders||[];}catch{throw Error('Dữ liệu demo cũ không đọc được; chưa thay đổi dữ liệu.');}};$('#export-legacy').onclick=act(()=>download('alove-legacy-orders.json',JSON.stringify({demo:true,orders:legacyOrders()},null,2)));$('#import-legacy').onclick=act(async()=>{const result=await api('/legacy-import',{method:'POST',body:{orders:legacyOrders().filter(o=>o.email===user.email)}});notify(result.note||'Bản demo đã được lưu trữ trước đó.');});act(loadU22Card)();}
function renderPricing(){$('#pricing-view').innerHTML=`<h1>Bảng giá tham khảo</h1><p class="notice">Khung giá từ tài liệu gốc. Giá được thanh toán lấy theo suất và hạng ghế trên server, hiển thị trong đơn trước khi chuyển khoản.</p><div class="table-scroll"><table class="price-table"><thead><tr><th>Nhóm</th><th>Hạng</th><th>Khoảng giá</th><th>Quà đề xuất trong tài liệu</th></tr></thead><tbody>${config.referencePrices.map(p=>`<tr><td>${esc(p.group)}</td><td>${esc(p.name)}</td><td>${range(p.min,p.max)}</td><td>${esc(p.blind)}</td></tr>`).join('')}</tbody></table></div>`;}
let boxKey=uid(),pendingVoucher='';
let stream=null,scanTimer=null;
function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}clearTimeout(scanTimer);}
async function renderStaff(){if(!['admin','staff'].includes(user?.role))throw Error('Cần tài khoản nhân viên soát vé.');const {shows}=await api('/staff/shows');$('#staff-view').innerHTML=`<h1>Soát vé</h1><form id="scan-form" class="fields profile-card"><label class="field">Suất được phân công<select name="showId" id="scan-show" required>${shows.map(s=>`<option value="${esc(s.id)}">${esc(s.title)} · ${timeLabel(s.starts_at)}${s.is_sample?' · THỬ NGHIỆM':''}</option>`).join('')}</select></label><label class="field">Mã QR hoặc mã vé<input name="token" id="scan-token" required maxlength="200" autocomplete="off"></label><button class="btn primary">Kiểm tra & ghi nhận vào cửa</button><button type="button" class="btn secondary" id="start-camera">Quét bằng camera</button><button type="button" class="btn secondary" id="stop-camera">Dừng camera</button><video id="camera-video" autoplay playsinline muted hidden></video><p id="scan-result" role="status"></p></form><p class="notice">Mỗi vé chỉ được ghi nhận vào cửa một lần. Camera cần HTTPS hoặc localhost và trình duyệt hỗ trợ đọc QR; có thể dùng máy quét bàn phím hoặc nhập mã vé khi camera không khả dụng.</p>`;
 $('#staff-view').insertAdjacentHTML('beforeend',staffFoodMarkup());bindStaffFood();
 $('#scan-form').onsubmit=async ev=>{ev.preventDefault();stopCamera();if(routeFoodScan($('#scan-token').value.trim()))return;const result=$('#scan-result');try{const r=await api('/staff/checkin',{method:'POST',body:Object.fromEntries(new FormData(ev.currentTarget))});result.className='scan-ok';result.textContent=r.message+' · '+r.title+' · Ghế '+r.seat;$('#scan-token').value='';}catch(e){result.className='form-error';result.textContent=e.message;}};
 $('#stop-camera').onclick=stopCamera;$('#start-camera').onclick=act(async()=>{stopCamera();if(!navigator.mediaDevices?.getUserMedia||!window.isSecureContext)throw Error('Camera cần HTTPS hoặc localhost. Hãy nhập mã vé trên thiết bị này.');if(!('BarcodeDetector' in window))throw Error('Trình duyệt chưa hỗ trợ đọc QR bằng camera. Hãy dùng máy quét hoặc nhập mã vé.');const formats=await BarcodeDetector.getSupportedFormats();if(!formats.includes('qr_code'))throw Error('Trình duyệt chưa hỗ trợ QR.');const detector=new BarcodeDetector({formats:['qr_code']});stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});const video=$('#camera-video');video.hidden=false;video.srcObject=stream;await video.play();const scan=async()=>{if(!stream)return;try{const codes=await detector.detect(video);if(codes.length){const raw=codes[0].rawValue;stopCamera();if(!routeFoodScan(raw)){$('#scan-token').value=raw;$('#scan-form').requestSubmit();}return;}}catch{}scanTimer=setTimeout(scan,300);};scan();});}

document.addEventListener('click',act(async ev=>{
 const tab=ev.target.closest('[data-catalog]');
 if(tab){
  const view={now:'movies',upcoming:'upcoming',concert:'concerts'}[tab.dataset.catalog];
  if(view)await showView(view,{scroll:false});
  return;
 }
 const detail=ev.target.closest('[data-detail]');
 if(detail)await showDetail(detail.dataset.detail);
 const page=ev.target.closest('[data-page]');
 if(page){ev.preventDefault();await showView(page.dataset.page);}
}));
$('#account-button').onclick=()=>requireAuth(()=>showView(user?.role==='admin'?'admin':'account'));$('#register-button').onclick=()=>showAuth('register');$('#my-tickets').onclick=()=>requireAuth(()=>showView('tickets'));$('#footer-tickets').onclick=()=>requireAuth(()=>showView('tickets'));$('#member-link').onclick=ev=>{ev.preventDefault();requireAuth(()=>showView('account'));};document.querySelectorAll('.logo').forEach(a=>a.onclick=act(ev=>{ev.preventDefault();return showView('discover');}));$('#header-city').onchange=ev=>{$('#city').value=ev.target.value;renderCatalog();};$('#city').addEventListener('change',()=>$('#header-city').value=$('#city').value);
setInterval(updateCountdown,1000);
setInterval(()=>void refreshBooking(booking),4000);
window.addEventListener('pageshow',ev=>{if(ev.persisted)void refreshBooking(booking);});
function concertBookingEventId(route){
 return /^concerts\/book\/([a-z0-9-]+)$/.exec(route)?.[1];
}
window.addEventListener('hashchange',act(async()=>{
 const route=location.hash.slice(1)||'discover';
 if(catalogViews.includes(route)){
  if(modal.open)modal.close();
  return showView(route);
 }
 const eventId=concertBookingEventId(route);
 if(!eventId)return;
 const draft=history.state?.booking;
 await showView('concerts');
 await openConcertBooking(eventId,draft);
}));
function replaceCatalog(catalog){
 catalogClockOffset=(catalog.serverTime||Date.now())-Date.now();
 EVENTS.splice(0,EVENTS.length,...catalog.events);
 clearTimeout(releaseRefreshTimer);
 const nextRelease=Math.min(...EVENTS.filter(event=>event.autoRelease===true&&event.catalogState==='upcoming')
  .map(event=>dayStamp(event.releaseDate)).filter(Number.isFinite));
 if(Number.isFinite(nextRelease)){
  const delay=nextRelease-(Date.now()+catalogClockOffset)+100;
  releaseRefreshTimer=setTimeout(refreshReleasedCatalog,Math.min(2147483647,Math.max(100,delay)));
 }
}
async function refreshReleasedCatalog(){
 try{
  replaceCatalog(await api('/events'));
  if(catalogViews.includes(activeView))renderCatalog();
 }catch{
  releaseRefreshTimer=setTimeout(refreshReleasedCatalog,30000);
 }
}
async function openConcertBooking(eventId,draft){
 const event=findEvent(eventId);
 if(event?.kind!=='concert')throw Error('Không tìm thấy concert.');
 const {shows}=await api('/events/'+encodeURIComponent(eventId)+'/shows');
 const resumed=shows.find(show=>show.id===draft?.showId&&draft.userId===user?.id);
 const nextShow=resumed||shows[0];
 if(nextShow)await startBooking(nextShow.id,resumed?draft:undefined);
 else await showDetail(eventId);
}
async function boot(){
 const resetToken=recoveryTokenFromLocation(),draft=history.state?.booking,route=location.hash.slice(1);
 const concertBooking=concertBookingEventId(route);
 try{
  const [session,catalog,settings]=await Promise.all([api('/session'),api('/events'),api('/config')]);
  user=session.user;
  csrf=session.csrf;
  config=settings;
  replaceCatalog(catalog);
  updateAccountUI();
  renderCatalog();
  const directCatalog=catalogViews.includes(route)&&route!=='discover';
  const page=concertBooking&&!resetToken?'concerts':directCatalog&&!resetToken?route:user?.role==='admin'&&!resetToken?'admin':['tickets','account','pricing','offers','admin','staff'].includes(route)?route:'discover';
  await showView(page);
  if(resetToken)await showResetPassword(resetToken);
  else if(concertBooking)await act(()=>openConcertBooking(concertBooking,draft))();
  else if(user&&catalogViews.includes(activeView)&&draft?.userId===user.id)await act(()=>startBooking(draft.showId,draft))();
 }catch(e){$('#results-count').textContent='Không tải được dữ liệu từ máy chủ: '+e.message;notify(e.message);}
}
