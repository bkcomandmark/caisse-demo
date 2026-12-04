// Cache hors-ligne : la caisse continue de fonctionner sans Internet.
const C='caisse-v10';
const FILES=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-512.png',...['kebab','americain','panini','cheeseburger','double-cheese','chicken-burger','tacos-m','tacos-l','frites','nuggets','coca','eau','ice-tea','tiramisu','donut'].map(n=>'./photos/'+n+'.jpg'),
  ...['seul','menu','poulet','steak-hache','kebab','cordon-bleu','fromage','oeuf','bacon','double-viande','33cl','50cl'].map(n=>'./photos/options/'+n+'.jpg')];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  // Page : réseau d'abord (toujours la dernière version), cache si pas d'Internet.
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(r=>{const cl=r.clone();caches.open(C).then(c=>c.put('./index.html',cl));return r})
      .catch(()=>caches.match('./index.html').then(r=>r||caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(cached=>{
    const net=fetch(e.request).then(r=>{if(r.ok){const cl=r.clone();caches.open(C).then(c=>c.put(e.request,cl))}return r}).catch(()=>cached);
    return cached||net;
  }));
});
