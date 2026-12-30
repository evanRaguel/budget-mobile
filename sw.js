/* Ouverture instantanée : la page part toujours de la copie gardée sur l'appareil, donc aussi sans réseau.
   Une nouvelle version s'installe en entier derrière (tous les fichiers ou aucun), puis remplace l'ancienne d'un coup : jamais deux versions mélangées.
   Seuls les fichiers qui ont changé sont téléchargés, et chacun est vérifié par son empreinte avant d'être gardé.
   Tes chiffres ne passent pas par ici : la page les lit elle-même dans ton dépôt privé. */
const V = 62,
  C = 'budget-v' + V,
  LOIN = 52; // avant celle-ci, la page n'avait ni ce dessin ni cette fluidité
// chaque fichier et le début de son SHA-256, écrits par tools/empreintes.py avant chaque mise en ligne
const BASE = {
  'index.html': '5b261a063ffa',
  'classique.html': '7b2b9336a30f',
  'classique.css': '41126dc7fe6a',
  'qr.js': 'b12c262c0a68',
  'app.js': 'e96cf886e7c3',
  'plus.js': '5647f565b759',
  'plus4.js': 'c5f85dd05564',
  'plus5.js': 'e737dc82a712',
  'plus6.js': '0e0a29952390',
  'moteur/marchands.js': '7981fd490594',
  'moteur/trieur.js': 'c0e17c494b7f',
  'moteur/courants.js': '325e656db05c',
  'moteur/saisie.js': '012cf12ea05c',
  'moteur/avantapres.js': '65d8211f9d02',
  'moteur/prevoir.js': '167951bb73e6',
  'moteur/pistes.js': '2887314fd9b7',
  'moteur/appels.js': '40a435eed353',
  'moteur/mesures.js': 'adf0999df6ce',
  'moteur/fil.js': '485b7eaa73d3',
  'neo/neo.css': 'af1695ceb3b8',
  'neo/recits.css': '35002bc2f07f',
  'neo/gestes.css': 'd3fc3fed4f90',
  'neo/eclair.js': '4be138752c01',
  'neo/porte.js': '328bd9aa8d24',
  'neo/temps.js': '1059d609c6d9',
  'neo/astres.js': '25244b498f81',
  'neo/etoiles.js': '3becb368da50',
  'neo/coeur.js': '9a723a214171',
  'neo/base.js': 'a2ecd269ff3c',
  'neo/ville.js': 'c5043d49692c',
  'neo/horizon.js': '56af4c4f352e',
  'neo/plongee.js': '7c2f69c8970e',
  'neo/cerveau.js': '4b3e0e55b45a',
  'neo/graphes.js': '1012a1715a44',
  'neo/demander.js': 'dcd27d4202d1',
  'neo/vigie.js': '80c953ee0f4f',
  'neo/phrase.js': '15d51584e025',
  'neo/tri.js': '85b796f0da87',
  'neo/papier.js': '51760aeb2011',
  'neo/palette.js': 'c82953bb1b26',
  'neo/epingles.js': 'e166450c3ec0',
  'neo/jalons.js': '1bde35633512',
  'neo/preuve.js': '1ff3acec4d59',
  'neo/visite.js': 'e7b43e6c752b',
  'neo/mots.js': 'e39c9d990ea5',
  'neo/dernieres.js': '31f081f6a297',
  'neo/filtre.js': 'b9ccedc9a9a7',
  'neo/constellation.js': '1561aeda38dd',
  'neo/croise.js': '5f02a343c218',
  'neo/calendrier.js': '7a00bfe6728e',
  'neo/livre.js': 'e5c8e8e36a53',
  'neo/fleuve.js': '3c28b6a6ee42',
  'neo/marchand.js': 'dd7b83db451c',
  'neo/terre.js': '39a373cfcaf9',
  'neo/carte.js': '7650aef9f058',
  'neo/orbite.js': '115e91318c01',
  'neo/duel.js': 'd6f1ca43184b',
  'neo/paye.js': '7ffaaf425783',
  'neo/inflation.js': '431f34306ea9',
  'neo/meteo.js': '7c49f8bf0df1',
  'neo/achat.js': '0c633911d878',
  'neo/prix.js': '068b2a34158b',
  'neo/futurs.js': '45503b34c31d',
  'neo/port.js': '80bd79be5efa',
  'neo/traversee.js': '57afbfd26073',
  'moteur/traversee.js': 'b893dcbc611d',
  'neo/creux.js': 'a1903be5122c',
  'neo/etsi.js': 'aefda149275e',
  'neo/note.js': 'a3478a5b7957',
  'neo/matieres.js': '67ea320cdbd2',
  'neo/scene.js': '350e42feab16',
  'neo/maquette.js': 'aee5eae902af',
  'neo/quartier.js': '607b2e7ea6d1',
  'neo/tresor.js': '32665b4de809',
  'neo/fichepiste.js': '5c3f9e0f1dc9',
  'neo/attaque.js': '2f853cc89331',
  'neo/appel.js': 'a7cd02e7121b',
  'neo/manette.js': '5e04f36cf245',
  'neo/levier.js': 'fb63b849f150',
  'neo/heures.js': '55c11718853c',
  'neo/gains.js': '7ce0723d4bb8',
  'neo/sommaire.js': '74e0b4eaa26b',
  'neo/tiroirs.js': 'a33b825ab9bc',
  'neo/avance.js': '5af64639e41e',
  'neo/outils.js': '83da9846dd7d',
  'neo/dossiers.js': 'fd995d0fb00d',
  'neo/fluide.js': '00fc39873d88',
  'neo/depart.js': '887da842c903',
  'neo/nouvelan.js': '0839f619ffce',
  'neo/reprise.js': '83994fdec36f',
  'neo/globe.js': '2eeab8d373f7',
  'neo/monde.js': 'b8a01d8ffa3a',
  'neo/chiffres.js': 'e7ceed46d480',
  'neo/fil.js': 'ad1d156dec4a',
  'neo/dehors.js': '438a2aa3d7e6',
  'neo/contrats.js': 'f9f2308f1374',
  'neo/fiche.js': '9e144f709aa0',
  'neo/allure.js': '68df032fef5a',
  'neo/viser.js': 'a5e2c73ecc54',
  'neo/plustard.js': '758a9ed9a959',
  'neo/suppose.js': '3f8c6fd920b7',
  'neo/etat.js': '058737ce8398',
  'neo/autrement.js': '8245ceca2393',
  'neo/familier.js': 'afedfd0bf041',
  'neo/complements.js': 'd34a8409cad0',
  'neo/chantier.js': '9ce353a38aed',
  'neo/parler.js': '1545c01a2e5e',
  'neo/notes.js': 'b08ceb64b606',
  'neo/sens.js': '3bec2baa0937',
  'moteur/sens.js': '82d01e7a91c9',
  'moteur/exemples.js': '595b86683cf8',
  'moteur/apprenti.js': '7374898c3725',
  'neo/epoques.js': 'a1e11921b6fc',
  'neo/cite.js': '44815f80dbef',
  'neo/film.js': 'cb5a1677b539',
  'neo/chapitres.js': '64a1645534cf',
  'neo/recit.js': 'f62421a29773',
  'neo/point.js': 'a82d159d7ee5',
  'neo/conversation.js': '16079b9c64e7',
  'neo/discussion.js': 'c14a07d044f0',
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
  'moteur/juge.js': 'c65f653e1ae8',
  'moteur/valise.js': 'dde90e2aba9f',
  'moteur/autrefois.js': '386539fd6b43',
  'moteur/son.js': '70808c7ae0bc',
  'neo/verdict.js': 'fc4f8dfce0e1',
  'neo/phare.css': '505625ae365f',
  'neo/valise.js': '96204ef8ab0c',
  'neo/affiche.js': '1ec26ad1b670',
  'neo/lampe.js': 'e53c4d16bc89',
  'neo/acces.js': '0ddb2d0b58eb',
  'neo/autrefois.js': '65c300fa27d4',
  'neo/onde.js': '222ed47a56fb',
  'neo/son.js': '2b890c8c8936',
  'neo/bureau.js': 'df873e449fe6',
  'moteur/matin.js': '1ede5f61e720',
  'moteur/resume.js': '3a1f01d17a21',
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
    (async () => {
      const vieux = (await caches.keys()).filter((k) => k !== C && /^budget-v/.test(k)),
        loin = vieux.some((k) => +k.slice(8) < LOIN);
      await Promise.all(vieux.map((k) => caches.delete(k)));
      await self.clients.claim();
      if (loin) rattraper(await self.clients.matchAll({type: 'window'}));
    })()
  );
});
// Une page restée loin en arrière n'attend pas que tu la quittes : elle se recharge une fois, dès que la nouvelle est entière.
// Celles qui viennent de se recharger seules ont changé de numéro : je n'y touche pas
async function rattraper(avant) {
  await new Promise((r) => setTimeout(r, 700));
  const ids = avant.map((c) => c.id);
  (await self.clients.matchAll({type: 'window'})).forEach((c) => {
    if (ids.includes(c.id) && c.navigate) c.navigate(c.url.split('#')[0]).catch(() => {});
  });
}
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
