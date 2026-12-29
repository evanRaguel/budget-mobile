/* Ouverture instantanée : la page part toujours de la copie gardée sur l'appareil, donc aussi sans réseau.
   Une nouvelle version s'installe en entier derrière (tous les fichiers ou aucun), puis remplace l'ancienne d'un coup : jamais deux versions mélangées.
   Seuls les fichiers qui ont changé sont téléchargés, et chacun est vérifié par son empreinte avant d'être gardé.
   Tes chiffres ne passent pas par ici : la page les lit elle-même dans ton dépôt privé. */
const V = 43,
  C = 'budget-v' + V;
// chaque fichier et le début de son SHA-256, écrits par tools/empreintes.py avant chaque mise en ligne
const BASE = {
  'index.html': '216c73a53f4f',
  'classique.html': '7b2b9336a30f',
  'classique.css': '6e8e6bc47d06',
  'qr.js': 'b12c262c0a68',
  'app.js': '0d6183e4d772',
  'plus.js': 'ac5f10db5ba8',
  'plus4.js': 'aa8a420e2a12',
  'plus5.js': 'd9aefb7c3c4d',
  'plus6.js': '6f3b2c5e8b4b',
  'moteur/marchands.js': 'e8d76bc6cd36',
  'moteur/trieur.js': 'c0e17c494b7f',
  'moteur/courants.js': '325e656db05c',
  'moteur/saisie.js': '6883732bdf1b',
  'moteur/avantapres.js': '65d8211f9d02',
  'moteur/prevoir.js': '167951bb73e6',
  'moteur/pistes.js': 'fec36f662ad5',
  'moteur/appels.js': '7823069632f8',
  'moteur/mesures.js': '60eddbaab738',
  'moteur/fil.js': 'cd99bd9c813c',
  'neo/neo.css': 'c40c99832361',
  'neo/recits.css': 'b6e21062bc55',
  'neo/gestes.css': 'd3fc3fed4f90',
  'neo/eclair.js': 'abaf01d63571',
  'neo/porte.js': '96804f08b307',
  'neo/temps.js': '1059d609c6d9',
  'neo/astres.js': '25244b498f81',
  'neo/etoiles.js': '3becb368da50',
  'neo/coeur.js': '5b70daf8cd9c',
  'neo/base.js': 'dae2c06e8cf8',
  'neo/ville.js': '63c1fc267308',
  'neo/horizon.js': '42175aa9647b',
  'neo/plongee.js': '6a19549d2ac4',
  'neo/cerveau.js': '4f19518cef6a',
  'neo/graphes.js': '1012a1715a44',
  'neo/demander.js': '7e045eee1966',
  'neo/vigie.js': '0971d6969c00',
  'neo/phrase.js': '4d76e6b0a8e6',
  'neo/tri.js': '85b796f0da87',
  'neo/papier.js': '51760aeb2011',
  'neo/palette.js': 'ab0e63c8c272',
  'neo/epingles.js': 'cd0bee3dc273',
  'neo/jalons.js': '4ae0a074f471',
  'neo/preuve.js': 'eb02ccf344f9',
  'neo/visite.js': '33c8665439f6',
  'neo/mots.js': 'e39c9d990ea5',
  'neo/dernieres.js': '6efe14980dfd',
  'neo/filtre.js': 'b9ccedc9a9a7',
  'neo/constellation.js': 'f5d914766bc2',
  'neo/croise.js': '7f0d949b2c81',
  'neo/calendrier.js': '5713919bbc3e',
  'neo/livre.js': 'e5c8e8e36a53',
  'neo/fleuve.js': '3d1e45ce45e2',
  'neo/marchand.js': 'dd7b83db451c',
  'neo/terre.js': '39a373cfcaf9',
  'neo/carte.js': '4aad64221fe9',
  'neo/orbite.js': '18c7c25629ff',
  'neo/duel.js': '19f21b16d938',
  'neo/paye.js': '7ffaaf425783',
  'neo/inflation.js': 'bb359271f1f6',
  'neo/meteo.js': '7014cb81f760',
  'neo/achat.js': '0c633911d878',
  'neo/prix.js': '5fd80ba7dcdc',
  'neo/futurs.js': '45503b34c31d',
  'neo/port.js': '2f45f59a51c1',
  'neo/traversee.js': '57afbfd26073',
  'moteur/traversee.js': 'fce1eda2315e',
  'neo/creux.js': '8e3117b133be',
  'neo/etsi.js': 'ee036dc76f60',
  'neo/note.js': 'a3478a5b7957',
  'neo/matieres.js': '67ea320cdbd2',
  'neo/scene.js': '350e42feab16',
  'neo/maquette.js': 'aee5eae902af',
  'neo/quartier.js': '8d8591370861',
  'neo/tresor.js': '75f8e3630115',
  'neo/fichepiste.js': '720bbc0ef81c',
  'neo/attaque.js': '25388c9fe171',
  'neo/appel.js': 'a7cd02e7121b',
  'neo/manette.js': '5e04f36cf245',
  'neo/levier.js': 'fb63b849f150',
  'neo/heures.js': '55c11718853c',
  'neo/gains.js': '60f1d451292b',
  'neo/sommaire.js': '74e0b4eaa26b',
  'neo/tiroirs.js': '0365c3cab614',
  'neo/avance.js': '592fd945c909',
  'neo/outils.js': '83da9846dd7d',
  'neo/dossiers.js': 'f04be2c97dc1',
  'neo/fluide.js': '9d7ec8f1cf22',
  'neo/depart.js': 'ef7c60bb1c5a',
  'neo/globe.js': '2eeab8d373f7',
  'neo/monde.js': 'b13a73a3aebb',
  'neo/chiffres.js': 'aa59c79071f5',
  'neo/fil.js': '8c4cd8c8f6fe',
  'neo/dehors.js': '266630aab842',
  'neo/contrats.js': 'f9f2308f1374',
  'neo/fiche.js': '711794baa787',
  'neo/allure.js': '68df032fef5a',
  'neo/viser.js': 'a5e2c73ecc54',
  'neo/plustard.js': '758a9ed9a959',
  'neo/suppose.js': '908504a3ff73',
  'neo/etat.js': 'da0187299e26',
  'neo/autrement.js': 'e8e206a0717b',
  'neo/familier.js': 'afedfd0bf041',
  'neo/complements.js': 'dd6d0cb84c1c',
  'neo/chantier.js': '9ce353a38aed',
  'neo/parler.js': 'd89ebbd1f935',
  'neo/notes.js': 'b08ceb64b606',
  'neo/sens.js': 'acd74e846612',
  'moteur/sens.js': '82d01e7a91c9',
  'moteur/exemples.js': '595b86683cf8',
  'moteur/apprenti.js': '7374898c3725',
  'neo/epoques.js': 'a1e11921b6fc',
  'neo/cite.js': '44815f80dbef',
  'neo/film.js': '99312f435ad3',
  'neo/chapitres.js': '5e8c691d7833',
  'neo/recit.js': '512ec93fbc92',
  'neo/point.js': '62ffc4a043c1',
  'neo/conversation.js': 'ce4957f4e233',
  'neo/discussion.js': 'e083e6bec589',
  'neo/monde/jour.webp': '84e655ea18fd',
  'neo/monde/jour2.webp': 'eb60aa473324',
  'neo/monde/nuit.webp': 'ad4f5a502de1',
  'neo/monde/nuit2.webp': '35fc75b41d2d',
  'neo/monde/eau.webp': '431ad569affe',
  'neo/monde/relief.webp': '98cc93488f9a',
  'neo/polices/bricolage.woff2': '087076fc82d6',
  'neo/polices/instrument.woff2': '8e216ecc3c4d',
  'icon.png': 'a94cbbcdfbcf',
  'icon-192.png': '8b1b1f2262c7',
  'icon-512.png': '54fa9b011cb2',
  'manifest.webmanifest': '8b06ddb3d636',
  'moteur/juge.js': 'f6361adcae6b',
  'moteur/valise.js': '10713e1d932e',
  'moteur/autrefois.js': '386539fd6b43',
  'moteur/son.js': '70808c7ae0bc',
  'neo/verdict.js': '87763abe7607',
  'neo/phare.css': '505625ae365f',
  'neo/valise.js': '96204ef8ab0c',
  'neo/affiche.js': '112cdea2e20c',
  'neo/lampe.js': '78e4b1614663',
  'neo/acces.js': '0ddb2d0b58eb',
  'neo/autrefois.js': '65c300fa27d4',
  'neo/onde.js': '222ed47a56fb',
  'neo/son.js': 'bd39bfe7bf80',
  'neo/bureau.js': '29ac47fbc07b',
  'moteur/matin.js': '1ede5f61e720',
  'moteur/resume.js': 'f1295eb3d8be',
  'neo/matin.js': '5e476cf3d0c0'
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
