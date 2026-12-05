'use strict';
const {ensure,integer,text}=require('./security.cjs');
// NAPAS/EMV merchant-presented TLV. Reference receiver decoded from the user's
// original QR; do not infer an account/BIN from an image or a display name.
const ORIGINAL_PAYLOAD='00020101021138580010A000000727012800069704070114190751702990110208QRIBFTTA53037045802VN83008400630410C4';
const ORIGINAL_RECEIVER={bin:'970407',accountNumber:'19075170299011'};
function crc16(input){let crc=0xffff;for(const byte of Buffer.from(input,'utf8')){crc^=byte<<8;for(let i=0;i<8;i++)crc=(crc&0x8000)?((crc<<1)^0x1021)&0xffff:(crc<<1)&0xffff;}return crc.toString(16).toUpperCase().padStart(4,'0');}
function tlv(tag,value){ensure(/^\d{2}$/.test(tag)&&typeof value==='string',400,'Trường QR không hợp lệ.');const length=Buffer.byteLength(value,'utf8');ensure(length<=99,400,'Trường QR quá dài.');return tag+String(length).padStart(2,'0')+value;}
function parseTlv(payload){ensure(typeof payload==='string'&&/^[\x20-\x7e]*$/.test(payload),400,'QR cần payload ASCII.');let i=0;const fields=[];while(i<payload.length){ensure(/^\d{4}$/.test(payload.slice(i,i+4)),400,'QR sai cấu trúc TLV.');const tag=payload.slice(i,i+2),length=Number(payload.slice(i+2,i+4));ensure(i+4+length<=payload.length,400,'QR sai độ dài TLV.');ensure(!fields.some(f=>f.tag===tag),400,'QR có trường lặp.');fields.push({tag,value:payload.slice(i+4,i+4+length)});i+=length+4;}return fields;}
function decodeBankQr(payload){const fields=parseTlv(payload),get=tag=>fields.find(f=>f.tag===tag)?.value;ensure(fields.at(-1)?.tag==='63'&&get('63')?.length===4&&crc16(payload.slice(0,-4))===get('63'),400,'CRC của QR không đúng.');const merchant=parseTlv(get('38')||'');const nested=tag=>merchant.find(f=>f.tag===tag)?.value;ensure(nested('00')==='A000000727'&&nested('02')==='QRIBFTTA',400,'QR không phải chuyển khoản tài khoản NAPAS.');const receiver=Object.fromEntries(parseTlv(nested('01')||'').map(f=>[f.tag,f.value]));const additional=get('62')?Object.fromEntries(parseTlv(get('62')).map(f=>[f.tag,f.value])):{};return {bin:receiver['00'],accountNumber:receiver['01'],amount:get('54')===undefined?null:Number(get('54')),reference:additional['08']||null,currency:get('53'),country:get('58'),initiation:get('01'),fields};}
function createBankQr(bank,amount,reference){
 ensure(bank&&/^\d{6}$/.test(bank.bin||''),400,'Chưa cấu hình mã BIN ngân hàng 6 chữ số.');ensure(/^\d{6,19}$/.test(bank.accountNumber||''),400,'Số tài khoản QR không hợp lệ.');integer(amount,'Số tiền QR',1,9999999999999);text(reference,'Nội dung chuyển khoản',25);ensure(/^[A-Z0-9 ]+$/.test(reference),400,'Nội dung QR chỉ dùng chữ in hoa không dấu và số.');
 const beneficiary=tlv('00',bank.bin)+tlv('01',bank.accountNumber);const merchant=tlv('00','A000000727')+tlv('01',beneficiary)+tlv('02','QRIBFTTA');
 // Preserve the original service/currency/country and empty bank-specific tags.
 const payload=tlv('00','01')+tlv('01','12')+tlv('38',merchant)+tlv('53','704')+tlv('54',String(amount))+tlv('58','VN')+tlv('62',tlv('08',reference))+tlv('83','')+tlv('84','')+'6304';
 return payload+crc16(payload);
}
function paymentInstructions(bank,amount,reference){let qrPayload=null,error=null;try{if(amount>0)qrPayload=createBankQr(bank,amount,reference);}catch(e){error=e.message;}return {bank,amount,reference,qrPayload,qrMode:qrPayload?'order':'static',qrError:error,autoConfirmationConfigured:false};}
module.exports={crc16,tlv,parseTlv,decodeBankQr,createBankQr,paymentInstructions,ORIGINAL_PAYLOAD,ORIGINAL_RECEIVER};
