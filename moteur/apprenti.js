'use strict';
/* L'apprentissage des questions (moteur/sens.js), à l'écart de la page : il prend une à cinq secondes de calcul, et la page ne les sent pas.
   Il lit les exemples, apprend, rend le résultat et s'arrête. Rien ne sort de l'appareil. */
self.window = self;
importScripts('sens.js', 'exemples.js');
self.onmessage = (e) => {
  const m = self.SENS.apprendre(self.SENS.exemples(self.EXEMPLES), e.data),
    cles = Array.from(m.num.keys()).join('\n'),
    poids = Float64Array.from(m.poids);
  self.postMessage({cl: m.cl, cles, poids, nf: m.nf, e: m.e, n: m.n, M: m.M}, [m.M.buffer, poids.buffer]);
  self.close();
};
