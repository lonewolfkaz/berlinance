const NAME='riso-0b3e252529',FILES=["./","game-0b3e252529.js","game-0b3e252529.css","icon.svg","app.webmanifest","fonts/dela-cyrillic.woff2","fonts/dela-latin.woff2","fonts/golos-text-cyrillic-wght-normal.woff2","fonts/golos-text-latin-wght-normal.woff2"]
addEventListener('install',(e)=>{e.waitUntil(caches.open(NAME).then((c)=>c.addAll(FILES.map((f)=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting()))})
addEventListener('activate',(e)=>{e.waitUntil(caches.keys().then((k)=>Promise.all(k.filter((n)=>/^(riso|knete)-/.test(n)&&n!==NAME).map((n)=>caches.delete(n)))).then(()=>clients.claim()))})
addEventListener('fetch',(e)=>{const q=e.request;if(q.method!=='GET'||!q.url.startsWith(registration.scope))return
if(q.mode==='navigate'){const late=new Promise((_,no)=>setTimeout(no,3000));e.respondWith(Promise.race([fetch(q.url,{cache:'no-cache'}),late]).catch(()=>caches.match('./',{cacheName:NAME}).then((r)=>r||fetch(q))));return}
e.respondWith(caches.match(q,{cacheName:NAME}).then((r)=>r||fetch(q)))})
