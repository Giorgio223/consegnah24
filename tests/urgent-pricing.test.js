const test=require('node:test'),assert=require('node:assert/strict'),p=require('../js/urgent-pricing');
const n=Date.parse('2026-12-05T14:00:00Z');
test('Milan and cumulative fees',()=>{for(const [d,a,b,expected] of [['2026-12-05','15:45','16:15',30],['2026-12-05','16:00','17:00',25],['2026-12-06','17:00','17:30',10],['2026-12-06','17:00','18:00',5],['2026-12-06','17:00','19:00',0],['2026-12-06','23:45','00:15',10]])assert.equal(p.breakdown(d,a,b,n).total,expected);assert.throws(()=>p.breakdown('2026-12-05','14:59','15:30',n))});
test('summer UTC and midnight',()=>assert.equal(p.breakdown('2027-07-05','00:15','00:45',Date.parse('2027-07-04T21:45:00Z')).total,30));
test('invalid daylight saving time',()=>assert.throws(()=>p.breakdown('2027-03-28','02:30','03:00',Date.parse('2027-03-28T00:00:00Z'))));
