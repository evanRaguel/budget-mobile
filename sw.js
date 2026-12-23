/* Ouverture instantanée : la page part toujours de la copie gardée sur l'appareil, donc aussi sans réseau.
   Une nouvelle version s'installe en entier derrière (tous les fichiers ou aucun), puis remplace l'ancienne d'un coup : jamais deux versions mélangées.
   Seuls les fichiers qui ont changé sont téléchargés, et chacun est vérifié par son empreinte avant d'être gardé.
   Tes chiffres ne passent pas par ici : la page les lit elle-même dans ton dépôt privé. */
const V = 35,
  C = 'budget-v' + V;
// chaque fichier et le début de son SHA-256, écrits par tools/empreintes.py avant chaque mise en ligne
const BASE = {
  'index.html': '49fb4bc334ea',
  'classique.html': '4d489e0f4237',
  'classique.css': '0be783ffb397',
  'qr.js': 'b12c262c0a68',
  'app.js': '5aaf0a1d4604',
  'plus.js': 'd931de406efb',
  'plus4.js': '738c259d9fe0',
  'plus5.js': 'd9aefb7c3c4d',
  'plus6.js': '0b05bc89857f',
  'moteur/marchands.js': 'e8d76bc6cd36',
  'moteur/trieur.js': 'c0e17c494b7f',
  'moteur/courants.js': '325e656db05c',
  'moteur/saisie.js': 'b37b92fa0194',
  'moteur/avantapres.js': '65d8211f9d02',
  'moteur/prevoir.js': '167951bb73e6',
  'moteur/pistes.js': 'e44097845a94',
  'moteur/appels.js': '398c2e2bacff',
  'moteur/mesures.js': '39167925aac0',
  'moteur/fil.js': 'cd99bd9c813c',
  'neo/neo.css': '7b9415352d21',
  'neo/recits.css': '9b75959abdf2',
  'neo/gestes.css': '81d4d88d503c',
  'neo/eclair.js': 'f4aa7f68c53a',
  'neo/porte.js': 'a1d97854e24e',
  'neo/temps.js': 'a7e685ad2b33',
  'neo/astres.js': '25244b498f81',
  'neo/etoiles.js': '3becb368da50',
  'neo/mer.js': 'eb9bc1c5efb7',
  'neo/coeur.js': '5f896fed82b9',
  'neo/base.js': 'dae2c06e8cf8',
  'neo/horizon.js': '3cc6f61c437a',
  'neo/plongee.js': 'c9e97b666eda',
  'neo/cerveau.js': 'afe9c7cb9c6d',
  'neo/graphes.js': '211061fe487b',
  'neo/demander.js': 'c31958480830',
  'neo/vigie.js': 'f3b4ae6c5db4',
  'neo/phrase.js': '54ba462984a7',
  'neo/tri.js': 'fb35c81474ab',
  'neo/papier.js': '51760aeb2011',
  'neo/palette.js': 'e135a76bd9a2',
  'neo/epingles.js': 'cd0bee3dc273',
  'neo/jalons.js': '0ef0da364fc0',
  'neo/preuve.js': 'cf2e1bb9e58d',
  'neo/visite.js': '33c8665439f6',
  'neo/mots.js': '149fc9f79816',
  'neo/dernieres.js': '11df9abbc9b1',
  'neo/filtre.js': 'b9ccedc9a9a7',
  'neo/constellation.js': '1f1ce106f4fe',
  'neo/croise.js': '7f0d949b2c81',
  'neo/calendrier.js': '71185d40f8e9',
  'neo/livre.js': '78c0e217636a',
  'neo/fleuve.js': 'f966f3209ffe',
  'neo/marchand.js': '17fb775ac64f',
  'neo/terre.js': '39a373cfcaf9',
  'neo/carte.js': '16025959dbca',
  'neo/orbite.js': '8cd4d17a757e',
  'neo/duel.js': 'bb5f974117c4',
  'neo/paye.js': '73d78f0ce83d',
  'neo/inflation.js': '35e5e70d7bb3',
  'neo/meteo.js': 'c11b0b0b3acf',
  'neo/achat.js': 'b185b1f8a170',
  'neo/futurs.js': '47aafd7ca393',
  'neo/creux.js': 'c4b4c7d20686',
  'neo/etsi.js': 'b8289fb20b5e',
  'neo/note.js': '07a5efda4bcd',
  'neo/relief.js': '91434094d8b2',
  'neo/scene.js': '6e31ce28a056',
  'neo/ile.js': '24f257063814',
  'neo/table.js': 'cd541001ed00',
  'neo/tresor.js': '2a8b64318953',
  'neo/fichepiste.js': '8163c32f0890',
  'neo/attaque.js': '31e33e50ef81',
  'neo/appel.js': 'a7cd02e7121b',
  'neo/telegraphe.js': '3cfbede3259d',
  'neo/levier.js': 'ea7eacc38b14',
  'neo/heures.js': 'a80b69bd436c',
  'neo/gains.js': 'ad27dd27fae7',
  'neo/sommaire.js': '74e0b4eaa26b',
  'neo/tiroirs.js': 'fc99be94ea1f',
  'neo/outils.js': 'b3450b26e489',
  'neo/dossiers.js': '4b9664e80943',
  'neo/depart.js': 'ef7c60bb1c5a',
  'neo/globe.js': '2eeab8d373f7',
  'neo/monde.js': 'ea4d43283f47',
  'neo/chiffres.js': 'e4f90ebe9101',
  'neo/fil.js': '23e6bf7907b5',
  'neo/dehors.js': '2287bf990f3a',
  'neo/contrats.js': '1b9d4e646c63',
  'neo/plustard.js': 'd9503986e8b7',
  'neo/suppose.js': '2230bf735de7',
  'neo/etat.js': '112b85f4cb31',
  'neo/epoques.js': 'd6fc2bdf9aa2',
  'neo/cite.js': '11fd18102d9a',
  'neo/film.js': 'f59b3b6f1651',
  'neo/chapitres.js': 'c23605e58485',
  'neo/recit.js': '00880b78bd49',
  'neo/point.js': '69e67592e5bb',
  'neo/conversation.js': 'a157a34422b6',
  'neo/monde/jour.webp': '84e655ea18fd',
  'neo/monde/jour2.webp': 'eb60aa473324',
  'neo/monde/nuit.webp': 'ad4f5a502de1',
  'neo/monde/nuit2.webp': '35fc75b41d2d',
  'neo/monde/eau.webp': '431ad569affe',
  'neo/monde/relief.webp': '98cc93488f9a',
  'neo/polices/bricolage.woff2': '087076fc82d6',
  'neo/polices/instrument.woff2': '8e216ecc3c4d',
  'neo/polices/cartes.woff2': 'd6652e94383f',
  'neo/polices/cartes-i.woff2': '7808ed65fd04',
  'icon.png': '1fc05e411262',
  'icon-192.png': '64c2b9180f3f',
  'icon-512.png': '91f28a91e6b0',
  'manifest.webmanifest': 'cb2a35efcbff',
  'moteur/juge.js': 'e8bbf36eba5c',
  'moteur/valise.js': '10713e1d932e',
  'moteur/autrefois.js': '386539fd6b43',
  'moteur/son.js': '13736879c28a',
  'neo/verdict.js': '7b9180c9f2bd',
  'neo/phare.css': 'e8817ecec483',
  'neo/valise.js': 'a96d682a2c4d',
  'neo/affiche.js': '1ee9fb12e6a5',
  'neo/lampe.js': '78e4b1614663',
  'neo/acces.js': '7d4604c54128',
  'neo/autrefois.js': '59bb109bf7e7',
  'neo/onde.js': '7f7d41e79af5',
  'neo/son.js': '663887d21e13',
  'neo/rade.js': '0bb3aa13bdf1',
  'neo/phare.js': 'b16ff79d248f',
  'moteur/matin.js': '4c1043826af8',
  'moteur/resume.js': 'f1295eb3d8be',
  'neo/matin.js': 'fcc59da735f0'
};
const abs = (u) => new URL(u, self.registration.scope).href;
async function juste(r, e) {
  if (!r || !r.ok) return false;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()));
  return (
    Array.from(h.slice(0, 6))
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('') === e
  );
}
// le fichier déjà sur l'appareil s'il n'a pas changé, sinon la copie que le navigateur vient de charger, sinon le réseau
async function prendre(u, vieux) {
  const e = BASE[u];
  for (const c of vieux) {
    const r = await c.match(abs(u));
    if (await juste(r, e)) return r;
  }
  let r = await fetch(abs(u)).catch(() => null);
  if (await juste(r, e)) return r;
  r = await fetch(abs(u) + '?v=' + e, {cache: 'reload'});
  if (await juste(r, e)) return r;
  throw new Error(u + ' : ' + (r.ok ? "ce n'est pas le bon fichier" : r.status));
}
self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const noms = (await caches.keys()).filter((k) => k !== C && /^budget-v/.test(k)),
        vieux = await Promise.all(noms.map((k) => caches.open(k))),
        neuf = await caches.open(C);
      await Promise.all(Object.keys(BASE).map(async (u) => neuf.put(abs(u), await prendre(u, vieux))));
      await self.skipWaiting();
    })()
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== C && /^budget-v/.test(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const q = e.request,
    u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== self.location.origin) return;
  let cle = u.origin + u.pathname;
  if (cle.endsWith('/')) cle += 'index.html';
  // tout vient de l'appareil, et du réseau seulement s'il manque quelque chose
  e.respondWith(
    caches
      .open(C)
      .then((c) =>
        c.match(cle).then(
          (r) =>
            r ||
            fetch(q).then((n) => {
              if (n.ok) {
                const cp = n.clone();
                c.put(cle, cp).catch(() => {});
              }
              return n;
            })
        )
      )
      .catch(() => fetch(q))
  );
});
