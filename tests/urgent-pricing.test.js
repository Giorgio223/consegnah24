const test=require('node:test'),assert=require('node:assert/strict'),p=require('../js/urgent-pricing');
test('Milan winter, less than 60 minutes costs 20 euros',()=>{const n=Date.parse('2026-12-05T14:00:00Z');assert.equal(p.fee('2026-12-05','15:30',n),20);assert.equal(p.fee('2026-12-05','15:45',n),20);assert.equal(p.fee('2026-12-05','16:00',n),0);assert.equal(p.fee('2026-12-05','17:00',n),0);assert.throws(()=>p.fee('2026-12-05','14:59',n))});
test('Rome timezone summer and midnight',()=>{assert.equal(p.fee('2027-07-05','00:15',Date.parse('2027-07-04T21:45:00Z')),20);assert.equal(p.fee('2027-07-05','01:00',Date.parse('2027-07-04T22:00:00Z')),0)});
test('nonexistent local DST time is rejected',()=>assert.throws(()=>p.fee('2027-03-28','02:30',Date.parse('2027-03-28T00:00:00Z'))));
