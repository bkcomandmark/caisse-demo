/* Empêche l'appareil de se mettre en veille (écrans cuisine, téléphone de l'équipier, écran salle).
   1) Verrou d'écran du navigateur (Wake Lock) quand il est disponible ;
   2) en secours, une vidéo noire muette en boucle, invisible : comme une vidéo en lecture, l'appareil reste allumé.
   À appeler une fois après un toucher (bouton « Démarrer »). */
let lock = null, video = null, onState = () => {};
async function tryLock() {
  try { if (!('wakeLock' in navigator)) return false; lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; report(); }); return true; }
  catch (e) { lock = null; return false; }
}
function startVideo() {
  if (!video) {
    video = document.createElement('video');
    Object.assign(video, { muted: true, loop: true, playsInline: true, src: 'awake.mp4' });
    video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
    document.body.appendChild(video);
  }
  return video.play().then(() => true).catch(() => false);
}
const active = () => !!lock || !!(video && !video.paused);
function report() { onState(active()); }
export async function keepAwake(cb) {
  if (cb) onState = cb;
  const v = startVideo(); // lancée tout de suite, pendant le toucher (exigé par l'iPhone)
  await tryLock(); await v; // les deux ensemble : certains iPhone libèrent le verrou sans prévenir
  report();
}
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  if (!lock) await tryLock();
  if (video && video.paused) await startVideo();
  report();
});
setInterval(() => { if (video && video.paused && document.visibilityState === 'visible') startVideo().then(report); }, 15000);
