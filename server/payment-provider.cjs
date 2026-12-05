'use strict';
// Provider boundary: a future verified webhook must reuse the same domain
// transaction and receipt uniqueness checks. This adapter never reads a bank.
function manualBankProvider(domain){return {
 name:'manual_bank_transfer',
 instructions:()=>domain.settings().bank,
 report:(user,orderId)=>domain.reportPayment(user,orderId),
 review:(admin,orderId,receipt)=>domain.reviewPayment(admin,orderId,receipt)
};}
module.exports={manualBankProvider};
