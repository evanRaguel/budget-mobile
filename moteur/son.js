(function () {
  'use strict';
  /* Le son de ton argent. Tout est fabriqué ici, note par note : aucun enregistrement, aucun téléchargement.
   Ce moteur ne connaît ni la page ni tes données. On lui donne des jours, des soldes et des opérations, il écrit
   une partition (des notes datées), puis il la joue dans n'importe quel contexte audio : en direct ou dans un fichier.

   La règle du jeu, la même partout :
   - un paiement est une goutte : plus il est gros, plus elle est grave ;
   - l'argent qui arrive est une harpe qui monte ;
   - un mois qui finit mieux qu'il n'a commencé est en majeur, les autres sont en mineur ;
   - sous zéro, tu as la tête sous l'eau : tout devient sourd ;
   - la mer derrière est calme ou grosse selon ce qu'il va te rester au plus bas. */

  const borne = (v, a, z) => Math.min(z, Math.max(a, v)),
    hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function hasard(g) {
    // le même tirage à chaque fois : un morceau rejoué est identique
    let s = (g | 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 48271) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  const arpege = (c) => [...new Set(c.notes.map((m) => m + 12).concat(c.notes.map((m) => m + 24)))].sort((a, b) => a - b); // l'accord du mois, étalé sur deux octaves, toujours en montant

  /* ---------- 1. la partition : des jours aux notes ---------- */
  const GAMME = [38, 40, 42, 45, 47, 50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88]; // ré majeur à cinq notes, du grave à l'aigu
  const MAJEUR = [
    // ré, sol, la : les mois qui finissent mieux qu'ils n'ont commencé
    {nom: 'ré majeur', basse: 38, notes: [50, 57, 62, 64, 66]},
    {nom: 'sol majeur', basse: 43, notes: [43, 50, 59, 62, 66]},
    {nom: 'la majeur', basse: 45, notes: [45, 52, 57, 59, 64]}
  ];
  const MINEUR = [
    {nom: 'si mineur', basse: 47, notes: [47, 54, 57, 62, 66]},
    {nom: 'mi mineur', basse: 40, notes: [40, 52, 55, 59, 66]}
  ];
  // 1 € tout en haut, 1 000 € tout en bas : la hauteur suit le nombre de chiffres du montant, comme l'oreille
  const degre = (v) => Math.round((1 - borne(Math.log10(Math.max(1, Math.abs(v))) / 3, 0, 1)) * (GAMME.length - 1));
  function note(v) {
    const x = borne(Math.log10(Math.max(1, Math.abs(v))) / 3, 0, 1),
      m = GAMME[degre(v)];
    return {midi: m, f: hz(m), force: 0.07 + 0.34 * Math.pow(x, 1.25), duree: 0.32 + 1.5 * x * x, gros: Math.abs(v) >= 150};
  }
  const PLACE = [0, 0.5, 0.25, 0.75, 0.125, 0.625, 0.375, 0.875]; // plusieurs achats le même jour se partagent le temps du jour

  // J : [{iso, wd (0 dimanche), mois, solde, ops: [{v, g, paye, id}]}], dans l'ordre. pas : secondes par jour.
  function partition(J, o) {
    const pas = o.pas,
      E = [],
      mois = [],
      graine = hasard(11);
    let sous = false,
      M = null,
      ma = 0,
      mi = 0,
      acc = null; // acc : l'accord du mois en cours
    const bilan = {};
    J.forEach((j) => {
      const b = bilan[j.mois] || (bilan[j.mois] = {a: j.avant == null ? j.solde : j.avant});
      b.z = j.solde;
    });
    J.forEach((j, k) => {
      const t = k * pas;
      if (j.mois !== M) {
        M = j.mois;
        const b = bilan[M],
          mieux = b.z >= b.a,
          c = mieux ? MAJEUR[ma++ % MAJEUR.length] : MINEUR[mi++ % MINEUR.length];
        if (acc) acc.fin = t;
        acc = {t, k, q: 'accord', c, mieux, fin: 0};
        E.push(acc);
        mois.push({t, k, mois: M, mieux, accord: c.nom});
      }
      if (j.solde < 0 !== sous) {
        sous = j.solde < 0;
        E.push({t, k, q: 'eau', sous});
      }
      if (j.wd === 1) E.push({t, k, q: 'basse', midi: acc.c.basse});
      const L = j.ops.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
      L.forEach((p, i) => {
        const u = t + pas * (PLACE[i % 8] + Math.floor(i / 8) / 16),
          pan = borne(((((j.wd + 6) % 7) - 3) / 3) * 0.8 + (graine() - 0.5) * 0.16, -1, 1);
        if (p.v > 0) E.push({t: u, k, q: 'harpe', v: p.v, paye: !!p.paye, pan: 0, op: p, c: acc.c});
        else {
          const n = note(p.v);
          n.duree *= borne(pas / 0.3, 0.6, 1);
          E.push({t: u, k, q: 'goutte', v: p.v, n, pan, op: p});
        } // un morceau rapide a des gouttes plus courtes
      });
    });
    const duree = J.length * pas;
    if (acc) acc.fin = duree + 1.2;
    E.sort((a, b) => a.t - b.t);
    return {E, mois, pas, duree, jours: J.length, silence: duree + 3.2};
  }

  /* ---------- 2. l'état de la mer ---------- */
  // marge : au plus bas des deux semaines à venir ; besoin : un mois ordinaire de dépenses ; solde : ce jour-là
  // chaque mot a un sens exact : gros temps, tu es sous zéro ; mer agitée, tu vas y passer ; houle, il restera moins d'un quart de
  // mois ordinaire ; petit clapot, moins de 60 % ; mer d'huile, davantage
  function tension(marge, besoin, solde) {
    const q = marge / Math.max(1, besoin);
    if (solde < 0) return 0.8 + 0.2 * Math.min(1, -solde / 200);
    if (marge < 0) return 0.58 + 0.18 * Math.min(1, -marge / 200);
    if (q < 0.25) return 0.36 + 0.18 * (1 - q / 0.25);
    if (q < 0.6) return 0.15 + 0.18 * (1 - (q - 0.25) / 0.35);
    return 0.02 + 0.11 * Math.exp(-(q - 0.6) * 2);
  }
  const MOTS = [
    [0.14, "mer d'huile"],
    [0.345, 'petit clapot'],
    [0.56, 'houle'],
    [0.78, 'mer agitée'],
    [9, 'gros temps']
  ];
  const mot = (x) => MOTS.find((m) => x < m[0])[1];
  const periode = (x) => 10.5 - 5.6 * x; // secondes entre deux vagues : lentes quand c'est calme

  /* ---------- 3. les matières premières ---------- */
  function bruit(ctx, s, genre, alea) {
    // blanc, rose ou brun, sans raccord audible
    const n = Math.floor(ctx.sampleRate * s),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      y = b.getChannelData(0);
    let a0 = 0,
      a1 = 0,
      a2 = 0,
      br = 0;
    for (let i = 0; i < n; i++) {
      const w = alea() * 2 - 1;
      if (genre === 'blanc') y[i] = w * 0.6;
      else if (genre === 'rose') {
        a0 = 0.99765 * a0 + w * 0.099;
        a1 = 0.963 * a1 + w * 0.2965;
        a2 = 0.57 * a2 + w * 1.0527;
        y[i] = (a0 + a1 + a2 + w * 0.1848) * 0.16;
      } else {
        br = (br + 0.02 * w) / 1.02;
        y[i] = br * 3.2;
      }
    }
    const f = Math.floor(ctx.sampleRate * 0.12); // la fin rejoint le début en fondu
    for (let i = 0; i < f; i++) {
      const p = i / f;
      y[n - f + i] = y[n - f + i] * (1 - p) + y[i] * p;
    }
    for (let i = 0; i < f; i++) y[i] = y[Math.min(n - 1, f + i)] * (i / f) + y[i] * (1 - i / f);
    return b;
  }
  function salle(ctx, s, alea) {
    // l'écho d'une grotte ouverte sur la mer : il s'assombrit en mourant
    const n = Math.floor(ctx.sampleRate * s),
      b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const y = b.getChannelData(c);
      let l = 0,
        e = 0;
      for (let i = 0; i < n; i++) {
        const p = i / n,
          k = 0.55 * Math.pow(1 - p, 1.6) + 0.04;
        l += (alea() * 2 - 1 - l) * k;
        y[i] = l * Math.exp(-6.9 * p) * Math.min(1, i / (ctx.sampleRate * 0.006));
        e += y[i] * y[i];
      }
      const g = 1 / Math.sqrt(e);
      for (let i = 0; i < n; i++) y[i] *= g;
    }
    return b;
  }
  // une corde pincée (Karplus et Strong) : un petit bruit qui tourne en rond et s'use, accordé au centième
  function corde(sr, f, brille, alea) {
    const T60 = borne(3.4 - Math.log2(f / 110) * 0.55, 0.7, 3.4),
      s = Math.min(2.6, T60),
      S = f < 420 ? 0.5 : 0.28,
      tour = sr / f,
      n = Math.max(2, Math.floor(tour - S)),
      fr = tour - S - n,
      c = (1 - fr) / (1 + fr);
    const N = Math.floor(sr * s),
      y = new Float32Array(N),
      L = new Float32Array(n),
      g = Math.pow(0.001, 1 / (f * T60));
    let m = 0,
      l = 0;
    for (let i = 0; i < n; i++) {
      l += (alea() * 2 - 1 - l) * brille;
      L[i] = l;
      m += l;
    }
    m /= n;
    for (let i = 0; i < n; i++) L[i] -= m;
    let p = 0,
      av = 0,
      ax = 0,
      ay = 0,
      pic = 1e-6;
    for (let i = 0; i < N; i++) {
      const x = L[p],
        q = ((1 - S) * x + S * av) * g;
      av = x;
      const a = c * q + ax - c * ay;
      ax = q;
      ay = a;
      L[p] = a;
      p = p + 1 === n ? 0 : p + 1;
      y[i] = x;
      const h = x < 0 ? -x : x;
      if (h > pic) pic = h;
    }
    const f0 = Math.floor(sr * 0.03),
      at = Math.floor(sr * 0.0015);
    for (let i = 0; i < N; i++) y[i] = (y[i] / pic) * (i < at ? i / at : 1) * (i > N - f0 ? (N - i) / f0 : 1);
    return y;
  }

  /* ---------- 4. l'atelier : les instruments, branchés une fois ---------- */
  function atelier(ctx, o) {
    o = o || {};
    const alea = hasard(o.graine || 7),
      A = {ctx, alea},
      gain = (v, vers) => {
        const g = ctx.createGain();
        g.gain.value = v;
        if (vers) g.connect(vers);
        return g;
      };
    const filtre = (type, f, q, vers) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      if (vers) b.connect(vers);
      return b;
    };
    const volume = gain(o.volume == null ? 1 : o.volume, ctx.destination),
      limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -12;
    limite.knee.value = 10;
    limite.ratio.value = 7;
    limite.attack.value = 0.004;
    limite.release.value = 0.22;
    limite.connect(volume);
    const HAUT = Math.min(19000, ctx.sampleRate * 0.49),
      eau = filtre('lowpass', HAUT, 0.5, limite),
      sec = gain(1, eau),
      echo = ctx.createConvolver(),
      envoi = gain(0.34, echo),
      retour = gain(0.9, eau),
      mer = gain(0, eau);
    echo.normalize = false;
    echo.buffer = salle(ctx, 2.1, alea);
    echo.connect(retour);
    const PAN = [-0.8, -0.53, -0.27, 0, 0.27, 0.53, 0.8].map((p) => {
      const g = gain(1);
      if (ctx.createStereoPanner) {
        const s = ctx.createStereoPanner();
        s.pan.value = p;
        g.connect(s);
        s.connect(sec);
        s.connect(envoi);
      } else {
        g.connect(sec);
        g.connect(envoi);
      }
      return g;
    });
    const place = (p) => PAN[Math.round(borne((p == null ? 0 : p) / 0.8, -1, 1) * 3 + 3)],
      cordes = {},
      libre = (s, L) => {
        s.onended = () => {
          try {
            s.disconnect();
            L.forEach((x) => x.disconnect());
          } catch (z) {}
        };
      };
    const son = (type, f, t, fin, vers) => {
      const s = ctx.createOscillator();
      s.type = type;
      s.frequency.setValueAtTime(f, t);
      s.connect(vers);
      s.start(t);
      s.stop(fin);
      return s;
    };
    const enveloppe = (t, monte, haut, tau, vers) => {
      const g = gain(0, vers);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(haut, t + monte);
      g.gain.setTargetAtTime(0, t + monte, tau);
      return g;
    };

    // une goutte : une note claire de bois mouillé, et le petit « plip » qui monte
    A.goutte = (t, n, pan, vol) => {
      const v = vol == null ? 1 : vol,
        d = place(pan),
        tau = n.duree / 3.2,
        fin = t + tau * 8 + 0.05,
        a = enveloppe(t, 0.004, n.force * v, tau, d),
        s = son('sine', n.f, t, fin, a);
      const b = enveloppe(t, 0.003, n.force * v * 0.22, Math.min(0.06, tau), d),
        s2 = son('sine', n.f * 4.01, t, t + 0.5, b);
      libre(s2, [b]);
      const p = enveloppe(t, 0.002, 0.05 * v + n.force * v * 0.1, 0.022, d),
        s3 = son('sine', Math.max(700, n.f * 2), t, t + 0.2, p);
      s3.frequency.exponentialRampToValueAtTime(Math.max(700, n.f * 2) * 1.9, t + 0.05);
      libre(s3, [p]);
      if (n.f < 240) {
        const h = enveloppe(t, 0.006, n.force * v * 0.45, tau * 0.7, d),
          s4 = son('sine', n.f * 2, t, fin, h),
          h2 = enveloppe(t, 0.006, n.force * v * 0.26, tau * 0.45, d),
          s5 = son('sine', n.f * 3, t, fin, h2);
        libre(s4, [h]);
        libre(s5, [h2]);
      } // un petit haut-parleur n'a pas de graves : l'oreille les devine à leurs harmoniques
      if (n.gros) A.plouf(t, n, pan, v);
      libre(s, [a]);
    };
    // une grosse somme tombe à l'eau : un choc sourd et une cloche
    A.plouf = (t, n, pan, v) => {
      const d = place(pan),
        e = enveloppe(t, 0.012, n.force * v * 0.9, 0.11, d),
        f = filtre('lowpass', 1500, 0.8, e),
        s = ctx.createBufferSource();
      f.frequency.setValueAtTime(1500, t);
      f.frequency.exponentialRampToValueAtTime(130, t + 0.4);
      s.buffer = A.rose;
      s.connect(f);
      s.start(t, alea() * 3, 0.9);
      libre(s, [f, e]);
      [1.51, 2.68, 3.93].forEach((r, i) => {
        const h = enveloppe(t, 0.008, (n.force * v * 0.12) / (i + 1), 0.8 - i * 0.2, d),
          q = son('sine', n.f * 2 * r, t, t + 3, h);
        libre(q, [h]);
      });
    };
    const tampon = (midi, brille) => {
      const k = midi + '/' + brille;
      if (!cordes[k]) {
        const y = corde(ctx.sampleRate, hz(midi), brille, alea),
          b = ctx.createBuffer(1, y.length, ctx.sampleRate);
        b.getChannelData(0).set(y);
        cordes[k] = b;
      }
      return cordes[k];
    };
    A.corde = (t, midi, force, pan, brille) => {
      const s = ctx.createBufferSource(),
        g = gain(force, place(pan));
      s.buffer = tampon(midi, brille || 0.5);
      s.connect(g);
      s.start(t);
      libre(s, [g]);
    };
    // l'argent qui arrive : une harpe monte dans l'accord du mois, plus haut quand la somme est grande
    A.harpe = (t, e, vol) => {
      const v = vol == null ? 1 : vol,
        x = borne(Math.log10(Math.max(1, e.v)) / 3, 0, 1),
        N = arpege(e.c).slice(0, Math.max(2, Math.round(2 + 7 * x))),
        nb = N.length;
      N.forEach((m, k) =>
        A.corde(t + k * 0.052, m, (0.12 + 0.2 * x) * v * (0.75 + (0.25 * k) / nb), (k / nb - 0.5) * 1.2, 0.42 + (0.3 * k) / nb)
      );
      if (e.paye) A.halo(t + nb * 0.03, e.c, v);
    };
    A.halo = (t, c, v) => {
      [2, 3, 4].forEach((k) => {
        const g = gain(0, envoi),
          f = hz(c.notes[k] + 12),
          s = son('triangle', f, t, t + 4.2, g);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.05 * v, t + 0.7);
        g.gain.setTargetAtTime(0, t + 0.9, 0.8);
        libre(s, [g]);
      });
    };
    // la nappe du mois, qui respire doucement
    A.accord = (t, e, vol) => {
      const v = vol == null ? 1 : vol,
        z = Math.max(t + 0.8, e.fin),
        f = filtre('lowpass', e.mieux ? 1250 : 720, 0.6, sec),
        n = filtre('lowpass', 2400, 0.4, envoi),
        L = [];
      e.c.notes.forEach((m, k) =>
        [-3, 4].forEach((dt, q) => {
          const g = gain(0),
            s = son('triangle', hz(m), t, z + 2.6, g);
          s.detune.value = dt + k;
          g.connect(f);
          if (!q) g.connect(n);
          const h = 0.016 * v * (k ? 1 : 1.3) * (q ? 0.55 : 1);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(h, t + Math.min(0.9, (z - t) * 0.5));
          g.gain.setTargetAtTime(0, z - 0.1, 0.55);
          L.push(s);
          libre(s, [g]);
        })
      );
      L[L.length - 1].addEventListener('ended', () => {
        try {
          f.disconnect();
          n.disconnect();
        } catch (y) {}
      });
    };
    A.basse = (t, midi, vol) => {
      const v = vol == null ? 1 : vol;
      [
        [1, 0.13],
        [2, 0.085],
        [3, 0.03]
      ].forEach(([r, h]) => {
        const g = enveloppe(t, 0.012, h * v, 0.2, sec),
          s = son('sine', hz(midi) * r, t, t + 1.5, g);
        libre(s, [g]);
      });
    };
    A.sous = (t, oui, vite) => {
      eau.frequency.setTargetAtTime(oui ? 430 : HAUT, t, vite || (oui ? 0.05 : 0.12));
      eau.Q.setTargetAtTime(oui ? 3.2 : 0.5, t, 0.1);
    };
    A.bulle = (t, vol) => {
      const f = 320 + alea() * 760,
        g = enveloppe(t, 0.012, 0.045 * (vol == null ? 1 : vol), 0.03, limite),
        s = son('sine', f, t, t + 0.24, g);
      s.frequency.exponentialRampToValueAtTime(f * (1.5 + alea() * 0.5), t + 0.13);
      libre(s, [g]);
    };

    /* la mer : deux vagues qui se relaient. Chacune gonfle, casse, puis se retire en frottant */
    A.rose = bruit(ctx, 5, 'rose', alea);
    const blanc = bruit(ctx, 4, 'blanc', alea);
    const boucle = (b, vers, r) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      if (r) s.playbackRate.value = r;
      s.connect(vers);
      s.start(0, alea() * 3);
      return s;
    };
    let VAGUES = null,
      vent = null,
      pluie = null;
    const tourne = [];
    function preparerMer() {
      if (VAGUES) return;
      VAGUES = [0, 1].map((k) => {
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1);
        if (p.pan) p.pan.value = k ? 0.35 : -0.35;
        p.connect(mer);
        const gc = gain(0, p),
          ge = gain(0, p),
          corps = filtre('lowpass', 260, 0.4, gc),
          ecume = filtre('bandpass', 2400, 0.55, ge);
        tourne.push(boucle(A.rose, corps, k ? 0.93 : 1), boucle(blanc, ecume, k ? 1.06 : 1));
        return {p, gc, ge, corps, ecume};
      });
      const gv = gain(0, mer),
        fv = filtre('bandpass', 620, 3.2, gv);
      tourne.push(boucle(blanc, fv, 0.7));
      vent = {g: gv, f: fv};
      const gp = gain(0, mer),
        fp = filtre('highpass', 4200, 0.3, gp);
      tourne.push(boucle(blanc, fp, 1.2));
      pluie = gp;
    }
    A.vague = (t, x, k) => {
      // x : la force de la mer, de 0 (mer d'huile) à 1 (gros temps)
      preparerMer();
      const V = VAGUES[k % 2],
        P = periode(x) * (0.9 + alea() * 0.2),
        c = t + P * 0.45,
        bas = 0.05 + 0.05 * x,
        pl = V.gc.gain,
        e = V.ge.gain;
      pl.setValueAtTime(bas, t);
      pl.linearRampToValueAtTime(0.2 + 0.62 * x, c);
      pl.setTargetAtTime(bas, c, P * 0.17);
      V.corps.frequency.setValueAtTime(240, t);
      V.corps.frequency.linearRampToValueAtTime(430 + 1500 * x, c);
      V.corps.frequency.setTargetAtTime(240, c, P * 0.2);
      e.setValueAtTime(0, t);
      e.setValueAtTime(0, c - P * 0.12);
      e.linearRampToValueAtTime(0.05 + 0.42 * Math.pow(x, 1.3), c + P * 0.03);
      e.setTargetAtTime(0, c + P * 0.03, P * 0.2);
      V.ecume.frequency.setValueAtTime(5400, c - P * 0.12);
      V.ecume.frequency.exponentialRampToValueAtTime(1700, c + P * 0.75);
      return P;
    };
    // ce qu'on entend tout de suite quand la mer change : le niveau, le vent, la pluie
    A.regler = (t, m, vite) => {
      preparerMer();
      const q = vite || 0.5;
      mer.gain.setTargetAtTime((0.42 + 0.58 * m.x) * (m.fond == null ? 1 : m.fond), t, q);
      vent.g.gain.setTargetAtTime(0.02 + 0.3 * Math.pow(m.vent || 0, 1.4), t, q);
      vent.f.frequency.setTargetAtTime(430 + 520 * (m.vent || 0) + 160 * (alea() - 0.5), t, 1.2);
      pluie.gain.setTargetAtTime(borne(m.pluie || 0, 0, 1) * 0.16, t, q);
    };
    // les hylodes, les petites grenouilles qui sifflent la nuit : durées et hauteurs relevées par le Parc national de la Guadeloupe
    A.hylode = (t, i, vol) => {
      const m = i % 3 === 0,
        f = m ? 2412 * (0.92 + 0.16 * alea()) : 3607 * (0.94 + 0.12 * alea()),
        d = m ? 0.311 : 0.361,
        a = d * (m ? 0.24 : 0.36),
        v = (vol == null ? 1 : vol) * (0.004 + 0.012 * (((i * 7) % 5) / 5)),
        p = PAN[(i * 3) % 7];
      [
        [0, a, 0.8],
        [a + 0.03, d - a - 0.03, 1]
      ].forEach(([u, l, r]) => {
        const g = gain(0, p),
          s = son('sine', f * r, t + u, t + u + l + 0.02, g);
        if (!m) s.frequency.linearRampToValueAtTime(f * r * 1.04, t + u + l);
        g.gain.setValueAtTime(0, t + u);
        g.gain.linearRampToValueAtTime(v, t + u + l * 0.25);
        g.gain.setValueAtTime(v, t + u + l * 0.7);
        g.gain.linearRampToValueAtTime(0, t + u + l);
        libre(s, [g]);
      });
      return d + (m ? 1.048 : 0.909) * (0.75 + 0.5 * alea());
    };
    A.tonnerre = (t, v) => {
      const g = gain(0, mer),
        f = filtre('lowpass', 210, 0.5, g),
        s = ctx.createBufferSource();
      s.buffer = A.rose;
      s.connect(f);
      s.start(t, alea() * 2, 3.8);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1.5 * v, t + 0.35);
      g.gain.setTargetAtTime(0, t + 0.5, 0.95);
      libre(s, [f, g]);
    };

    A.volume = (v, t, tau) => volume.gain.setTargetAtTime(v, t, tau || 0.12);
    A.taire = () => {
      tourne.forEach((s) => {
        try {
          s.stop();
        } catch (x) {}
      });
      tourne.length = 0;
      VAGUES = null;
      try {
        volume.disconnect();
      } catch (x) {}
    };
    A.evenement = (e, t, vol) => {
      if (e.q === 'goutte') A.goutte(t, e.n, e.pan, vol);
      else if (e.q === 'harpe') A.harpe(t, e, vol);
      else if (e.q === 'accord') A.accord(t, Object.assign({}, e, {fin: t + (e.fin - e.t)}), vol);
      else if (e.q === 'basse') A.basse(t, e.midi, vol);
      else if (e.q === 'eau') A.sous(t, e.sous);
    };
    return A;
  }

  /* ---------- 5. jouer, enregistrer ---------- */
  // programme les notes de la partition entre deux instants du morceau ; t0 : quand le morceau a commencé
  function programmer(A, P, a, z, t0, vol) {
    let n = 0;
    for (const e of P.E) {
      if (e.t < a) continue;
      if (e.t >= z) break;
      A.evenement(e, t0 + e.t, vol);
      n++;
    }
    return n;
  }
  // l'état dans lequel il faut entrer quand on commence au milieu : l'accord du mois, et l'eau si le compte est sous zéro
  function reprendre(A, P, a, t0, vol) {
    let acc = null,
      eau = null;
    for (const e of P.E) {
      if (e.t >= a) break;
      if (e.q === 'accord') acc = e;
      if (e.q === 'eau') eau = e;
    }
    if (acc && acc.fin > a + 0.3) A.accord(t0 + a, {c: acc.c, mieux: acc.mieux, fin: t0 + acc.fin}, vol);
    A.sous(t0 + a, !!(eau && eau.sous), 0.02);
  }
  function merDe(A, X, pas, duree, fond) {
    // la mer sous le morceau : X, la force de la mer jour par jour
    const lire = (t) => X[Math.round(borne(t / pas, 0, X.length - 1))];
    let k = 0;
    for (let t = 0; t < duree;) {
      t += A.vague(t, lire(t), k++) * 0.62;
    }
    for (let t = 0; t < duree; t += 0.5) A.regler(t, {x: lire(t), vent: Math.max(0, lire(t) - 0.35), fond}, 0.4);
  }
  // tout le morceau d'un coup, bien plus vite que le temps réel. Rend un AudioBuffer ; dire(part) suit l'avancement.
  function enregistrer(P, X, o) {
    o = o || {};
    const sr = o.sr || 32000,
      Off = window.OfflineAudioContext || window.webkitOfflineAudioContext,
      n = Math.ceil(P.silence * sr);
    const ctx = new Off(2, n, sr),
      A = atelier(ctx, {graine: 5, volume: 0.9}),
      g = hasard(3),
      B = [],
      BLOC = 1.5;
    let sous = null;
    P.E.forEach((e) => {
      if (e.q !== 'eau') return;
      if (e.sous) sous = e.t;
      else if (sous != null) {
        B.push([sous, e.t]);
        sous = null;
      }
    });
    if (sous != null) B.push([sous, P.duree]);
    if (X) merDe(A, X, P.pas, P.duree + 1, o.fond == null ? 0.55 : o.fond);
    A.volume(0, P.duree + 1.4, 0.45);
    // les notes sont posées au fur et à mesure : des milliers de notes en attente ralentiraient tout
    const poser = (a, z) => {
      programmer(A, P, a, z, 0);
      B.forEach(([u, v]) => {
        if (u < z && v > a) bulles(A, Math.max(u, a), Math.min(v, z), g);
      });
    };
    const suite = (a) => {
      const z = a + BLOC;
      poser(a, z);
      if (o.dire) o.dire(Math.min(1, a / P.duree));
      if (z < P.duree)
        ctx.suspend(z - 0.05).then(() => {
          suite(z);
          ctx.resume();
        });
    };
    if (ctx.suspend && window.OfflineAudioContext && 'suspend' in window.OfflineAudioContext.prototype) suite(0);
    else poser(0, P.duree + 1);
    return new Promise((bon, mal) => {
      ctx.oncomplete = (e) => bon(e.renderedBuffer);
      try {
        const r = ctx.startRendering();
        if (r && r.then) r.then(bon, mal);
      } catch (x) {
        mal(x);
      }
    });
  }
  function bulles(A, a, z, g) {
    for (let t = a + 0.05; t < z; t += 0.05 + g() * 0.22) A.bulle(t);
  }
  function wav(b) {
    // le son en 16 bits, lisible partout
    const c = b.numberOfChannels,
      n = b.length,
      u = new Uint8Array(44 + n * c * 2),
      d = new DataView(u.buffer),
      mot4 = (p, s) => {
        for (let i = 0; i < 4; i++) u[p + i] = s.charCodeAt(i);
      },
      Y = [];
    for (let k = 0; k < c; k++) Y.push(b.getChannelData(k));
    mot4(0, 'RIFF');
    d.setUint32(4, 36 + n * c * 2, true);
    mot4(8, 'WAVE');
    mot4(12, 'fmt ');
    d.setUint32(16, 16, true);
    d.setUint16(20, 1, true);
    d.setUint16(22, c, true);
    d.setUint32(24, b.sampleRate, true);
    d.setUint32(28, b.sampleRate * c * 2, true);
    d.setUint16(32, c * 2, true);
    d.setUint16(34, 16, true);
    mot4(36, 'data');
    d.setUint32(40, n * c * 2, true);
    let p = 44;
    for (let i = 0; i < n; i++)
      for (let k = 0; k < c; k++) {
        const v = Y[k][i];
        d.setInt16(p, Math.round(borne(v, -1, 1) * 32767), true);
        p += 2;
      }
    return u;
  }
  const possible = () => !!(window.AudioContext || window.webkitAudioContext);
  window.SON = {
    GAMME,
    MAJEUR,
    MINEUR,
    MOTS,
    note,
    degre,
    hz,
    arpege,
    partition,
    tension,
    mot,
    periode,
    atelier,
    programmer,
    reprendre,
    merDe,
    enregistrer,
    wav,
    corde,
    hasard,
    possible,
    bulles
  };
})();
