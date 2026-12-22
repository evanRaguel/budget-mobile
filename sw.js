/* Ouverture instantanée : la page part toujours de la copie gardée sur l'appareil, donc aussi sans réseau.
   Une nouvelle version s'installe en entier derrière (tous les fichiers ou aucun), puis remplace l'ancienne d'un coup : jamais deux versions mélangées.
   Tes chiffres ne passent pas par ici : la page les lit elle-même dans ton dépôt privé. */
const V = 31,
  C = 'budget-v' + V;
const BASE = [
  'index.html',
  'classique.html',
  'classique.css',
  'qr.js',
  'app.js',
  'plus.js',
  'plus4.js',
  'plus5.js',
  'plus6.js',
  'moteur/marchands.js',
  'moteur/trieur.js',
  'moteur/saisie.js',
  'moteur/avantapres.js',
  'moteur/prevoir.js',
  'moteur/pistes.js',
  'moteur/appels.js',
  'moteur/mesures.js',
  'moteur/fil.js',
  'neo/neo.css',
  'neo/recits.css',
  'neo/gestes.css',
  'neo/temps.js',
  'neo/astres.js',
  'neo/etoiles.js',
  'neo/mer.js',
  'neo/coeur.js',
  'neo/base.js',
  'neo/horizon.js',
  'neo/plongee.js',
  'neo/cerveau.js',
  'neo/graphes.js',
  'neo/demander.js',
  'neo/vigie.js',
  'neo/phrase.js',
  'neo/tri.js',
  'neo/papier.js',
  'neo/palette.js',
  'neo/epingles.js',
  'neo/jalons.js',
  'neo/preuve.js',
  'neo/visite.js',
  'neo/filtre.js',
  'neo/constellation.js',
  'neo/croise.js',
  'neo/calendrier.js',
  'neo/livre.js',
  'neo/fleuve.js',
  'neo/marchand.js',
  'neo/terre.js',
  'neo/carte.js',
  'neo/orbite.js',
  'neo/duel.js',
  'neo/paye.js',
  'neo/inflation.js',
  'neo/meteo.js',
  'neo/achat.js',
  'neo/futurs.js',
  'neo/creux.js',
  'neo/etsi.js',
  'neo/note.js',
  'neo/relief.js',
  'neo/scene.js',
  'neo/ile.js',
  'neo/table.js',
  'neo/tresor.js',
  'neo/fichepiste.js',
  'neo/attaque.js',
  'neo/appel.js',
  'neo/telegraphe.js',
  'neo/levier.js',
  'neo/heures.js',
  'neo/gains.js',
  'neo/sommaire.js',
  'neo/tiroirs.js',
  'neo/outils.js',
  'neo/dossiers.js',
  'neo/depart.js',
  'neo/globe.js',
  'neo/monde.js',
  'neo/chiffres.js',
  'neo/fil.js',
  'neo/dehors.js',
  'neo/contrats.js',
  'neo/epoques.js',
  'neo/cite.js',
  'neo/film.js',
  'neo/chapitres.js',
  'neo/recit.js',
  'neo/point.js',
  'neo/conversation.js',
  'neo/monde/jour.webp',
  'neo/monde/jour2.webp',
  'neo/monde/nuit.webp',
  'neo/monde/nuit2.webp',
  'neo/monde/eau.webp',
  'neo/monde/relief.webp',
  'neo/polices/bricolage.woff2',
  'neo/polices/instrument.woff2',
  'neo/polices/cartes.woff2',
  'neo/polices/cartes-i.woff2',
  'icon.png',
  'icon-192.png',
  'icon-512.png',
  'manifest.webmanifest',
  'moteur/juge.js',
  'moteur/valise.js',
  'moteur/autrefois.js',
  'moteur/son.js',
  'neo/verdict.js',
  'neo/phare.css',
  'neo/valise.js',
  'neo/affiche.js',
  'neo/lampe.js',
  'neo/acces.js',
  'neo/autrefois.js',
  'neo/onde.js',
  'neo/son.js',
  'neo/rade.js',
  'neo/phare.js',
  'moteur/matin.js',
  'neo/matin.js'
];
const abs = (u) => new URL(u, self.registration.scope).href;
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(C)
      .then((c) =>
        Promise.all(
          BASE.map((u) =>
            fetch(abs(u) + '?v=' + V, {cache: 'reload'}).then((r) => {
              if (!r.ok) throw new Error(u + ' ' + r.status);
              return c.put(abs(u), r);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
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
