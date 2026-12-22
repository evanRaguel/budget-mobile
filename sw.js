/* Ouverture instantanée : la page part toujours de la copie gardée sur l'appareil, donc aussi sans réseau.
   Une nouvelle version s'installe en entier derrière (tous les fichiers ou aucun), puis remplace l'ancienne d'un coup : jamais deux versions mélangées.
   Seuls les fichiers qui ont changé sont téléchargés, et chacun est vérifié par son empreinte avant d'être gardé.
   Tes chiffres ne passent pas par ici : la page les lit elle-même dans ton dépôt privé. */
const V = 32,
  C = 'budget-v' + V;
// chaque fichier et le début de son SHA-256, écrits par tools/empreintes.py avant chaque mise en ligne
const BASE = {
  'index.html': '721e7ca18730',
  'classique.html': 'a2da513a1ed7',
  'classique.css': '84657f9f7ee3',
  'qr.js': 'b12c262c0a68',
  'app.js': '76a8b71404e6',
  'plus.js': 'f52bf3a60607',
  'plus4.js': '7bf2fc1c5fa6',
  'plus5.js': '418ba0d43d15',
  'plus6.js': '1ecbaf9e5699',
  'moteur/marchands.js': '716b0ae2ed2d',
  'moteur/trieur.js': 'c0e17c494b7f',
  'moteur/saisie.js': '0497f0859ea8',
  'moteur/avantapres.js': '65d8211f9d02',
  'moteur/prevoir.js': '167951bb73e6',
  'moteur/pistes.js': '03e6db0c5525',
  'moteur/appels.js': '8a9458637b8d',
  'moteur/mesures.js': 'cc18b75bb5f4',
  'moteur/fil.js': 'cd99bd9c813c',
  'neo/neo.css': '5d7271c30a02',
  'neo/recits.css': '9b75959abdf2',
  'neo/gestes.css': '1f27415df8ea',
  'neo/eclair.js': '5e91391f48e3',
  'neo/temps.js': '4ca592ee1503',
  'neo/astres.js': '25244b498f81',
  'neo/etoiles.js': '3becb368da50',
  'neo/mer.js': '6c25366464aa',
  'neo/coeur.js': '0794a40bebb1',
  'neo/base.js': '0cae6298cb38',
  'neo/horizon.js': 'e7beba0f2f78',
  'neo/plongee.js': '82b51ec1c143',
  'neo/cerveau.js': '1742aafa883d',
  'neo/graphes.js': '211061fe487b',
  'neo/demander.js': 'a6c8c5646bc0',
  'neo/vigie.js': 'bdff5b2db067',
  'neo/phrase.js': '91bc46d6dc42',
  'neo/tri.js': 'df261ea0dc04',
  'neo/papier.js': '51760aeb2011',
  'neo/palette.js': '4b4f00360f96',
  'neo/epingles.js': 'd581a943c0bd',
  'neo/jalons.js': '54c2513fb683',
  'neo/preuve.js': '37e10f5d9404',
  'neo/visite.js': '09ffd11e68b4',
  'neo/mots.js': '09733b114fdd',
  'neo/dernieres.js': '11df9abbc9b1',
  'neo/filtre.js': 'a74a08d0cc85',
  'neo/constellation.js': '1f1ce106f4fe',
  'neo/croise.js': '7f0d949b2c81',
  'neo/calendrier.js': 'ee17b775136e',
  'neo/livre.js': '78c0e217636a',
  'neo/fleuve.js': 'f966f3209ffe',
  'neo/marchand.js': '8638e2a2a79d',
  'neo/terre.js': '39a373cfcaf9',
  'neo/carte.js': '61d095f7e97c',
  'neo/orbite.js': 'd8bed1a8fd68',
  'neo/duel.js': 'a79efd7be79a',
  'neo/paye.js': '40c112929675',
  'neo/inflation.js': '35e5e70d7bb3',
  'neo/meteo.js': '39e81e28e399',
  'neo/achat.js': 'b2a89c23c049',
  'neo/futurs.js': 'ee201f7d9391',
  'neo/creux.js': '1fc9a3d4d7ed',
  'neo/etsi.js': '4e9accee8e08',
  'neo/note.js': '5d5346ce4ace',
  'neo/relief.js': '91434094d8b2',
  'neo/scene.js': '6e31ce28a056',
  'neo/ile.js': '5fe81c672ab8',
  'neo/table.js': 'cd541001ed00',
  'neo/tresor.js': '2a8b64318953',
  'neo/fichepiste.js': 'd14c45ed1270',
  'neo/attaque.js': 'fb63fdbdd153',
  'neo/appel.js': 'a7cd02e7121b',
  'neo/telegraphe.js': '3cfbede3259d',
  'neo/levier.js': 'ea7eacc38b14',
  'neo/heures.js': 'a80b69bd436c',
  'neo/gains.js': 'a174320c51b3',
  'neo/sommaire.js': '74e0b4eaa26b',
  'neo/tiroirs.js': 'a25149dcd943',
  'neo/outils.js': 'b3450b26e489',
  'neo/dossiers.js': 'e22129ed3bbe',
  'neo/depart.js': 'ef7c60bb1c5a',
  'neo/globe.js': '2eeab8d373f7',
  'neo/monde.js': '14c81b19fc1b',
  'neo/chiffres.js': 'e4f90ebe9101',
  'neo/fil.js': '23e6bf7907b5',
  'neo/dehors.js': '1dd6ca3c1998',
  'neo/contrats.js': '82681ec0e274',
  'neo/epoques.js': '0fd395bf3b7c',
  'neo/cite.js': '11fd18102d9a',
  'neo/film.js': '887950003f35',
  'neo/chapitres.js': 'c23605e58485',
  'neo/recit.js': 'b85b4e9e3a62',
  'neo/point.js': 'f95758b557ae',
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
  'moteur/juge.js': '7b91691c803f',
  'moteur/valise.js': '10713e1d932e',
  'moteur/autrefois.js': '386539fd6b43',
  'moteur/son.js': '13736879c28a',
  'neo/verdict.js': '1f8b222db2fa',
  'neo/phare.css': 'e8817ecec483',
  'neo/valise.js': '703054748ac7',
  'neo/affiche.js': 'd7ea1c01ea7f',
  'neo/lampe.js': '78e4b1614663',
  'neo/acces.js': '7d4604c54128',
  'neo/autrefois.js': 'f6c60b2e6533',
  'neo/onde.js': '7f7d41e79af5',
  'neo/son.js': 'abd6fc06cb6e',
  'neo/rade.js': '0bb3aa13bdf1',
  'neo/phare.js': '24f42252cabe',
  'moteur/matin.js': 'a8ffc168a5aa',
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
