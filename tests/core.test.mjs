import assert from 'node:assert'
import { initialState, handle } from '../api/_lib/core.mjs'
const s = initialState(), S = 'test-secret'
let r = handle(s,'POST','/api/v1/auth/register',{name:'Muthu',email:'m@test.in',password:'secret1'},'',S)
assert.equal(r.status,201); const tok = r.body.token
assert.throws(()=>handle(s,'POST','/api/v1/auth/register',{name:'X',email:'m@test.in',password:'secret1'},'',S),/exists/)
assert.throws(()=>handle(s,'POST','/api/v1/auth/login',{email:'m@test.in',password:'wrong'},'',S),/Invalid/)
assert.equal(handle(s,'POST','/api/v1/auth/login',{email:'m@test.in',password:'secret1'},'',S).status,200)
assert.throws(()=>handle(s,'GET','/api/v1/products',{},'',S),/Login/)
r = handle(s,'POST','/api/v1/products',{name:'Notebook',price:50,quantity:10,category:'Stationery'},tok,S)
assert.equal(r.status,201); const pid = r.body.product.id
assert.throws(()=>handle(s,'POST','/api/v1/products',{name:'',price:-1,quantity:1.5},tok,S))
assert.equal(handle(s,'GET','/api/v1/products',{keyword:'note'},tok,S).body.length,1)
r = handle(s,'PUT','/api/v1/products/'+pid,{price:60},tok,S); assert.equal(r.body.product.price,60); assert.equal(r.body.product.quantity,10)
r = handle(s,'POST',`/api/v1/products/${pid}/stock`,{delta:5},tok,S); assert.equal(r.body.product.quantity,15)
assert.throws(()=>handle(s,'POST',`/api/v1/products/${pid}/stock`,{delta:-99},tok,S),/stock/)
r = handle(s,'POST','/api/v1/sales',{items:[{productId:pid,quantity:3}]},tok,S)
assert.equal(r.body.sale.saleValue,180)
assert.equal(handle(s,'GET','/api/v1/products/'+pid,{},tok,S).body.quantity,12)
assert.throws(()=>handle(s,'POST','/api/v1/sales',{items:[{productId:pid,quantity:99}]},tok,S),/stock/)
const stats = handle(s,'GET','/api/v1/stats',{},tok,S).body
assert.deepEqual([stats.products,stats.totalStock,stats.revenue],[1,12,180])
// other user cannot see product
const t2 = handle(s,'POST','/api/v1/auth/register',{name:'Other',email:'o@test.in',password:'secret1'},'',S).body.token
assert.equal(handle(s,'GET','/api/v1/products',{},t2,S).body.length,0)
assert.throws(()=>handle(s,'DELETE','/api/v1/products/'+pid,{},t2,S),/not found/)
assert.equal(handle(s,'DELETE','/api/v1/products/'+pid,{},tok,S).status,200)
console.log('All core tests passed')
