/* Ouverture instantanée : la page part toujours de la copie gardée sur l'appareil, donc aussi sans réseau.
   Une nouvelle version s'installe en entier derrière (tous les fichiers ou aucun), puis remplace l'ancienne d'un coup : jamais deux versions mélangées.
   Seuls les fichiers qui ont changé sont téléchargés, et chacun est vérifié par son empreinte avant d'être gardé.
   Tes chiffres ne passent pas par ici : la page les lit elle-même dans ton dépôt privé. */
const V = 33,
  C = 'budget-v' + V;
// chaque fichier et le début de son SHA-256, écrits par tools/empreintes.py avant chaque mise en ligne
const BASE = {
  'index.html': 'b9afc78d557e',
  'classique.html': '4d489e0f4237',
  'classique.css': '0be783ffb397',
  'qr.js': 'b12c262c0a68',
  'app.js': '41c48b9e18aa',
  'plus.js': 'c2750f217f0e',
  'plus4.js': '98f0c65f75f1',
  'plus5.js': 'd9aefb7c3c4d',
  'plus6.js': '078c2baf1120',
  'moteur/marchands.js': '2d95d0681bf4',
  'moteur/trieur.js': 'c0e17c494b7f',
  'moteur/saisie.js': '0497f0859ea8',
  'moteur/avantapres.js': '65d8211f9d02',
  'moteur/prevoir.js': '167951bb73e6',
  'moteur/pistes.js': '2f89a91816f1',
  'moteur/appels.js': '8a9458637b8d',
  'moteur/mesures.js': 'cc18b75bb5f4',
  'moteur/fil.js': 'cd99bd9c813c',
  'neo/neo.css': '3a0684f2f9c0',
  'neo/recits.css': '9b75959abdf2',
  'neo/gestes.css': '81d4d88d503c',
  'neo/eclair.js': 'f4aa7f68c53a',
  'neo/porte.js': 'a1d97854e24e',
  'neo/temps.js': 'a7e685ad2b33',
  'neo/astres.js': '25244b498f81',
  'neo/etoiles.js': '3becb368da50',
  'neo/mer.js': 'eb9bc1c5efb7',
  'neo/coeur.js': '575d7b768537',
  'neo/base.js': 'e0b6f5cbef7c',
  'neo/horizon.js': 'd123aa682ca2',
  'neo/plongee.js': '4327d5ed5ef1',
  'neo/cerveau.js': 'e6792b526338',
  'neo/graphes.js': '211061fe487b',
  'neo/demander.js': 'e979a45f0f68',
  'neo/vigie.js': '28191ff7ebe9',
  'neo/phrase.js': 'deb5ea8ec1b9',
  'neo/tri.js': 'fb35c81474ab',
  'neo/papier.js': '51760aeb2011',
  'neo/palette.js': 'f978770ebd49',
  'neo/epingles.js': 'b5d34ed6b894',
  'neo/jalons.js': '0ef0da364fc0',
  'neo/preuve.js': 'eb0a4664b78a',
  'neo/visite.js': '33c8665439f6',
  'neo/mots.js': '54d61677cc15',
  'neo/dernieres.js': '11df9abbc9b1',
  'neo/filtre.js': 'a74a08d0cc85',
  'neo/constellation.js': '1f1ce106f4fe',
  'neo/croise.js': '7f0d949b2c81',
  'neo/calendrier.js': '71185d40f8e9',
  'neo/livre.js': '78c0e217636a',
  'neo/fleuve.js': 'f966f3209ffe',
  'neo/marchand.js': '8638e2a2a79d',
  'neo/terre.js': '39a373cfcaf9',
  'neo/carte.js': 'caf080cbbc05',
  'neo/orbite.js': '128e0840e862',
  'neo/duel.js': 'bb5f974117c4',
  'neo/paye.js': '73d78f0ce83d',
  'neo/inflation.js': '35e5e70d7bb3',
  'neo/meteo.js': 'a110c16ed842',
  'neo/achat.js': '27489c7d6a93',
  'neo/futurs.js': '47aafd7ca393',
  'neo/creux.js': 'c4b4c7d20686',
  'neo/etsi.js': 'ca793bc33bc5',
  'neo/note.js': '07a5efda4bcd',
  'neo/relief.js': '91434094d8b2',
  'neo/scene.js': '6e31ce28a056',
  'neo/ile.js': '5847f05b613b',
  'neo/table.js': 'cd541001ed00',
  'neo/tresor.js': '2a8b64318953',
  'neo/fichepiste.js': 'e22987559ee4',
  'neo/attaque.js': '31e33e50ef81',
  'neo/appel.js': 'a7cd02e7121b',
  'neo/telegraphe.js': '3cfbede3259d',
  'neo/levier.js': 'ea7eacc38b14',
  'neo/heures.js': 'a80b69bd436c',
  'neo/gains.js': 'fffd3d3440d8',
  'neo/sommaire.js': '74e0b4eaa26b',
  'neo/tiroirs.js': 'fc99be94ea1f',
  'neo/outils.js': 'b3450b26e489',
  'neo/dossiers.js': '4b9664e80943',
  'neo/depart.js': 'ef7c60bb1c5a',
  'neo/globe.js': '2eeab8d373f7',
  'neo/monde.js': '14c81b19fc1b',
  'neo/chiffres.js': 'e4f90ebe9101',
  'neo/fil.js': '23e6bf7907b5',
  'neo/dehors.js': 'ac1ffa5f0b3b',
  'neo/contrats.js': '82681ec0e274',
  'neo/epoques.js': 'd6fc2bdf9aa2',
  'neo/cite.js': '11fd18102d9a',
  'neo/film.js': 'f59b3b6f1651',
  'neo/chapitres.js': 'c23605e58485',
  'neo/recit.js': '00880b78bd49',
  'neo/point.js': '69e67592e5bb',
  'neo/conversation.js': '9ab055bbdae5',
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
  'moteur/juge.js': 'e1a08e3ca4e7',
  'moteur/valise.js': '10713e1d932e',
  'moteur/autrefois.js': '386539fd6b43',
  'moteur/son.js': '13736879c28a',
  'neo/verdict.js': 'e7613b586b88',
  'neo/phare.css': 'e8817ecec483',
  'neo/valise.js': '703054748ac7',
  'neo/affiche.js': '1ee9fb12e6a5',
  'neo/lampe.js': '78e4b1614663',
  'neo/acces.js': '7d4604c54128',
  'neo/autrefois.js': 'f6c60b2e6533',
  'neo/onde.js': '7f7d41e79af5',
  'neo/son.js': '663887d21e13',
  'neo/rade.js': '0bb3aa13bdf1',
  'neo/phare.js': 'e6136e426460',
  'moteur/matin.js': 'cf0c256054e9',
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
