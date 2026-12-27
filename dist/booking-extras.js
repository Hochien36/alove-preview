'use strict';
function foodImage(p){const key=p.kind==='combo'?'combo':p.kind==='popcorn'?'popcorn':/water|suối/i.test(p.product_id||p.id||p.name)?'water':'cola';return `<img class="food-photo food-photo-${key}" src="/assets/food/${key}.jpg" alt="${esc(p.name)} — ảnh minh họa" width="320" height="240" decoding="async">`;}
function foodQuantityLimit(product,selection){
 const otherItems=Object.entries(selection).filter(([id,quantity])=>id!==product.id&&quantity>0);
 const otherQuantity=otherItems.reduce((total,[,quantity])=>total+quantity,0);
 return otherItems.length>=10?0:Math.max(0,Math.min(10,product.stock,20-otherQuantity));
}
function bookingFoodMarkup(){
 if(booking.data.show.kind!=='movie')return '';
 const products=booking.data.concessions||[];
 return `<section class="booking-food"><div class="food-heading"><h3>Bắp & nước</h3><span>Không bắt buộc</span></div>
  ${products.length?`<div class="food-grid">${products.map(product=>{
   const quantity=booking.concessions[product.id]||0;
   const limit=foodQuantityLimit(product,booking.concessions);
   return `<article class="food-card ${quantity?'picked':''}" data-food-card="${esc(product.id)}">
    ${foodImage(product)}<div><h4>${esc(product.name)}</h4><p>${esc(product.description)}</p><strong>${money(product.price)}</strong><small>${product.is_sample?'Sản phẩm thử nghiệm · ':''}${product.stock?'Còn '+product.stock:'Hết hàng'}</small></div>
    <div class="food-controls"><div class="food-stepper" role="group" aria-label="Số lượng ${esc(product.name)}">
     <button type="button" data-food-step="-1" aria-label="Giảm ${esc(product.name)}" ${quantity?'':'disabled'}>−</button>
     <input type="number" min="0" max="${limit}" step="1" value="${quantity}" data-food="${esc(product.id)}" aria-label="Số lượng ${esc(product.name)}" ${limit?'':'disabled'}>
     <button type="button" data-food-step="1" aria-label="Thêm ${esc(product.name)}" ${quantity<limit?'':'disabled'}>+</button>
    </div><button type="button" class="food-remove" data-food-remove aria-label="Xóa ${esc(product.name)}" ${quantity?'':'disabled'}>Xóa món</button></div>
   </article>`;
  }).join('')}</div><p class="food-photo-note">Ảnh minh họa · Bao bì thực tế có thể khác.</p><p class="food-hint">Bắp nước được giữ cùng vé khi tạo đơn. Ưu đãi vé chỉ áp dụng cho tiền vé.</p>`:'<p>Địa điểm này chưa mở bán bắp nước.</p>'}
 </section>`;
}
function reconcileBookingFood(current,data){
 const selection={};
 const products=new Map((data.concessions||[]).map(product=>[product.id,product]));
 for(const [id,quantity] of Object.entries(current.concessions||{})){
  const product=products.get(id);
  if(!product||!Number.isInteger(quantity)||quantity<=0)continue;
  const available=Math.min(quantity,foodQuantityLimit(product,selection));
  if(available>0)selection[id]=available;
 }
 const changed=Object.entries(current.concessions||{}).some(([id,quantity])=>quantity>0&&selection[id]!==quantity);
 current.concessions=selection;
 return changed;
}
function syncBookingFood(editedInput){
 for(const card of document.querySelectorAll('[data-food-card]')){
  const id=card.dataset.foodCard,product=booking.data.concessions.find(item=>item.id===id);
  const quantity=booking.concessions[id]||0;
  const limit=product?foodQuantityLimit(product,booking.concessions):0;
  const input=card.querySelector('[data-food]');
  const minus=card.querySelector('[data-food-step="-1"]'),plus=card.querySelector('[data-food-step="1"]'),remove=card.querySelector('[data-food-remove]');
  card.classList.toggle('picked',quantity>0);
  input.max=limit;
  if(input!==editedInput){
   input.value=quantity;
   input.setCustomValidity('');
  }
  input.disabled=limit===0;
  minus.disabled=remove.disabled=quantity===0;
  plus.disabled=quantity>=limit;
  if(document.activeElement===remove&&remove.disabled)plus.focus({preventScroll:true});
 }
 $('#booking-estimate').innerHTML=bookingEstimate();
}
function bindBookingFood(){
 for(const card of document.querySelectorAll('[data-food-card]')){
  const input=card.querySelector('[data-food]'),id=input.dataset.food;
  const commit=(quantity,editing=false)=>{
   if(booking.submitting)return;
   const product=booking.data.concessions.find(item=>item.id===id);
   const limit=product?foodQuantityLimit(product,booking.concessions):0;
   if(!Number.isInteger(quantity)||quantity<0||quantity>limit){
    input.setCustomValidity(`Nhập số lượng từ 0 đến ${limit}.`);
    return;
   }
   input.setCustomValidity('');
   if(quantity)booking.concessions[id]=quantity;
   else delete booking.concessions[id];
   saveBookingDraft();
   syncBookingFood(editing?input:null);
  };
  input.oninput=()=>commit(input.valueAsNumber,true);
  input.onchange=()=>{
   if(!input.validity.valid)input.value=booking.concessions[id]||0;
   commit(input.valueAsNumber);
  };
  for(const button of card.querySelectorAll('[data-food-step]')){
   button.onclick=()=>commit((booking.concessions[id]||0)+Number(button.dataset.foodStep));
  }
  card.querySelector('[data-food-remove]').onclick=()=>commit(0);
 }
}
function bookingFoodSelection(){
 return Object.entries(booking.concessions||{}).map(([productId,quantity])=>({productId,quantity}));
}
function bookingEstimate(){
 const prices=booking.data.show.prices;
 const ticket=booking.seats.reduce((total,id)=>{
  const seat=booking.data.seats.find(item=>item.id===id);
  return total+(seat?(prices[booking.ticketClass==='u22'?'u22':seat.tier]||0):0);
 },0);
 const food=(booking.data.concessions||[]).reduce((total,product)=>total+(booking.concessions[product.id]||0)*product.price,0);
 return `<span>Vé tạm tính <strong>${money(ticket)}</strong></span><span>Bắp nước <strong data-estimate-food>${money(food)}</strong></span><span>Tổng trước ưu đãi <strong data-estimate-total>${money(ticket+food)}</strong></span>`;
}
function foodReceiptMarkup(order){
 const items=order.concessions?.items||[];
 if(!items.length)return '';
 return `<div class="order-receipt-food"><div><span>Bắp & nước</span><strong>${money(order.addons_total)}</strong></div>
  <ul>${items.map(item=>`<li><span>${esc(item.name)} × ${item.quantity}</span><strong>${money(item.quantity*item.unit_price)}</strong></li>`).join('')}</ul></div>`;
}
function foodOrderMarkup(o){const {items,claim}=o.concessions;return `<section class="food-order-panel"><div class="food-heading"><div><p class="eyebrow">ĐỒ ĂN MUA KÈM</p><h3>Bắp & nước của bạn</h3></div><strong>${money(o.addons_total)}</strong></div><div class="food-order-items">${items.map(i=>`<div><span class="food-order-product">${foodImage(i)}<span>${esc(i.name)} <b>×${i.quantity}</b></span></span><strong>${money(i.unit_price*i.quantity)}</strong></div>`).join('')}</div>${claim?`<div class="food-claim" data-food-claim="${esc(claim.id)}"><div><span class="badge lime">${claim.status==='ready'?'CHƯA NHẬN ĐỒ':claim.status==='collected'?'ĐÃ NHẬN ĐỒ':'ĐÃ HỦY'}</span><p>Xuất trình mã này tại quầy bắp nước. Nhân viên đối chiếu và bàn giao toàn bộ phần mua kèm một lần.</p>${copyRow('Mã nhận đồ',claim.id)}${o.status==='refund_requested'?'<p class="notice">Mã nhận đồ đang tạm khóa khi xử lý hoàn.</p>':''}</div><div class="food-claim-qr" aria-label="QR nhận bắp nước">${bankQrMarkup('ALOVE-FOOD:'+claim.token)}</div></div>`:'<p class="food-hint">Mã nhận đồ sẽ được tạo sau khi thanh toán được xác nhận.</p>'}</section>`;}
function staffFoodMarkup(){return `<section class="profile-card food-staff"><h2>Nhận bắp & nước</h2><p>Quét mã bằng máy quét hoặc nhập mã nhận đồ, đối chiếu danh sách rồi xác nhận sau khi giao đủ.</p><form id="food-lookup-form" class="fields"><label class="field">QR / mã nhận đồ<input id="food-token" required maxlength="200" autocomplete="off"></label><button class="btn secondary">Tra cứu đồ mua kèm</button></form><div id="food-lookup-result" role="status"></div></section>`;}
function bindStaffFood(){let selectedToken='';$('#food-lookup-form').onsubmit=act(async ev=>{ev.preventDefault();selectedToken=$('#food-token').value.trim();const result=await api('/staff/concessions/lookup',{method:'POST',body:{token:selectedToken}});$('#food-lookup-result').innerHTML=`<h3>${esc(result.title)}</h3><p>Đơn ${esc(result.orderId)}</p>${result.items.map(i=>`<p>${esc(i.name)} × <strong>${i.quantity}</strong></p>`).join('')}${result.status==='collected'?'<p class="form-error">Đồ đã được bàn giao trước đó.</p>':'<label><input type="checkbox" id="food-delivered"> Tôi đã bàn giao đủ đồ cho khách</label><button class="btn primary" id="confirm-food-delivery">Đã bàn giao đủ</button>'}`;if($('#confirm-food-delivery'))$('#confirm-food-delivery').onclick=act(async()=>{if(!$('#food-delivered').checked)throw Error('Cần bàn giao và xác nhận đã giao đủ đồ.');const done=await api('/staff/concessions/collect',{method:'POST',body:{token:selectedToken,confirmDelivered:true}});$('#food-lookup-result').innerHTML=`<p class="scan-ok">${esc(done.message)}</p>`;});});}
function routeFoodScan(raw){if(!raw.startsWith('ALOVE-FOOD:')||!$('#food-token'))return false;$('#food-token').value=raw;$('#food-lookup-form').requestSubmit();$('.food-staff').scrollIntoView({behavior:'smooth'});return true;}
function printableFoodMarkup(o){const c=o.concessions;if(!c?.claim)return '';return `<article class="ticket-card"><div><h3>Bắp & nước · ${esc(o.snapshot.title)}</h3><p>${esc(o.snapshot.venue)} · ${timeLabel(o.snapshot.startsAt)}</p>${c.items.map(i=>`<p>${esc(i.name)} × ${i.quantity}</p>`).join('')}<p>Mã nhận đồ: ${esc(c.claim.id)}</p><p>${c.claim.status==='collected'?'Đã nhận đồ':c.claim.status==='cancelled'?'Đã hủy':'Xuất trình mã tại quầy; chỉ được nhận một lần.'}</p>${o.snapshot.isSample?'<strong>Đơn thử nghiệm — không quy đổi ngoài hệ thống.</strong>':''}</div><div class="qr">${bankQrMarkup('ALOVE-FOOD:'+c.claim.token)}</div></article>`;}
