'use strict';
/* Le simulateur d'appel : tu t'entraînes contre une voix qui résiste, avec tes vrais chiffres, avant le vrai coup de fil.
   Le moteur (moteur/appels.js) tient la conversation ; ici : la voix, le micro, la patience d'en face, le bilan en euros et l'antisèche du vrai appel. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    AP = () => window.APPELS,
    PT = () => window.PISTES,
    REG = () => window.BUDGET_PLUS_API.REG,
    $ = (id) => document.getElementById(id);
  if (!NEO || !NEO.piste || !window.APPELS) return;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    M = () => NEO.M,
    esc = (t) => B().esc(t),
    TR = NEO.tresor;
  const D = {
    tel: '<path d="M6.500 3.500l3 .8 1.200 4-2 1.700a12 12 0 005.300 5.300l1.700-2 4 1.200.8 3c0 1.700-1.400 3-3 3A14.500 14.500 0 013.500 6.500c0-1.600 1.300-3 3-3z"/>',
    face: '<circle cx="8" cy="8" r="3.200"/><path d="M2.500 19c.4-3.400 2.600-5.400 5.500-5.400s5.100 2 5.500 5.400M15 5.200a3 3 0 010 5.800M17 14c2.500.5 4.100 2.300 4.500 5"/>',
    son: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>',
    muet: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
    micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3"/>',
    non: '<path d="M6 6l12 12M18 6L6 18"/>',
    oui: '<path d="M5 12.500l4.500 4.500L19 7.500"/>'
  };
  const icone = (n, t) => NEO.svg(D[n], t || 22),
    eur = (v, sc) => (sc.salaire ? P0(v) + ' en 2034' : P0(v) + ' sur un an');
  let S = null,
    RAF = 0,
    TIC = 0,
    T0 = 0,
    parle = 0,
    force = 0,
    puls = 0,
    ouie = null,
    ctxSon = null,
    VX = null,
    ordre = [],
    suite = 0;
  const reglage = (k, d) => {
      const v = NEO.ls('appel-' + k);
      return v == null ? d : v;
    },
    aide = () => reglage('aide', 1) === 1,
    voix = () => reglage('voix', 1) === 1 && !!window.speechSynthesis;
  const notes = () => (REG() ? REG().get('appels', {}) : null) || {};

  /* ---------- ce qui se dit ---------- */
  // un montant [[imaginé]] reste reconnaissable à l'écran, et se dit normalement
  const ecrit = (t) =>
    String(t)
      .split(/(\[\[[^\]]+\]\])/)
      .map((x) => (x.slice(0, 2) === '[[' ? '<i class="ap-ima">' + NEO.texte(x.slice(2, -2)) + '</i>' : NEO.texte(x)))
      .join('');
  const oral = (t) =>
    String(t)
      .replace(/\[\[|\]\]/g, '')
      .replace(/[«»]/g, '')
      .replace(/(\d)[\s\u00a0\u202f](?=\d{3})/g, '$1')
      .replace(/(\d+),(\d\d)[\s\u00a0\u202f]?€/g, '$1 euros $2')
      .replace(/[\s\u00a0\u202f]?€/g, ' euros');
  function voixFr() {
    if (VX) return VX;
    const L = (window.speechSynthesis.getVoices() || []).filter((v) => /^fr/i.test(v.lang));
    if (!L.length) return null;
    const n = (v) =>
      (/premium|enhanced|amélior|siri/i.test(v.name) ? 4 : 0) +
      (/google|audrey|marie|thomas|denise|henri/i.test(v.name) ? 2 : 0) +
      (/fr[-_]FR/i.test(v.lang) ? 1 : 0);
    VX = L.sort((a, b) => n(b) - n(a))[0];
    return VX;
  }
  function taire() {
    parle = 0;
    if (window.speechSynthesis)
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    if (ouie)
      try {
        ouie.abort();
      } catch (e) {}
    ouie = null;
  }
  function dire(t) {
    // la voix d'en face ; sans voix, l'onde s'anime le temps de lire
    taire();
    const k = ++suite,
      d = Math.min(9000, 700 + t.length * 52),
      fin = () => {
        if (k === suite) parle = 0;
      };
    parle = 1;
    if (!voix()) {
      setTimeout(fin, d * 0.55);
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(oral(t)),
        v = voixFr();
      u.lang = 'fr-FR';
      if (v) u.voice = v;
      u.rate = 1.04;
      u.pitch = S && S.sc.face ? 0.92 : 1;
      u.onboundary = () => {
        puls = 1;
      };
      u.onend = fin;
      u.onerror = fin;
      window.speechSynthesis.speak(u);
      setTimeout(fin, d * 2.4);
    } catch (e) {
      fin();
    }
  }
  function sonner() {
    // une tonalité, comme un vrai appel ; coupée avec la voix
    if (!voix() || S.sc.face) return;
    try {
      const A = window.AudioContext || window.webkitAudioContext;
      ctxSon = ctxSon || new A();
      if (ctxSon.state === 'suspended') ctxSon.resume();
      const o = ctxSon.createOscillator(),
        g = ctxSon.createGain(),
        t = ctxSon.currentTime;
      o.frequency.value = 440;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.03);
      g.gain.setValueAtTime(0.05, t + 0.95);
      g.gain.linearRampToValueAtTime(0, t + 1);
      o.connect(g);
      g.connect(ctxSon.destination);
      o.start(t);
      o.stop(t + 1.05);
    } catch (e) {}
  }
  const REC = () => window.SpeechRecognition || window.webkitSpeechRecognition,
    micro = () => !!REC() && reglage('micro', 1) === 1;
  const mots = (t) =>
    String(t)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .split(' ')
      .filter((x) => x.length > 2 && !/^(les|des|une|que|qui|est|pas|pour|vous|avec|mon|mes|dans|sur|suis|cest|moi)$/.test(x));
  function proche(t, C) {
    // la réponse la plus proche de ce que tu as dit
    const A = mots(t);
    if (!A.length) return -1;
    const N = C.map((c) => {
        const Q = mots(c.t),
          k = A.filter((x) => Q.some((y) => y === x || (x.length > 4 && y.slice(0, 5) === x.slice(0, 5)))).length;
        return k / Math.sqrt(A.length * Q.length);
      }),
      I = N.map((_, i) => i).sort((a, b) => N[b] - N[a]);
    return N[I[0]] >= 0.24 && N[I[0]] - (N[I[1]] || 0) >= 0.05 ? I[0] : -1;
  }
  function ecouter() {
    const R = REC();
    if (!R || !S || S.fini) return;
    if (ouie) {
      try {
        ouie.stop();
      } catch (e) {}
      return;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    parle = 0;
    const b = $('ap-micro'),
      dit = $('ap-dit'),
      r = new R();
    ouie = r;
    r.lang = 'fr-FR';
    r.interimResults = true;
    r.maxAlternatives = 1;
    let T = '';
    b.classList.add('on');
    dit.textContent = "Je t'écoute, réponds avec tes mots…";
    r.onresult = (e) => {
      T = Array.from(e.results)
        .map((x) => x[0].transcript)
        .join(' ');
      dit.textContent = '« ' + T + ' »';
      force = 1;
    };
    r.onerror = (e) => {
      if (/not-allowed|service|audio-capture/.test(e.error)) {
        NEO.ls('appel-micro', 0);
        b.hidden = true;
        dit.textContent = "Le micro n'est pas disponible ici. Touche ta réponse.";
      }
    };
    r.onend = () => {
      if (ouie !== r) return;
      ouie = null;
      b.classList.remove('on');
      if (!T || !S || S.fini) {
        if (!T && !b.hidden) dit.textContent = '';
        return;
      }
      const i = proche(T, S.sc.noeuds[S.n].c);
      if (i < 0) {
        dit.textContent = "Je n'ai pas reconnu une des réponses. Touche la plus proche.";
        return;
      }
      dit.textContent = '';
      repondre(i);
    };
    try {
      r.start();
    } catch (e) {
      ouie = null;
      b.classList.remove('on');
    }
  }

  /* ---------- l'écran d'avant l'appel ---------- */
  function meta(sc) {
    const n = notes()[sc.id];
    return b0(sc) + (n ? ', meilleur essai ' + n.note + ' sur 100' : '');
  }
  const b0 = (sc) => sc.minutes + '\u00a0min ' + (sc.face ? 'en face à face' : 'au téléphone');
  function entete(sc) {
    return '<em>' + icone(sc.face ? 'face' : 'tel') + '</em><span>' + esc(sc.qui) + '<small>' + esc(sc.role) + '</small></span>';
  }
  function ouvrir(id) {
    const sc = AP().scenario(M(), id);
    if (!sc) return;
    raccrocher();
    const n = notes()[id];
    NEO.feuille({
      id: 'ap-appel',
      classe: 'fp-fiche ap-fiche',
      titre: entete(sc),
      html:
        '<h3 class="ap-titre">' +
        NEO.texte(sc.titre) +
        '</h3><p class="ap-enjeu">' +
        NEO.texte(sc.enjeuTxt) +
        '</p><p class="fp-calc">' +
        NEO.texte(sc.avant) +
        '</p><h3>Ce que tu dois obtenir</h3><ul class="ap-buts">' +
        sc.buts.map((x) => '<li>' + icone('oui', 18) + '<span>' + NEO.texte(x[1]) + '</span></li>').join('') +
        '</ul>' +
        '<div class="ap-modes"><button type="button" role="switch" data-act="ap-regl" data-k="aide" aria-checked="' +
        aide() +
        '"><span><b>Avec un conseil après chaque réponse</b><small>Coupé, c\'est comme en vrai : tout se voit à la fin</small></span><i></i></button>' +
        (window.speechSynthesis
          ? '<button type="button" role="switch" data-act="ap-regl" data-k="voix" aria-checked="' +
            voix() +
            '"><span><b>Une voix te répond</b><small>C\'est la voix de ton appareil</small></span><i></i></button>'
          : '') +
        '</div>' +
        '<p class="n-note">Les répliques d\'en face et les <i class="ap-ima">montants soulignés</i> sont imaginés pour l\'entraînement. Tes chiffres et les règles citées sont vrais.' +
        (micro() ? " Tu peux répondre à voix haute : c'est ton appareil (Apple ou Google) qui transcrit." : '') +
        '</p>' +
        (n
          ? '<p class="n-note">' +
            (n.n > 1 ? n.n + ' essais, le meilleur : ' : 'Un essai : ') +
            n.note +
            ' sur 100, le ' +
            B().fj(n.d) +
            '.</p>'
          : '') +
        '<div class="at-fin"><button type="button" class="d-bt fort" data-act="ap-go" data-sc="' +
        id +
        '">' +
        icone(sc.face ? 'face' : 'tel', 20) +
        '<span>' +
        (sc.face ? "Commencer l'entretien" : 'Appeler') +
        '</span></button><button type="button" class="d-bt" data-act="ap-vrai" data-sc="' +
        id +
        '">Antisèche</button></div>',
      fermee: raccrocher
    });
  }

  /* ---------- pendant l'appel ---------- */
  const patience = (h) => ['à bout', 'agacé', 'pressé', 'neutre', "à l'écoute", 'de ton côté'][Math.round(h)] || 'neutre',
    teinteH = (h) => (h < 1.6 ? [255, 141, 120] : h < 2.6 ? [255, 211, 106] : [70, 240, 210]);
  function composer(id, reprise) {
    const sc = AP().scenario(M(), id);
    if (!sc) return;
    taire();
    S = AP().debut(sc, {v: Math.floor(Math.random() * 2)});
    if (reprise) reprise.forEach((i) => AP().repondre(S, i));
    T0 = 0;
    clearInterval(TIC);
    NEO.feuille({
      id: 'ap-appel',
      classe: 'fp-fiche ap-fiche ap-ligne',
      titre: entete(sc),
      html:
        '<div class="ap-tete"><canvas id="ap-onde" width="320" height="320" aria-hidden="true"></canvas><div><p class="ap-etat" id="ap-etat">' +
        (sc.face ? "Il s'assoit en face de toi" : 'Ça sonne…') +
        '</p><p class="ap-gagne" id="ap-gagne"></p><p class="ap-pat" id="ap-pat"></p></div></div><div class="ap-fil" id="ap-fil" aria-live="polite"></div><div class="ap-rep" id="ap-rep"></div><p class="ap-dit" id="ap-dit" aria-live="polite"></p><div class="ap-bas">' +
        (window.speechSynthesis
          ? '<button type="button" id="ap-voix" data-act="ap-voix" aria-pressed="' +
            voix() +
            '" aria-label="La voix">' +
            icone(voix() ? 'son' : 'muet') +
            '</button>'
          : '') +
        (micro()
          ? '<button type="button" id="ap-micro" data-act="ap-micro" aria-label="Répondre à voix haute">' + icone('micro') + '</button>'
          : '') +
        '<button type="button" class="ap-stop" data-act="ap-stop">' +
        icone(sc.face ? 'non' : 'tel', 20) +
        (sc.face ? 'Arrêter' : 'Raccrocher') +
        '</button></div>',
      fermee: raccrocher
    });
    compteurs();
    onde();
    if (reprise) {
      S.L.forEach((x) => bulles(x, true));
      decroche();
    } else {
      sonner();
      setTimeout(
        () => {
          if (!S || S.sc.id !== id || T0) return;
          if ($('ap-etat')) decroche();
          else raccrocher();
        },
        NEO.reduit ? 200 : 1150
      );
    }
  }
  function decroche() {
    T0 = Date.now();
    battre();
    TIC = setInterval(battre, 1000);
    tour();
  }
  function battre() {
    const z = $('ap-etat');
    if (!z) {
      raccrocher();
      return;
    }
    if (!S || !T0) return; // tu es revenu en arrière : la ligne se coupe
    const s = Math.floor((Date.now() - T0) / 1000);
    z.textContent = (S.sc.face ? 'Entretien, ' : 'En ligne, ') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function compteurs(plus) {
    const g = AP().bilan(M(), S),
      z = $('ap-gagne'),
      h = S.humeur;
    z.innerHTML = '<b>' + P0(g.total) + '</b> obtenus sur ' + P0(S.sc.max) + (plus > 0 ? '<em>+' + P0(plus) + '</em>' : '');
    const n = Math.round(h);
    $('ap-pat').innerHTML =
      '<span role="img" aria-label="En face : ' +
      patience(h) +
      '">' +
      Array.from({length: 5}, (_, i) => '<i' + (i < n ? ' class="o"' : '') + '></i>').join('') +
      '</span>En face : ' +
      patience(h);
    $('ap-pat').style.setProperty('--h', 'rgb(' + teinteH(h).join() + ')');
  }
  function bulle(cl, h) {
    const d = document.createElement('div');
    d.className = 'ap-b ' + cl;
    d.innerHTML = h;
    $('ap-fil').appendChild(d);
    return d;
  }
  function bulles(x, court) {
    bulle('eux', '<p>' + ecrit(x.dit) + '</p>');
    bulle('moi', '<p>' + ecrit(x.c.t) + '</p>');
    if (!court && aide()) conseil(x);
  }
  function conseil(x) {
    const q = x.c.q;
    bulle(
      'avis q' + q,
      '<p><b>' +
        ['Raté', 'Moyen', 'Très bien'][q] +
        '</b>' +
        ecrit(x.c.p) +
        '</p>' +
        (q < 2 ? '<p class="ap-mieux"><b>Mieux</b>' + ecrit(x.meilleur.t) + '</p>' : '')
    );
  }
  const melanger = (n) => {
    const L = Array.from({length: n}, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)),
        t = L[i];
      L[i] = L[j];
      L[j] = t;
    }
    return L;
  };
  function tour() {
    // en face, on parle ; puis c'est à toi
    if (!S) return;
    const x = S.sc.noeuds[S.n],
      d = bulle('eux', '<p>' + ecrit(S.dit) + '</p>');
    dire(S.dit);
    const z = $('ap-rep');
    if (S.fini) {
      z.innerHTML = '<button type="button" class="d-bt fort ap-voir" data-act="ap-bilan">Voir ton bilan</button>';
      noter();
    } else {
      ordre = melanger(x.c.length);
      z.innerHTML =
        '<p class="ap-toi">À toi. Qu\'est-ce que tu réponds ?</p>' +
        ordre
          .map(
            (i, k) =>
              '<button type="button" data-act="ap-rep" data-i="' +
              i +
              '"><kbd>' +
              (k + 1) +
              '</kbd><span>' +
              ecrit(x.c[i].t) +
              '</span></button>'
          )
          .join('');
    }
    montrer(d);
  }
  function montrer(d) {
    const c = $('ap-fil').closest('.n-corps'),
      av = d.previousElementSibling,
      a = av && av.classList.contains('avis') ? av : d;
    if (!c) return;
    const T = c.querySelector('.ap-tete').offsetHeight,
      y = a.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - T - 12;
    if (NEO.reduit) c.scrollTop = y;
    else c.scrollTo({top: y, behavior: 'smooth'});
  }
  function repondre(i) {
    if (!S || S.fini || !T0) return;
    const av = AP().bilan(M(), S).total,
      hu = S.humeur,
      c = AP().repondre(S, i);
    if (!c) return;
    taire();
    const x = S.L[S.L.length - 1];
    bulle('moi', '<p>' + ecrit(c.t) + '</p>');
    if (aide()) conseil(x);
    $('ap-rep').innerHTML = '';
    $('ap-dit').textContent = '';
    compteurs(AP().bilan(M(), S).total - av);
    if (S.humeur < hu) secouer();
    const k = S.n,
      moi = S;
    setTimeout(
      () => {
        if (S === moi && S.n === k) tour();
      },
      NEO.reduit ? 60 : aide() ? 650 : 420
    );
  }
  function secouer() {
    const t = $('ap-onde');
    if (NEO.reduit || !t || !t.animate) return;
    t.animate([{transform: 'none'}, {transform: 'translateX(-5px)'}, {transform: 'translateX(4px)'}, {transform: 'none'}], {duration: 260});
  }
  function noter() {
    const g = AP().bilan(M(), S),
      N = JSON.parse(JSON.stringify(notes())),
      a = N[S.sc.id];
    N[S.sc.id] = {n: (a ? a.n : 0) + 1, note: Math.max(a ? a.note : 0, g.note), v: Math.max(a ? a.v || 0 : 0, g.total), d: M().today};
    REG().set('appels', N);
    NEO.salir('gagner', 'appel');
  }
  function raccrocher() {
    taire();
    suite++;
    clearInterval(TIC);
    cancelAnimationFrame(RAF);
    RAF = 0;
    TIC = 0;
    S = null;
  }

  /* ---------- l'onde : la voix d'en face, sa patience en couleur ---------- */
  function onde() {
    const cv = $('ap-onde');
    if (!cv) return;
    const c = cv.getContext('2d'),
      W = 320;
    let e = 0,
      K = teinteH(S.humeur).slice(),
      av = performance.now();
    const image = (t) => {
      // trois anneaux qui respirent ; l'amplitude suit la parole
      if (!S || !cv.isConnected) {
        RAF = 0;
        return;
      }
      const dt = Math.min(0.05, (t - av) / 1000);
      av = t;
      const V = parle ? 0.42 + 0.34 * Math.abs(Math.sin(t / 91) * Math.sin(t / 213 + 1)) + 0.35 * puls : force ? 0.7 : 0.07;
      puls *= 0.86;
      force *= 0.93;
      if (force < 0.02) force = 0;
      e += (V - e) * Math.min(1, dt * 12);
      const H = teinteH(S.humeur);
      for (let i = 0; i < 3; i++) K[i] += (H[i] - K[i]) * Math.min(1, dt * 3);
      c.clearRect(0, 0, W, W);
      const rgb = K.map(Math.round).join(),
        g = c.createRadialGradient(160, 160, 10, 160, 160, 128);
      g.addColorStop(0, 'rgba(' + rgb + ',' + (0.5 + 0.3 * e).toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(' + rgb + ',.16)');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, W);
      for (let a = 0; a < 3; a++) {
        c.beginPath();
        for (let i = 0; i <= 96; i++) {
          const o = (i / 96) * Math.PI * 2,
            r =
              74 +
              a * 15 +
              e * (13 + a * 6) * (Math.sin(o * 3 + t / 460 + a * 1.7) * 0.6 + Math.sin(o * 5 - t / 330 + a) * 0.4) +
              2.5 * Math.sin(t / 900 + a);
          const x = 160 + Math.cos(o) * r,
            y = 160 + Math.sin(o) * r;
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.closePath();
        c.strokeStyle = 'rgba(' + rgb + ',' + (0.95 - a * 0.3) + ')';
        c.lineWidth = 5 - a * 1.2;
        c.stroke();
        if (!a) {
          c.fillStyle = 'rgba(' + rgb + ',.13)';
          c.fill();
        }
      }
      if (NEO.reduit) return;
      RAF = requestAnimationFrame(image);
    };
    cancelAnimationFrame(RAF);
    if (NEO.reduit) image(performance.now());
    else RAF = requestAnimationFrame(image);
  }

  /* ---------- le bilan ---------- */
  function bilan() {
    if (!S) return;
    const g = AP().bilan(M(), S),
      sc = S.sc,
      L = S.L.slice(),
      N = sc.noeuds[S.n],
      k = S.max ? g.note : 0,
      meilleur = AP().parfait(M(), sc.id),
      V = {id: sc.id, L: L.map((x) => x.i)};
    taire();
    const r = 52,
      C = 2 * Math.PI * r,
      anneau =
        '<svg class="ap-note" viewBox="0 0 120 120" role="img" aria-label="' +
        k +
        ' sur 100"><circle cx="60" cy="60" r="' +
        r +
        '"/><circle cx="60" cy="60" r="' +
        r +
        '" class="v" stroke-dasharray="' +
        ((C * k) / 100).toFixed(1) +
        ' ' +
        C.toFixed(1) +
        '"/><text x="60" y="67" text-anchor="middle">' +
        k +
        '</text><text x="60" y="86" text-anchor="middle" class="s">sur 100</text></svg>';
    let cum = {},
      dernier = 0;
    const lignes = L.map((x, i) => {
      const s0 = AP().debut(sc);
      L.slice(0, i + 1).forEach((y) => AP().repondre(s0, y.i));
      const t = AP().bilan(M(), s0).total,
        d = t - dernier;
      dernier = t;
      cum = t;
      return (
        '<li class="q' +
        x.c.q +
        '"><i></i><div><p class="ap-e">' +
        ecrit(x.dit) +
        '</p><p class="ap-m">' +
        ecrit(x.c.t) +
        (d ? ' <strong>' + (d > 0 ? '+' : '') + P0(d) + '</strong>' : '') +
        '</p>' +
        (x.c.q < 2
          ? '<p class="ap-mx"><b>Mieux : </b>' +
            ecrit(x.meilleur.t) +
            '</p><button type="button" data-act="ap-reprendre" data-sc="' +
            sc.id +
            '" data-l="' +
            V.L.slice(0, i).join('.') +
            '">Reprendre ici</button>'
          : '') +
        '</div></li>'
      );
    }).join('');
    const manque = B().r2(g.max - g.total);
    cancelAnimationFrame(RAF);
    clearInterval(TIC);
    S = null;
    NEO.feuille({
      id: 'ap-appel',
      classe: 'fp-fiche ap-fiche',
      titre: entete(sc),
      html:
        '<div class="ap-bil">' +
        anneau +
        '<div><p class="fp-gain">' +
        P0(g.total) +
        '<small>' +
        (sc.salaire ? 'de plus en 2034 que la première offre' : "obtenus sur un an, dans l'entraînement") +
        '</small></p><p class="ap-reste">' +
        (manque > 0.5 ? P0(manque) + ' laissés sur la table' : 'Tu as tout pris. Rien à ajouter.') +
        '</p></div></div><p class="fp-info">' +
        ecrit(N.bilan || '') +
        '</p>' +
        (g.L.length
          ? '<h3>Ce que tu as obtenu</h3>' +
            g.L.map((x) => '<p class="ap-lg"><span>' + ecrit(x.g.t || 'Un gain') + '</span><b>+' + P0(x.v) + '</b></p>').join('')
          : '') +
        '<h3>' +
        (g.oublis.length ? 'Oublié en route' : 'Tout a été demandé') +
        '</h3><ul class="ap-buts">' +
        g.oublis.map((x) => '<li class="non">' + icone('non', 18) + '<span>' + NEO.texte(x[1]) + '</span></li>').join('') +
        g.faits.map((x) => '<li>' + icone('oui', 18) + '<span>' + NEO.texte(x[1]) + '</span></li>').join('') +
        '</ul><h3>Ta conversation, réplique par réplique</h3><ol class="ap-tl">' +
        lignes +
        '</ol>' +
        (manque > 0.5 && meilleur
          ? '<details class="fp-let"><summary>Voir l\'échange parfait</summary><ol class="ap-tl">' +
            meilleur.L.map(
              (x) =>
                '<li class="q2"><i></i><div><p class="ap-e">' + ecrit(x.dit) + '</p><p class="ap-m">' + ecrit(x.c.t) + '</p></div></li>'
            ).join('') +
            '</ol></details>'
          : '') +
        '<p class="n-note">Montants soulignés : imaginés pour l\'entraînement.</p><div class="at-fin"><button type="button" class="d-bt fort" data-act="ap-vrai" data-sc="' +
        sc.id +
        '">' +
        (sc.face ? 'Ton antisèche' : 'Le vrai appel') +
        '</button><button type="button" class="d-bt" data-act="ap-go" data-sc="' +
        sc.id +
        '">Recommencer</button></div>',
      fermee: raccrocher
    });
  }

  /* ---------- le vrai appel : l'antisèche, et ce qu'on te répond ---------- */
  function verdict(sc, v) {
    // partir tout de suite ou attendre la fin de l'engagement
    if (sc.id !== 'operateur' || !(v >= 0)) return '';
    const b = B(),
      R = AP().partirOuAttendre(M(), v);
    return (
      '<p class="ap-ver ' +
      (R.partir ? 'oui' : 'non') +
      '">' +
      (R.partir
        ? '<b>Pars tout de suite.</b> Même en payant ' +
          P(v) +
          ', tu gagnes ' +
          P(R.gain) +
          ' par rapport à attendre le ' +
          b.fj(R.fin) +
          '.'
        : '<b>Attends le ' + b.fj(R.fin) + '.</b> Partir maintenant te coûterait ' + P(-R.gain) + ' de plus.') +
      ' <small>Au-dessus de ' +
      P0(R.seuil) +
      ', attendre devient meilleur.</small></p>'
    );
  }
  const nombre = (t) => {
    const v = parseFloat(
      String(t)
        .replace(/[\s\u00a0\u202f€]/g, '')
        .replace(',', '.')
    );
    return isFinite(v) && v >= 0 ? v : null;
  };
  function vrai(id) {
    const sc = AP().scenario(M(), id);
    if (!sc) return;
    const n = sc.noter,
      p = n && PT().trouver(M(), n.piste),
      e = (p && p.etat) || {},
      nt = e.n || {},
      h = sc.horaires ? NEO.piste.ouvert(sc.horaires) : '',
      num = (t) =>
        esc(
          t
            .replace(/^0(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '0$1 $2 $3 $4 $5')
            .replace(/^\+33(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '+33 $1 $2 $3 $4 $5')
        );
    NEO.feuille({
      id: 'ap-vrai',
      classe: 'fp-fiche ap-fiche',
      titre: entete(sc),
      html:
        (sc.tel
          ? h +
            '<div class="fp-bts"><a class="d-bt fort ap-num" href="tel:' +
            esc(sc.tel) +
            '">' +
            icone('tel', 20) +
            '<span>Appeler le ' +
            num(sc.tel) +
            '</span></a></div>' +
            (sc.tel2
              ? '<p class="fp-pt">Depuis une ligne qui n\'accepte pas les numéros courts : <a href="tel:' +
                esc(sc.tel2) +
                '">' +
                num(sc.tel2) +
                '</a></p>'
              : '')
          : '') +
        '<h3>À dire, dans l\'ordre</h3><ol class="ap-phr">' +
        sc.phrases
          .map(
            (t, i) =>
              '<li><button type="button" data-act="ap-dite" aria-pressed="false"><i>' +
              icone('oui', 18) +
              '<em>' +
              (i + 1) +
              '</em></i><span>' +
              NEO.texte(t) +
              '</span></button></li>'
          )
          .join('') +
        '</ol>' +
        (n && p
          ? '<h3>Ce qu\'on t\'a répondu</h3><form class="ap-form" id="ap-form" data-sc="' +
            id +
            '">' +
            n.champs
              .map(
                (c) =>
                  '<label>' +
                  esc(c[1]) +
                  '<span><input name="' +
                  c[0] +
                  '" type="' +
                  (c[2] === 'mois' ? 'month' : 'text') +
                  '"' +
                  (c[2] === 'mois' ? '' : ' inputmode="decimal" placeholder="0"') +
                  ' autocomplete="off" value="' +
                  (nt[c[0]] != null ? esc(String(nt[c[0]]).replace('.', ',')) : '') +
                  '"><em>' +
                  (c[2] === 'mois' ? '' : c[2]) +
                  '</em></span></label>'
              )
              .join('') +
            '<div id="ap-ver" aria-live="polite">' +
            (nt.sortie != null ? verdict(sc, B().n(nt.sortie)) : '') +
            '</div><button type="submit" class="d-bt fort">Noter ces réponses</button></form>'
          : '') +
        '<h3>Après</h3><p class="fp-calc">' +
        NEO.texte(sc.apres) +
        '</p>' +
        (sc.src.length
          ? '<h3>Les sources des règles citées</h3><ul class="fp-src">' +
            sc.src
              .map((k) => (Array.isArray(k) ? k : AP().SOURCES[k]))
              .filter(Boolean)
              .map((s) => '<li><a href="' + esc(s[1]) + '" target="_blank" rel="noopener noreferrer">' + esc(s[0]) + '</a></li>')
              .join('') +
            '</ul>'
          : '') +
        '<div class="at-fin"><button type="button" class="d-bt" data-act="ap-ouvrir" data-sc="' +
        id +
        '">M\'entraîner</button></div>',
      apres: (c) => {
        const f = c.querySelector('#ap-form');
        if (!f) return;
        f.addEventListener('input', () => {
          const i = f.elements.sortie;
          if (i) {
            const v = nombre(i.value);
            $('ap-ver').innerHTML = v == null || !i.value.trim() ? '' : verdict(sc, v);
          }
        });
        f.addEventListener('submit', (ev) => {
          ev.preventDefault();
          garder(sc, f);
        });
      }
    });
  }
  function garder(sc, f) {
    // les réponses entrent dans le calcul de la piste, et l'étape « appeler » est faite
    const n = sc.noter,
      V = {};
    let faux = null;
    n.champs.forEach((c) => {
      const i = f.elements[c[0]],
        t = i.value.trim();
      i.removeAttribute('aria-invalid');
      if (!t) return;
      if (c[2] === 'mois') {
        V[c[0]] = t;
        return;
      }
      const v = nombre(t);
      if (v == null) {
        faux = i;
        i.setAttribute('aria-invalid', 'true');
      } else V[c[0]] = v;
    });
    if (faux) {
      B().toast('Écris un nombre, par exemple 45,50.');
      faux.focus();
      return;
    }
    if (!Object.keys(V).length) {
      B().toast('Écris au moins une réponse.');
      return;
    }
    PT().noter(n.piste, (e) => {
      e.n = Object.assign({}, V, {d: M().today});
    });
    const p = PT().trouver(M(), n.piste),
      s = p.E.L.find((x) => x.appel === sc.id);
    let R = [];
    if (s && !s.fait) R = PT().cocher(M(), p.id, s.id);
    if (V.v != null) R = R.concat(PT().chiffrer(M(), p.id, n.etape, V.v) || []);
    NEO.piste.suite(R, "C'est noté. Le gain de cette piste est recalculé.");
  }

  /* ---------- la carte du module ---------- */
  function rendre() {
    const L = AP().liste(M());
    if (!L.length) return '';
    const N = notes(),
      r = 17,
      C = 2 * Math.PI * r;
    return (
      '<div class="n-carte at-carte ap-carte"><header><h2>Le simulateur d\'appel</h2><p class="n-note">Négocie contre une voix qui résiste, avec tes vrais chiffres, avant le vrai coup de fil.</p></header><ul class="ap-l">' +
      L.map((sc) => {
        const n = N[sc.id],
          o = sc.horaires ? NEO.piste.etatCourt(sc.horaires) : '';
        return (
          '<li><button type="button" data-act="ap-ouvrir" data-sc="' +
          sc.id +
          '"><em class="at-i">' +
          icone(sc.face ? 'face' : 'tel') +
          '</em><span><b>' +
          NEO.texte(sc.titre) +
          '</b><small>' +
          NEO.texte(sc.enjeuTxt) +
          '</small><small>' +
          b0(sc) +
          (o ? ', ' + o : '') +
          '</small></span>' +
          (n
            ? '<svg class="ap-an" viewBox="0 0 44 44" role="img" aria-label="Meilleur essai : ' +
              n.note +
              ' sur 100"><circle cx="22" cy="22" r="' +
              r +
              '"/><circle cx="22" cy="22" r="' +
              r +
              '" class="v" stroke-dasharray="' +
              ((C * n.note) / 100).toFixed(1) +
              ' ' +
              C.toFixed(1) +
              '"/><text x="22" y="27" text-anchor="middle">' +
              n.note +
              '</text></svg>'
            : '<i class="ap-go">' + NEO.svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 18) + '</i>') +
          '</button></li>'
        );
      }).join('') +
      '</ul></div>'
    );
  }
  Object.assign(NEO.ACTES, {
    'ap-ouvrir': (b) => ouvrir(b.dataset.sc),
    'ap-go': (b) => composer(b.dataset.sc),
    'ap-rep': (b) => repondre(+b.dataset.i),
    'ap-bilan': bilan,
    'ap-vrai': (b) => {
      raccrocher();
      vrai(b.dataset.sc);
    },
    'ap-micro': ecouter,
    'ap-regl': (b) => {
      const k = b.dataset.k,
        v = b.getAttribute('aria-checked') !== 'true';
      NEO.ls('appel-' + k, v ? 1 : 0);
      b.setAttribute('aria-checked', v);
    },
    'ap-voix': (b) => {
      const v = !voix();
      NEO.ls('appel-voix', v ? 1 : 0);
      b.setAttribute('aria-pressed', v);
      b.innerHTML = icone(v ? 'son' : 'muet');
      if (v && S) dire(S.dit);
      else taire();
    },
    'ap-stop': () => {
      if (S && S.L.length) bilan();
      else {
        const id = S && S.sc.id;
        if (id) ouvrir(id);
        else NEO.fermer();
      }
    },
    'ap-reprendre': (b) => composer(b.dataset.sc, b.dataset.l ? b.dataset.l.split('.').map(Number) : []),
    'ap-dite': (b) => {
      const v = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', v);
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (!S || S.fini || ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test((ev.target || {}).tagName)) return;
    const k = +ev.key;
    if (k >= 1 && k <= ordre.length && $('ap-rep') && $('ap-rep').children.length) {
      ev.preventDefault();
      repondre(ordre[k - 1]);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) taire();
  });
  NEO.module('gagner', {id: 'appel', ordre: 10, large: false, haut: 520, rendre});
  NEO.appel = {ouvrir, composer, vrai, repondre, proche, oral, etat: () => S, bilan};
})();
