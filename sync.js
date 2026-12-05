/* Synchronisation caisse ⇄ écrans cuisine.
   - Si FIREBASE_CONFIG est renseigné : Firebase Firestore, temps réel entre tous les appareils.
   - Sinon : mode test local (les onglets d'un même navigateur se parlent), pour essayer sans compte.
   Les données d'un commerce sont rangées sous shops/{identifiant secret du commerce}/… */

// Projet Firebase « appli-caisse » (ces valeurs sont publiques par nature ; la sécurité repose sur les règles Firestore)
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCc3ZAMi3dKSADrdVyFch9s_5sdBZuQbRc",
  authDomain: "appli-caisse.firebaseapp.com",
  projectId: "appli-caisse",
  storageBucket: "appli-caisse.firebasestorage.app",
  messagingSenderId: "1069632264070",
  appId: "1:1069632264070:web:a6540dfede7aa792853e07"
};
const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';

// Applique une modification { set:{'st.x':'prep'}, rm:{open:id}, add:{open:id} } à un objet (mode local)
function applyLocal(t, ch) {
  for (const [k, v] of Object.entries(ch.set || {})) {
    const p = k.split('.'); let o = t;
    for (const s of p.slice(0, -1)) o = o[s] = o[s] || {};
    o[p.at(-1)] = v;
  }
  for (const [k, v] of Object.entries(ch.rm || {})) t[k] = (t[k] || []).filter(x => x !== v);
  for (const [k, v] of Object.entries(ch.add || {})) { t[k] = t[k] || []; if (!t[k].includes(v)) t[k].push(v); }
}

function localApi() {
  const KT = s => 'kt:' + s, KS = s => 'ks:' + s, subs = new Set();
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } };
  const set = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); subs.forEach(f => f()); };
  addEventListener('storage', e => { if (e.key && /^k[ts]:/.test(e.key)) subs.forEach(f => f()); });
  const sub = fn => { subs.add(fn); fn(); return () => subs.delete(fn); };
  return {
    mode: 'local',
    async put(shop, t) {
      const o = get(KT(shop)), lim = Date.now() - 2 * 864e5;
      for (const id in o) if (Date.parse(o[id].at) < lim) delete o[id]; // on ne garde que 2 jours
      o[t.id] = { ...o[t.id], ...t }; set(KT(shop), o);
    },
    async patch(shop, id, ch) { const o = get(KT(shop)); if (!o[id]) return; applyLocal(o[id], ch); set(KT(shop), o); },
    watchScreen: (shop, sid, cb) => sub(() => cb(Object.values(get(KT(shop))).filter(t => (t.open || []).includes(sid)))),
    watchDay: (shop, day, cb) => sub(() => cb(Object.values(get(KT(shop))).filter(t => t.day === day))),
    async putScreen(shop, sc) { const o = get(KS(shop)); o[sc.id] = sc; set(KS(shop), o); },
    async delScreen(shop, id) { const o = get(KS(shop)); delete o[id]; set(KS(shop), o); },
    watchScreenInfo: (shop, sid, cb) => sub(() => cb(get(KS(shop))[sid] || null)),
    async listScreens(shop) { return Object.values(get(KS(shop))); },
  };
}

async function firebaseApi() {
  const [{ initializeApp }, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]);
  const app = initializeApp(FIREBASE_CONFIG);
  let db;
  // Écrans cuisine / salle : cache en mémoire, plus réactif (le cache disque partagé entre onglets ralentit l'affichage, surtout sur iPhone).
  // La caisse garde le cache disque pour ne perdre aucun envoi sans Internet.
  const screen = /(kitchen|salle)\.html$/.test(location.pathname);
  try { db = fs.initializeFirestore(app, { localCache: screen ? fs.memoryLocalCache() : fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }); }
  catch (e) { db = fs.getFirestore(app); }
  const tickets = shop => fs.collection(db, 'shops', shop, 'tickets');
  const conv = ch => {
    const o = { ...(ch.set || {}) };
    for (const [k, v] of Object.entries(ch.rm || {})) o[k] = fs.arrayRemove(v);
    for (const [k, v] of Object.entries(ch.add || {})) o[k] = fs.arrayUnion(v);
    return o;
  };
  const list = cb => s => cb(s.docs.map(d => d.data()));
  return {
    mode: 'firebase',
    put: (shop, t) => fs.setDoc(fs.doc(tickets(shop), t.id), t, { merge: true }),
    patch: (shop, id, ch) => fs.updateDoc(fs.doc(tickets(shop), id), conv(ch)),
    watchScreen: (shop, sid, cb) => fs.onSnapshot(fs.query(tickets(shop), fs.where('open', 'array-contains', sid)), list(cb), e => console.warn(e)),
    watchDay: (shop, day, cb) => fs.onSnapshot(fs.query(tickets(shop), fs.where('day', '==', day)), list(cb), e => console.warn(e)),
    putScreen: (shop, sc) => fs.setDoc(fs.doc(db, 'shops', shop, 'screens', sc.id), sc),
    delScreen: (shop, id) => fs.deleteDoc(fs.doc(db, 'shops', shop, 'screens', id)),
    listScreens: async shop => (await fs.getDocs(fs.collection(db, 'shops', shop, 'screens'))).docs.map(d => d.data()),
    watchScreenInfo: (shop, sid, cb) => fs.onSnapshot(fs.doc(db, 'shops', shop, 'screens', sid), d => cb(d.exists() ? d.data() : null), e => console.warn(e)),
  };
}

window.KSync = FIREBASE_CONFIG ? firebaseApi() : Promise.resolve(localApi());
window.KSync.catch(e => console.warn('Synchro cuisine indisponible', e));
dispatchEvent(new Event('ksync'));
