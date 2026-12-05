// Cache hors-ligne : la caisse continue de fonctionner sans Internet.
const C='caisse-v36';
const FILES=['./','./index.html','./kitchen.html','./salle.html','./sync.js','./awake.js','./awake.mp4','./manifest.webmanifest','./icon.svg','./icon-512.png',...['kebab','americain','panini','cheeseburger','double-cheese','chicken-burger','tacos-m','tacos-l','frites','nuggets','coca','eau','ice-tea','tiramisu','donut'].map(n=>'./photos/'+n+'.jpg'),
  ...['seul','menu','poulet','steak-hache','kebab','cordon-bleu','fromage','oeuf','bacon','double-viande','33cl','50cl'].map(n=>'./photos/options/'+n+'.jpg')];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  // Autres sites : seules les bibliothèques (Firebase, QR code) sont mises en cache ; la connexion temps réel passe directement.
  const u=new URL(e.request.url);
  if(u.origin!==location.origin&&!/(^|\.)gstatic\.com$|(^|\.)jsdelivr\.net$/.test(u.hostname))return;
  // Réglages de synchro : réseau d'abord, pour prendre en compte tout de suite une nouvelle configuration.
  if(u.pathname.endsWith('/sync.js')){e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const cl=r.clone();caches.open(C).then(c=>c.put(e.request,cl))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));return}
  // Page : réseau d'abord (toujours la dernière version), cache si pas d'Internet.
  if(e.request.mode==='navigate'){
    const page=u.pathname.endsWith('kitchen.html')?'./kitchen.html':u.pathname.endsWith('salle.html')?'./salle.html':'./index.html';
    e.respondWith(fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(r=>{const cl=r.clone();caches.open(C).then(c=>c.put(page,cl));return r})
      .catch(()=>caches.match(page).then(r=>r||caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(cached=>{
    const net=fetch(e.request).then(r=>{if(r.ok){const cl=r.clone();caches.open(C).then(c=>c.put(e.request,cl))}return r}).catch(()=>cached);
    return cached||net;
  }));
});
