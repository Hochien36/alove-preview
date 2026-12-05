'use strict';
const crypto=require('node:crypto');const {promisify}=require('node:util');
const scrypt=promisify(crypto.scrypt);
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const token=()=>crypto.randomBytes(32).toString('base64url');
async function hashPassword(password){const salt=crypto.randomBytes(16).toString('hex');const key=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});return `scrypt:32768:8:1:${salt}:${key.toString('hex')}`;}
async function verifyPassword(password,encoded){const [alg,n,r,p,salt,hash]=encoded.split(':');if(alg!=='scrypt')return false;const key=await scrypt(password,salt,64,{N:Number(n),r:Number(r),p:Number(p),maxmem:64*1024*1024});return crypto.timingSafeEqual(key,Buffer.from(hash,'hex'));}
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
function ensure(condition,status,message){if(!condition)throw new HttpError(status,message);}
function text(value,name,max=200,min=1){ensure(typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max,400,`${name} không hợp lệ (${min}–${max} ký tự).`);return value.trim();}
function integer(value,name,min=0,max=1000000000){ensure(Number.isSafeInteger(value)&&value>=min&&value<=max,400,`${name} không hợp lệ.`);return value;}
module.exports={hashPassword,verifyPassword,digest,token,HttpError,ensure,text,integer};
