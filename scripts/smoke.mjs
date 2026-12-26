const base = process.argv[2] || 'http://localhost:3000'
const email = 'smoke+' + Date.now() + '@test.in'
const j = async (p,m='GET',b,t) => { const r = await fetch(base+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(t||'')},body:b?JSON.stringify(b):undefined}); const d = await r.json().catch(()=>({})); if(!r.ok) throw new Error(p+' '+r.status+' '+JSON.stringify(d)); return d }
console.log('health', await j('/api/v1/health'))
const reg = await j('/api/v1/auth/register','POST',{name:'Smoke',email,password:'secret1'})
const prod = await j('/api/v1/products','POST',{name:'Smoke Item',price:10,quantity:4},reg.token)
const sale = await j('/api/v1/sales','POST',{items:[{productId:prod.product.id,quantity:2}]},reg.token)
console.log('sale', sale.sale.saleValue, 'stats', await j('/api/v1/stats','GET',null,reg.token))
await j('/api/v1/products/'+prod.product.id,'DELETE',null,reg.token)
console.log('Smoke passed')
