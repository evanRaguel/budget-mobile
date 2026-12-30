'use strict';
/* La valise : tes opérations dans de vrais fichiers, fabriqués ici, sur ton appareil.

   Un classeur Excel est un zip de pages XML. Je l'écris à la main, sans aucune bibliothèque : de vraies dates, de vrais
   nombres, de vraies formules (le résumé et le tableau par mois se recalculent si tu changes une ligne) et deux vrais
   graphiques. S'y ajoutent un CSV que tout tableur français ouvre du premier coup, les écritures en partie double, et
   le zip qui range le tout. Tout est compté en centimes entiers. Aucun réseau : le fichier va où toi tu l'envoies.
   window.VALISE = {choisir, pages, classeur, csv, journal, zip, crc32, colonne, serie} */
(function () {
  const deux = (n) => (n < 10 ? '0' : '') + n;
  const cts = (v) => Math.round((+v || 0) * 100);
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const nomMois = (m) => MOIS[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
  const suivant = (m) => (m.slice(5) === '12' ? +m.slice(0, 4) + 1 + '-01' : m.slice(0, 5) + deux(+m.slice(5) + 1));

  /* ---------- 1. choisir : quelles opérations partent, et le compte tombe-t-il juste ? ---------- */
  const NATURE = {
    depense: 'Dépense',
    rembachat: 'Achat remboursé',
    revenu: 'Revenu',
    projet: 'Projet',
    dette: 'Dette rendue',
    pret: 'Prêt reçu',
    epargne_in: 'Venu de tes autres comptes',
    epargne_out: 'Parti vers tes autres comptes',
    interne: 'Entre tes comptes'
  };
  const ENTRE = new Set(['revenu', 'pret', 'epargne_in']);
  const CIVIL = /^(dr|docteur|mr|mme|mlle|monsieur|madame|cabinet|consultation)\b/i;
  // sans les noms des gens : un virement devient « Virement reçu », un poste qui porte un prénom devient un poste sans prénom
  function anonyme(cat, enfant) {
    if (/^prêt de /i.test(cat)) return 'Prêt familial';
    if (/^aide de /i.test(cat)) return 'Aide familiale';
    if (/^virements? à /i.test(cat)) return 'Virements à des proches';
    return enfant && cat === enfant ? 'Enfant' : cat;
  }
  /* O : {M (le modèle), X (l'index des opérations), de, a (mois compris), cats (Set ou null), seuls (Set de numéros d'opérations, ou null), sansNoms, enfant}
   Les mois sont les mois comptés de la page : les totaux du fichier sont ceux que tu vois à l'écran. */
  function choisir(O) {
    const M = O.M,
      de = O.de < M.months[0] ? M.months[0] : O.de,
      a = O.a > M.cur ? M.cur : O.a;
    const mois = [];
    for (let m = de; m <= a; m = suivant(m)) mois.push(m);
    const poste = (c) => (O.sansNoms ? anonyme(c, O.enfant) : c);
    const L = O.X.L.filter((x) => x.mois >= de && x.mois <= a && (!O.cats || O.cats.has(x.cat)) && (!O.seuls || O.seuls.has(x.i)))
      .map((x, n) => {
        const paye = /^salaire/i.test(x.cat + ' ' + x.nom) || (x.k === 'revenu' && /salaire/i.test(x.nom)),
          soin = x.cat === 'Santé' || CIVIL.test(x.nom || '');
        const secret = O.sansNoms && (paye || soin || x.type === 'virement' || x.type === 'cheque' || x.k === 'pret' || x.k === 'dette');
        const muet = paye ? 'Salaire' : soin ? poste(x.cat) : x.v > 0 ? 'Virement reçu' : 'Virement envoyé';
        return {
          n,
          date: x.date,
          mois: x.mois,
          nom: secret ? muet : x.nom || x.o.libelle,
          cat: poste(x.cat),
          grp: x.grp,
          nat: NATURE[x.k] || 'Dépense',
          entre: ENTRE.has(x.k),
          c: cts(x.v),
          ville: x.ville || '',
          lib: secret ? '' : String(x.o.libelle || ''),
          attente: !!x.o.dictee,
          cle: secret ? '' : x.cle
        };
      })
      .sort((p, q) => (p.mois < q.mois ? -1 : p.mois > q.mois ? 1 : p.date < q.date ? -1 : p.date > q.date ? 1 : p.n - q.n));
    const S = {
      L,
      de,
      a,
      mois,
      cats: O.cats || null,
      partiel: !!(O.cats || O.seuls),
      sansNoms: !!O.sansNoms,
      bouge: L.reduce((s, x) => s + x.c, 0)
    };
    // le solde n'a de sens que si rien ne manque : tous les postes, et des mois entiers
    const finDe = (m) => (m === M.cur ? cts(M.solde) : M.finMois[m] == null ? null : cts(M.finMois[m]));
    if (!S.partiel) {
      S.fin = finDe(a);
      S.debut = S.fin == null ? null : S.fin - S.bouge;
      const avant = de > M.months[0] ? finDe(M.months[M.months.indexOf(de) - 1]) : null;
      S.juste = S.debut != null && (avant == null || avant === S.debut);
      S.verifie = avant != null;
      let c = S.debut;
      if (c != null)
        L.forEach((x) => {
          c += x.c;
          x.solde = c;
        });
    }
    const t = (f) => L.reduce((s, x) => s + (f(x) ? x.c : 0), 0),
      nat = (n) => t((x) => x.nat === n);
    S.tot = {
      entre: t((x) => x.c > 0),
      sort: -t((x) => x.c < 0),
      depense: -(nat('Dépense') + nat('Achat remboursé')),
      revenu: nat('Revenu'),
      projet: -nat('Projet'),
      dette: -nat('Dette rendue'),
      pret: nat('Prêt reçu'),
      pris: nat('Venu de tes autres comptes'),
      mis: -nat('Parti vers tes autres comptes')
    };
    // poste par poste, mois par mois ; un poste est « entré » si rien n'en sort jamais
    const P = new Map();
    L.forEach((x) => {
      let p = P.get(x.cat);
      if (!p) P.set(x.cat, (p = {cat: x.cat, grp: x.grp, entre: true, tot: 0, m: {}, nb: 0}));
      if (!x.entre) p.entre = false;
      p.tot += x.c;
      p.nb++;
      p.m[x.mois] = (p.m[x.mois] || 0) + x.c;
    });
    S.postes = Array.from(P.values()).sort((p, q) => q.entre - p.entre || Math.abs(q.tot) - Math.abs(p.tot) || (p.cat < q.cat ? -1 : 1));
    const E = new Map();
    L.forEach((x) => {
      const k = x.cle || x.nom;
      let e = E.get(k);
      if (!e) E.set(k, (e = {nom: x.nom, nb: 0, dep: 0, recu: 0, prem: x.date, der: x.date, cats: {}}));
      e.nb++;
      if (x.c < 0) e.dep -= x.c;
      else e.recu += x.c;
      if (x.date < e.prem) e.prem = x.date;
      if (x.date > e.der) e.der = x.date;
      e.cats[x.cat] = (e.cats[x.cat] || 0) + 1;
    });
    S.enseignes = Array.from(E.values())
      .map((e) => Object.assign(e, {cat: Object.keys(e.cats).sort((p, q) => e.cats[q] - e.cats[p])[0]}))
      .sort((p, q) => q.dep - p.dep || q.recu - p.recu || (p.nom < q.nom ? -1 : 1));
    S.titre = de === a ? nomMois(a) : 'de ' + nomMois(de) + ' à ' + nomMois(a);
    if (/^de (avril|août|octobre)/.test(S.titre)) S.titre = S.titre.replace('de ', "d'");
    return S;
  }

  /* ---------- 2. le zip, à la main ---------- */
  const TABLE = (() => {
    const T = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      T[n] = c >>> 0;
    }
    return T;
  })();
  function crc32(u) {
    let c = 0xffffffff;
    for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  const octets = (t) => (typeof t === 'string' ? new TextEncoder().encode(t) : t);
  // F : [[nom, texte ou octets]…] ; rien n'est compressé, c'est plus gros mais lisible partout
  function zip(F, quand) {
    const d = quand || new Date(),
      heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      jour = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [],
      index = [];
    let pos = 0;
    const n16 = (v) => [v & 255, (v >>> 8) & 255],
      n32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    F.forEach(([nom, contenu]) => {
      const u = octets(contenu),
        k = octets(nom),
        crc = crc32(u),
        tete = [].concat(
          n16(20),
          n16(0x0800),
          n16(0),
          n16(heure),
          n16(jour),
          n32(crc),
          n32(u.length),
          n32(u.length),
          n16(k.length),
          n16(0)
        );
      index.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], n16(20), tete, n16(0), n16(0), n16(0), n32(0), n32(pos))), k);
      const h = new Uint8Array([0x50, 0x4b, 3, 4].concat(tete));
      parts.push(h, k, u);
      pos += h.length + k.length + u.length;
    });
    const taille = index.reduce((s, u) => s + u.length, 0),
      fin = new Uint8Array([].concat([0x50, 0x4b, 5, 6], n16(0), n16(0), n16(F.length), n16(F.length), n32(taille), n32(pos), n16(0)));
    const tout = new Uint8Array(pos + taille + fin.length);
    let i = 0;
    parts.concat(index, [fin]).forEach((u) => {
      tout.set(u, i);
      i += u.length;
    });
    return tout;
  }

  /* ---------- 3. le classeur : une petite machine à écrire des tableaux ---------- */
  const TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
    NSS = 'http://schemas.openxmlformats.org/',
    FEUILLE = NSS + 'spreadsheetml/2006/main',
    LIENS = NSS + 'officeDocument/2006/relationships';
  const x = (t) =>
    String(t == null ? '' : t)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const colonne = (n) => {
    let s = '';
    for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s;
  };
  // une date de tableur : le nombre de jours depuis le 30 décembre 1899
  const serie = (iso) =>
    Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +(iso.slice(8, 10) || 1)) - Date.UTC(1899, 11, 30)) / 864e5);
  /* Les styles : [police, fond, format, alignement, trait]. Chaque nom devient un numéro dans styles.xml. */
  const EURO = '#,##0.00\\ "€";[Red]\\-#,##0.00\\ "€"',
    EURO_VIDE = EURO + ';"–"',
    STYLES = [
      ['', 0, 0, 0, '', 0],
      ['titre', 1, 0, 0, '', 0],
      ['tete', 2, 2, 0, 'c', 0],
      ['euro', 0, 0, 164, '', 0],
      ['jour', 0, 0, 165, 'g', 0],
      ['mois', 0, 0, 166, 'g', 0],
      ['tetemois', 2, 2, 166, 'c', 0],
      ['gras', 3, 0, 0, '', 1],
      ['eurogras', 3, 0, 164, '', 1],
      ['doux', 4, 0, 0, '', 0],
      ['section', 5, 0, 0, '', 0],
      ['bon', 3, 3, 164, '', 1],
      ['nombre', 0, 0, 3, '', 0],
      ['teted', 2, 2, 0, 'd', 0],
      ['retrait', 0, 0, 0, 'r', 0],
      ['eurovide', 0, 0, 167, '', 0]
    ];
  const N = {};
  STYLES.forEach((s, i) => {
    N[s[0]] = i;
  });
  function styles() {
    const police = (o) =>
      '<font>' +
      (o.b ? '<b/>' : '') +
      '<sz val="' +
      (o.t || 11) +
      '"/><color rgb="FF' +
      (o.c || '1B2B34') +
      '"/><name val="Calibri"/><family val="2"/></font>';
    const fond = (c) => '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/><bgColor indexed="64"/></patternFill></fill>',
      AL = {c: 'center', g: 'left', d: 'right', r: 'left'};
    return (
      TETE +
      '<styleSheet xmlns="' +
      FEUILLE +
      '"><numFmts count="4"><numFmt numFmtId="164" formatCode="' +
      x(EURO) +
      '"/><numFmt numFmtId="167" formatCode="' +
      x(EURO_VIDE) +
      '"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="[$-40C]mmm\\ yyyy"/></numFmts>' +
      '<fonts count="6">' +
      [{}, {b: 1, t: 20, c: '0B3A53'}, {b: 1, c: 'FFFFFF'}, {b: 1}, {c: '5B7280', t: 10}, {b: 1, t: 13, c: '0B7A66'}].map(police).join('') +
      '</fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      fond('0B3A53') +
      fond('DDF7EF') +
      '</fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FF9FB6C2"/></top><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' +
      STYLES.length +
      '">' +
      STYLES.map(
        (s) =>
          '<xf numFmtId="' +
          s[3] +
          '" fontId="' +
          s[1] +
          '" fillId="' +
          s[2] +
          '" borderId="' +
          s[5] +
          '" xfId="0"' +
          (s[3] ? ' applyNumberFormat="1"' : '') +
          (s[1] ? ' applyFont="1"' : '') +
          (s[2] ? ' applyFill="1"' : '') +
          (s[5] ? ' applyBorder="1"' : '') +
          (s[4]
            ? ' applyAlignment="1"><alignment horizontal="' +
              AL[s[4]] +
              '" vertical="center"' +
              (s[4] === 'r' ? ' indent="1"' : '') +
              '/></xf>'
            : '/>')
      ).join('') +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium9" defaultPivotStyle="PivotStyleLight16"/></styleSheet>'
    );
  }
  /* Une page : des lignes de cases. Case = null | {t: texte} | {v: nombre} | {f: formule, v: valeur déjà calculée}, avec s : style.
   La valeur calculée est écrite à côté de la formule : l'aperçu du téléphone, qui ne sait pas calculer, montre le bon chiffre. */
  function page(P, mots) {
    let L = 0,
      H = 0;
    const R = [];
    P.lignes.forEach((l, r) => {
      if (!l) return;
      const n = r + 1;
      let t = '';
      l.forEach((c, k) => {
        if (!c) return;
        const ref = colonne(k) + n,
          s = c.s ? ' s="' + N[c.s] + '"' : '';
        L = Math.max(L, k);
        H = n;
        if (c.f != null) t += '<c r="' + ref + '"' + s + '><f>' + x(c.f) + '</f><v>' + c.v + '</v></c>';
        else if (c.v != null) t += '<c r="' + ref + '"' + s + '><v>' + c.v + '</v></c>';
        else if (c.t != null && c.t !== '') {
          let i = mots.map.get(c.t);
          if (i == null) {
            i = mots.L.length;
            mots.map.set(c.t, i);
            mots.L.push(c.t);
          }
          mots.n++;
          t += '<c r="' + ref + '"' + s + ' t="s"><v>' + i + '</v></c>';
        } else if (s) t += '<c r="' + ref + '"' + s + '/>';
      });
      if (t)
        R.push(
          '<row r="' + n + '"' + (P.hauteurs && P.hauteurs[n] ? ' ht="' + P.hauteurs[n] + '" customHeight="1"' : '') + '>' + t + '</row>'
        );
    });
    const g = P.fige,
      coin = g ? colonne(g[1]) + (g[0] + 1) : '',
      bas = g && g[0],
      cote = g && g[1],
      vue = bas && cote ? 'bottomRight' : bas ? 'bottomLeft' : 'topRight';
    const volet = g
      ? '<pane' +
        (cote ? ' xSplit="' + cote + '"' : '') +
        (bas ? ' ySplit="' + bas + '"' : '') +
        ' topLeftCell="' +
        coin +
        '" activePane="' +
        vue +
        '" state="frozen"/><selection pane="' +
        vue +
        '"/>'
      : '';
    return (
      TETE +
      '<worksheet xmlns="' +
      FEUILLE +
      '" xmlns:r="' +
      LIENS +
      '">' +
      (P.large ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : '') +
      '<dimension ref="A1:' +
      colonne(L) +
      Math.max(1, H) +
      '"/>' +
      '<sheetViews><sheetView' +
      (P.nue ? ' showGridLines="0"' : '') +
      (P.premiere ? ' tabSelected="1"' : '') +
      ' workbookViewId="0">' +
      volet +
      '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>' +
      '<cols>' +
      P.cols.map((w, k) => '<col min="' + (k + 1) + '" max="' + (k + 1) + '" width="' + w + '" customWidth="1"/>').join('') +
      '</cols><sheetData>' +
      R.join('') +
      '</sheetData>' +
      (P.filtre ? '<autoFilter ref="' + P.filtre + '"/>' : '') +
      (P.chaleur || [])
        .map(
          (z, k) =>
            '<conditionalFormatting sqref="' +
            z +
            '"><cfRule type="colorScale" priority="' +
            (k + 1) +
            '"><colorScale><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FFFFFFFF"/><color rgb="FF8FD3FF"/></colorScale></cfRule></conditionalFormatting>'
        )
        .join('') +
      '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' +
      (P.large
        ? '<pageSetup paperSize="9" orientation="landscape" fitToHeight="' + (P.large === 'une' ? 1 : 0) + '"/>'
        : '<pageSetup paperSize="9"/>') +
      '<headerFooter><oddFooter>&amp;L' +
      x(P.nom) +
      '&amp;RPage &amp;P sur &amp;N</oddFooter></headerFooter>' +
      (P.dessins ? '<drawing r:id="rId1"/>' : '') +
      '</worksheet>'
    );
  }
  // un graphique qui lit ses valeurs dans une page : il bouge si tu changes un chiffre. G : {genre 'barres'|'ligne', titre, couleur, noms, vals, X (dates), Y}
  function graphique(G, k) {
    const a = 50010001 + k * 10,
      ref = (f, V, fmt) =>
        '<c:numRef><c:f>' +
        x(f) +
        '</c:f><c:numCache><c:formatCode>' +
        x(fmt) +
        '</c:formatCode><c:ptCount val="' +
        V.length +
        '"/>' +
        V.map((v, i) => '<c:pt idx="' + i + '"><c:v>' + v + '</c:v></c:pt>').join('') +
        '</c:numCache></c:numRef>';
    const texte = (t, g, c) => '<a:defRPr sz="' + t + '" b="' + g + '"><a:solidFill><a:srgbClr val="' + c + '"/></a:solidFill></a:defRPr>',
      petit =
        '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>' + texte(900, 0, '5B7280') + '</a:pPr><a:endParaRPr lang="fr-FR"/></a:p></c:txPr>';
    const plein = '<a:solidFill><a:srgbClr val="' + G.couleur + '"/></a:solidFill>',
      barres = G.genre === 'barres';
    const ser =
      '<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>' +
      x(G.titre) +
      '</c:v></c:tx><c:spPr>' +
      (barres ? plein : '<a:ln w="28575">' + plein + '</a:ln>') +
      '</c:spPr>' +
      (barres ? '<c:invertIfNegative val="0"/>' : '<c:marker><c:symbol val="none"/></c:marker>') +
      '<c:cat>' +
      ref(G.noms, G.X, '[$-40C]mmm\\ yyyy') +
      '</c:cat><c:val>' +
      ref(G.vals, G.Y, 'General') +
      '</c:val>' +
      (barres ? '' : '<c:smooth val="0"/>') +
      '</c:ser>';
    return (
      TETE +
      '<c:chartSpace xmlns:c="' +
      NSS +
      'drawingml/2006/chart" xmlns:a="' +
      NSS +
      'drawingml/2006/main" xmlns:r="' +
      LIENS +
      '"><c:lang val="fr-FR"/><c:roundedCorners val="0"/><c:chart>' +
      '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr>' +
      texte(1300, 1, '0B3A53') +
      '</a:pPr><a:r><a:rPr lang="fr-FR" sz="1300" b="1"><a:solidFill><a:srgbClr val="0B3A53"/></a:solidFill></a:rPr><a:t>' +
      x(G.titre) +
      '</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>' +
      '<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>' +
      (barres
        ? '<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + ser + '<c:gapWidth val="45"/>'
        : '<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' + ser + '<c:marker val="1"/>') +
      '<c:axId val="' +
      a +
      '"/><c:axId val="' +
      (a + 1) +
      '"/>' +
      (barres ? '</c:barChart>' : '</c:lineChart>') +
      '<c:dateAx><c:axId val="' +
      a +
      '"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="[$-40C]mmm\\ yy" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/>' +
      petit +
      '<c:crossAx val="' +
      (a + 1) +
      '"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblOffset val="100"/><c:baseTimeUnit val="months"/></c:dateAx>' +
      '<c:valAx><c:axId val="' +
      (a + 1) +
      '"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="DDE6EB"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>' +
      '<c:numFmt formatCode="' +
      x('#,##0\\ "€"') +
      '" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
      petit +
      '<c:crossAx val="' +
      a +
      '"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx></c:plotArea>' +
      '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>'
    );
  }
  function assembler(pages, titre, quand) {
    const mots = {L: [], map: new Map(), n: 0},
      F = [],
      rel = (L) =>
        TETE +
        '<Relationships xmlns="' +
        NSS +
        'package/2006/relationships">' +
        L.map(
          ([t, c], i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + (/^http/.test(t) ? t : LIENS + '/' + t) + '" Target="' + c + '"/>'
        ).join('') +
        '</Relationships>';
    const corps = pages.map((p) => page(p, mots)),
      G = [];
    pages.forEach((p, i) => {
      if (p.dessins) {
        p.g0 = G.length;
        p.dessins.forEach((g) => G.push(g));
        p.ig = i;
      }
    });
    const type = (part, t) => '<Override PartName="' + part + '" ContentType="application/vnd.openxmlformats-' + t + '+xml"/>',
      OD = 'officedocument.',
      SH = OD + 'spreadsheetml.',
      avecG = pages.filter((p) => p.dessins);
    F.push([
      '[Content_Types].xml',
      TETE +
        '<Types xmlns="' +
        NSS +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        type('/docProps/app.xml', OD + 'extended-properties') +
        type('/docProps/core.xml', 'package.core-properties') +
        type('/xl/styles.xml', SH + 'styles') +
        type('/xl/workbook.xml', SH + 'sheet.main') +
        pages.map((p, i) => type('/xl/worksheets/sheet' + (i + 1) + '.xml', SH + 'worksheet')).join('') +
        G.map((g, i) => type('/xl/charts/chart' + (i + 1) + '.xml', OD + 'drawingml.chart')).join('') +
        avecG.map((p, i) => type('/xl/drawings/drawing' + (i + 1) + '.xml', OD + 'drawing')).join('') +
        type('/xl/sharedStrings.xml', SH + 'sharedStrings') +
        '</Types>'
    ]);
    F.push([
      '_rels/.rels',
      rel([
        ['officeDocument', 'xl/workbook.xml'],
        [NSS + 'package/2006/relationships/metadata/core-properties', 'docProps/core.xml'],
        ['extended-properties', 'docProps/app.xml']
      ])
    ]);
    const iso = quand.toISOString().slice(0, 19) + 'Z';
    F.push([
      'docProps/core.xml',
      TETE +
        '<cp:coreProperties xmlns:cp="' +
        NSS +
        'package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' +
        x(titre) +
        '</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">' +
        iso +
        '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' +
        iso +
        '</dcterms:modified></cp:coreProperties>'
    ]);
    F.push([
      'docProps/app.xml',
      TETE +
        '<Properties xmlns="' +
        NSS +
        'officeDocument/2006/extended-properties" xmlns:vt="' +
        NSS +
        'officeDocument/2006/docPropsVTypes"><Application>Microsoft Excel</Application></Properties>'
    ]);
    const abs = (p) => "'" + p.nom.replace(/'/g, "''") + "'!",
      noms = [];
    pages.forEach((p, i) => {
      if (p.filtre)
        noms.push(
          '<definedName name="_xlnm._FilterDatabase" localSheetId="' +
            i +
            '" hidden="1">' +
            x(abs(p) + p.filtre.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')) +
            '</definedName>'
        );
    });
    pages.forEach((p, i) => {
      if (p.repete)
        noms.push(
          '<definedName name="_xlnm.Print_Titles" localSheetId="' +
            i +
            '">' +
            x(abs(p) + '$' + p.repete + ':$' + p.repete) +
            '</definedName>'
        );
    });
    F.push([
      'xl/workbook.xml',
      TETE +
        '<workbook xmlns="' +
        FEUILLE +
        '" xmlns:r="' +
        LIENS +
        '"><workbookPr/><bookViews><workbookView xWindow="240" yWindow="15" windowWidth="22000" windowHeight="13000"/></bookViews><sheets>' +
        pages.map((p, i) => '<sheet name="' + x(p.nom) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') +
        '</sheets>' +
        (noms.length ? '<definedNames>' + noms.join('') + '</definedNames>' : '') +
        '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'
    ]);
    F.push([
      'xl/_rels/workbook.xml.rels',
      rel(
        pages
          .map((p, i) => ['worksheet', 'worksheets/sheet' + (i + 1) + '.xml'])
          .concat([
            ['styles', 'styles.xml'],
            ['sharedStrings', 'sharedStrings.xml']
          ])
      )
    ]);
    F.push(['xl/styles.xml', styles()]);
    corps.forEach((c, i) => F.push(['xl/worksheets/sheet' + (i + 1) + '.xml', c]));
    F.push([
      'xl/sharedStrings.xml',
      TETE +
        '<sst xmlns="' +
        FEUILLE +
        '" count="' +
        mots.n +
        '" uniqueCount="' +
        mots.L.length +
        '">' +
        mots.L.map((t) => '<si><t' + (/^\s|\s$/.test(t) ? ' xml:space="preserve"' : '') + '>' + x(t) + '</t></si>').join('') +
        '</sst>'
    ]);
    avecG.forEach((p, i) => {
      F.push(['xl/worksheets/_rels/sheet' + (p.ig + 1) + '.xml.rels', rel([['drawing', '../drawings/drawing' + (i + 1) + '.xml']])]);
      F.push([
        'xl/drawings/_rels/drawing' + (i + 1) + '.xml.rels',
        rel(p.dessins.map((g, k) => ['chart', '../charts/chart' + (p.g0 + k + 1) + '.xml']))
      ]);
      const borne = (t, c, l) =>
        '<xdr:' +
        t +
        '><xdr:col>' +
        c +
        '</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>' +
        l +
        '</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:' +
        t +
        '>';
      F.push([
        'xl/drawings/drawing' + (i + 1) + '.xml',
        TETE +
          '<xdr:wsDr xmlns:xdr="' +
          NSS +
          'drawingml/2006/spreadsheetDrawing" xmlns:a="' +
          NSS +
          'drawingml/2006/main">' +
          p.dessins
            .map(
              (g, k) =>
                '<xdr:twoCellAnchor>' +
                borne('from', g.ou[0], g.ou[1]) +
                borne('to', g.ou[2], g.ou[3]) +
                '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="' +
                (k + 2) +
                '" name="Graphique ' +
                (k + 1) +
                '" descr="' +
                x(g.titre) +
                '"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="' +
                NSS +
                'drawingml/2006/chart"><c:chart xmlns:c="' +
                NSS +
                'drawingml/2006/chart" xmlns:r="' +
                LIENS +
                '" r:id="rId' +
                (k + 1) +
                '"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>'
            )
            .join('') +
          '</xdr:wsDr>'
      ]);
    });
    G.forEach((g, i) => F.push(['xl/charts/chart' + (i + 1) + '.xml', graphique(g, i)]));
    return zip(F, quand);
  }

  /* ---------- 4. ton classeur ---------- */
  const T = (t, s) => ({t: String(t == null ? '' : t), s}),
    V = (c, s) => ({v: c / 100, s: s || 'euro'}),
    D = (iso, s) => ({v: serie(iso), s: s || 'jour'}),
    Fo = (f, c, s) => ({f, v: c / 100, s: s || 'euro'});
  const COLS = ['Date', 'Mois compté', 'Enseigne', 'Poste', 'Famille', 'Nature', 'Montant', 'Solde après', 'Ville', 'Écrit par ta banque'];
  const colonnes = (S) => COLS.slice(0, S.sansNoms ? 9 : 10); // sans les noms, ce que la banque écrit part aussi : on y lit des numéros de contrat
  function pageOperations(S) {
    const n = S.L.length + 1,
      C = colonnes(S);
    return {
      nom: 'Opérations',
      large: 1,
      fige: [1, 0],
      filtre: 'A1:' + colonne(C.length - 1) + n,
      repete: 1,
      cols: [12, 12, 30, 28, 18, 18, 14, 14, 20, 48].slice(0, C.length),
      lignes: [C.map((c, k) => T(c, k === 6 || k === 7 ? 'teted' : 'tete'))].concat(
        S.L.map((o) => [
          D(o.date),
          D(o.mois, 'mois'),
          T(o.nom),
          T(o.cat),
          T(o.grp),
          T(o.nat),
          V(o.c),
          o.solde == null ? null : V(o.solde),
          T(o.ville, 'retrait'),
          S.sansNoms ? null : T(o.lib)
        ])
      )
    };
  }
  const plage = (S, k) => 'Opérations!$' + k + '$2:$' + k + '$' + Math.max(2, S.L.length + 1);
  function pageMois(S) {
    const nm = S.mois.length,
      dc = 1,
      tot = dc + nm,
      L = [
        [T('Poste par poste, mois par mois', 'titre')],
        [T("Chaque case additionne les opérations de l'onglet Opérations. Change une ligne là-bas, elle bouge ici.", 'doux')],
        null
      ];
    const tete = [T('Poste', 'tete')].concat(
        S.mois.map((m) => D(m, 'tetemois')),
        [T('Total', 'teted'), T('Par mois', 'teted')]
      ),
      P = {
        nom: 'Par mois',
        large: 1,
        fige: [4, 1],
        repete: 4,
        cols: [32].concat(
          S.mois.map(() => 12),
          [14, 12]
        ),
        lignes: L,
        chaleur: []
      };
    L.push(tete);
    const ligneDe = {};
    const col = (i) => colonne(dc + i),
      somme = (cle, a, b) => {
        const r = L.length + 1,
          V1 = S.mois.map((m) => S.postes.filter((p) => p.entre === cle).reduce((s, p) => s + (cle ? 1 : -1) * (p.m[m] || 0), 0));
        L.push(
          [T(cle ? 'Tout ce qui entre' : 'Tout ce qui sort', 'gras')].concat(
            S.mois.map((m, i) => Fo(b < a ? '0' : 'SUM(' + col(i) + a + ':' + col(i) + b + ')', V1[i], 'eurogras')),
            [
              Fo(
                'SUM(' + col(0) + r + ':' + col(nm - 1) + r + ')',
                V1.reduce((s, v) => s + v, 0),
                'eurogras'
              ),
              Fo(colonne(tot) + r + '/' + nm, V1.reduce((s, v) => s + v, 0) / nm, 'eurogras')
            ]
          )
        );
        return {r, V: V1};
      };
    const bloc = (entre, titre) => {
      const X = S.postes.filter((p) => p.entre === entre);
      if (!X.length) return null;
      L.push([T(titre, 'section')]);
      const a = L.length + 1,
        sg = entre ? '' : '-';
      X.forEach((p) => {
        const r = L.length + 1;
        ligneDe[p.cat] = r;
        const t = (entre ? 1 : -1) * p.tot;
        L.push(
          [T(p.cat)].concat(
            S.mois.map((m, i) =>
              Fo(
                sg + 'SUMIFS(' + plage(S, 'G') + ',' + plage(S, 'D') + ',$A' + r + ',' + plage(S, 'B') + ',' + col(i) + '$4)',
                (entre ? 1 : -1) * (p.m[m] || 0) || 0,
                'eurovide'
              )
            ),
            [Fo('SUM(' + col(0) + r + ':' + col(nm - 1) + r + ')', t), Fo(colonne(tot) + r + '/' + nm, t / nm)]
          )
        );
      });
      const b = L.length;
      P.chaleur.push(col(0) + a + ':' + col(nm - 1) + b);
      return somme(entre, a, b);
    };
    const E = bloc(true, 'Ce qui entre');
    if (E) L.push(null);
    const X = bloc(false, 'Ce qui sort');
    L.push(null);
    P.sort = X;
    P.entre = E;
    if (S.debut != null) {
      // le solde de chaque fin de mois, enchaîné : celui d'avant, plus ce qui entre, moins ce qui sort
      let c = S.debut;
      const r = L.length + 1,
        V1 = S.mois.map((m, i) => (c += (E ? E.V[i] : 0) - (X ? X.V[i] : 0)));
      L.push(
        [T('Solde en fin de mois', 'gras')].concat(
          S.mois.map((m, i) =>
            Fo((i ? col(i - 1) + r : "'Résumé'!$B$5") + (E ? '+' + col(i) + E.r : '') + (X ? '-' + col(i) + X.r : ''), V1[i], 'eurogras')
          )
        )
      );
      P.solde = {r, V: V1};
    }
    P.ligneDe = ligneDe;
    return P;
  }
  function pageResume(S, PM, quand) {
    const nat = (n) => 'SUMIFS(' + plage(S, 'G') + ',' + plage(S, 'F') + ',"' + n + '")',
      t = S.tot,
      L = [
        [T('Tes comptes, ' + S.titre, 'titre')],
        [
          T(
            S.L.length.toLocaleString('fr-FR').replace(/\s/g, ' ') +
              ' opérations. Fabriqué par ta page le ' +
              quand.getDate() +
              ' ' +
              nomMois(quand.getFullYear() + '-' + deux(quand.getMonth() + 1)) +
              ', sur ton appareil.',
            'doux'
          )
        ],
        null
      ];
    if (S.debut != null) {
      L.push(
        [T('Le compte tombe juste', 'section')],
        [T('Solde au début'), V(S.debut)],
        [T('Tout ce qui est entré'), Fo('SUMIF(' + plage(S, 'G') + ',">0")', t.entre)],
        [T('Tout ce qui est sorti'), Fo('SUMIF(' + plage(S, 'G') + ',"<0")', -t.sort)],
        [T('Solde à la fin', 'gras'), Fo('SUM(B5:B7)', S.fin, 'eurogras')],
        [T('Le solde que ta page affiche'), V(S.fin)],
        [T('Écart', 'gras'), Fo('ROUND(B8-B9,2)', 0, 'bon')],
        null
      );
    } else
      L.push(
        [
          T(
            'Seulement : ' +
              S.postes
                .map((p) => p.cat)
                .slice(0, 6)
                .join(', ') +
              (S.postes.length > 6 ? '…' : ''),
            'section'
          )
        ],
        [T('Total entré'), Fo('SUMIF(' + plage(S, 'G') + ',">0")', t.entre)],
        [T('Total sorti'), Fo('SUMIF(' + plage(S, 'G') + ',"<0")', -t.sort)],
        null
      );
    L.push([T("Où est passé l'argent", 'section')]);
    [
      ['Dépensé, moins le remboursé', '-(' + nat('Dépense') + '+' + nat('Achat remboursé') + ')', t.depense],
      ['Revenus', nat('Revenu'), t.revenu],
      ['Projets', '-' + nat('Projet'), t.projet],
      ['Dettes rendues', '-' + nat('Dette rendue'), t.dette],
      ['Prêts reçus', nat('Prêt reçu'), t.pret],
      ['Venu de tes autres comptes', nat('Venu de tes autres comptes'), t.pris],
      ['Parti vers tes autres comptes', '-' + nat('Parti vers tes autres comptes'), t.mis]
    ].forEach(([n, f, v]) => {
      if (v) L.push([T(n), Fo(f, v)]);
    });
    L.push(null, [T('Tes 10 plus gros postes', 'section')]);
    S.postes
      .filter((p) => !p.entre && p.tot < 0)
      .slice(0, 10)
      .forEach((p) => L.push([T(p.cat), Fo("'Par mois'!" + colonne(S.mois.length + 1) + PM.ligneDe[p.cat], -p.tot)]));
    const P = {
        nom: 'Résumé',
        nue: 1,
        premiere: 1,
        large: 'une',
        cols: [40, 16, 3, 13, 13, 13, 13, 13, 13, 13],
        lignes: L,
        hauteurs: {1: 30}
      },
      z = colonne(S.mois.length),
      X = S.mois.map(serie);
    if (S.mois.length > 1) {
      const noms = "'Par mois'!$B$4:$" + z + '$4',
        G = (r) => "'Par mois'!$B$" + r + ':$' + z + '$' + r;
      P.dessins = [];
      if (PM.sort)
        P.dessins.push({
          genre: 'barres',
          titre: 'Tout ce qui sort, mois par mois',
          couleur: '2F86B7',
          noms,
          vals: G(PM.sort.r),
          X,
          Y: PM.sort.V.map((c) => c / 100),
          ou: [3, 3, 10, 19]
        });
      if (PM.solde)
        P.dessins.push({
          genre: 'ligne',
          titre: 'Ton solde en fin de mois',
          couleur: '0B9A7A',
          noms,
          vals: G(PM.solde.r),
          X,
          Y: PM.solde.V.map((c) => c / 100),
          ou: [3, 20, 10, 36]
        });
    }
    return P;
  }
  function pageEnseignes(S) {
    const n = S.enseignes.length + 1;
    return {
      nom: 'Enseignes',
      large: 1,
      fige: [1, 1],
      filtre: 'A1:H' + n,
      repete: 1,
      cols: [34, 28, 11, 14, 14, 14, 14, 14],
      lignes: [
        ['Enseigne', 'Poste le plus fréquent', 'Passages', 'Dépensé', 'Reçu', 'En moyenne', 'Première fois', 'Dernière fois'].map((t, k) =>
          T(t, k > 1 && k < 6 ? 'teted' : 'tete')
        )
      ].concat(
        S.enseignes.map((e, i) => [
          T(e.nom),
          T(e.cat),
          {v: e.nb, s: 'nombre'},
          V(e.dep, 'eurovide'),
          V(e.recu, 'eurovide'),
          Fo('(D' + (i + 2) + '-E' + (i + 2) + ')/C' + (i + 2), (e.dep - e.recu) / e.nb),
          D(e.prem),
          D(e.der)
        ])
      )
    };
  }
  // la balance du deuxième moteur : chaque compte, ce qui y entre, ce qui en sort. Seulement si toute la vie du compte est là
  function pageLivre(L) {
    const G = {B: 'Banque', E: 'Autres comptes', P: 'Prêts et dettes', J: 'Projets', D: 'Dépenses', G: 'Revenus', O: 'Ouverture'},
      C = L.balance()
        .comptes.filter((y) => y.d || y.k)
        .sort((p, q) => 'OBGPEJD'.indexOf(p.genre) - 'OBGPEJD'.indexOf(q.genre) || Math.abs(q.d - q.k) - Math.abs(p.d - p.k)),
      a = 5,
      b = a + C.length - 1,
      som = (k) => C.reduce((s, y) => s + y[k], 0);
    const X = [
      [T('Le grand livre : la balance', 'titre')],
      [T("Chaque euro est écrit deux fois. Si les deux totaux sont égaux, rien ne s'est perdu.", 'doux')],
      null,
      ['Compte', 'Genre', 'Débit', 'Crédit', 'Solde'].map((t, k) => T(t, k > 1 ? 'teted' : 'tete'))
    ];
    C.forEach((y, i) =>
      X.push([T(y.nom), T(G[y.genre] || ''), V(y.d, 'eurovide'), V(y.k, 'eurovide'), Fo('C' + (a + i) + '-D' + (a + i), y.d - y.k)])
    );
    X.push([
      T('Total', 'gras'),
      T('', 'gras'),
      Fo('SUM(C' + a + ':C' + b + ')', som('d'), 'eurogras'),
      Fo('SUM(D' + a + ':D' + b + ')', som('k'), 'eurogras'),
      Fo('ROUND(C' + (b + 1) + '-D' + (b + 1) + ',2)', som('d') - som('k'), 'bon')
    ]);
    return {nom: 'Grand livre', cols: [34, 18, 16, 16, 16], fige: [4, 0], lignes: X, hauteurs: {1: 30}};
  }
  // O : {livre (le grand livre du deuxième moteur, facultatif), quand}
  function pages(S, O) {
    const quand = O.quand,
      PM = pageMois(S),
      P = [pageResume(S, PM, quand), pageOperations(S), PM, pageEnseignes(S)];
    if (
      O.livre &&
      !S.sansNoms &&
      S.debut != null &&
      O.livre.C.mois[O.livre.mois0].nom === S.de &&
      O.livre.C.mois[O.livre.moisCur].nom === S.a
    )
      P.push(pageLivre(O.livre));
    return P;
  }
  function classeur(S, O) {
    const o = Object.assign({quand: new Date()}, O);
    return assembler(o.pages || pages(S, o), 'Tes comptes, ' + S.titre, o.quand);
  }

  /* ---------- 5. les autres formats ---------- */
  // un texte qui commence par = + - @ serait lu comme une formule : l'apostrophe l'en empêche
  const champ = (t) => {
    let s = String(t == null ? '' : t).replace(/[\r\n\t]+/g, ' ');
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[";]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const nombre = (c) => (c < 0 ? '-' : '') + Math.floor(Math.abs(c) / 100) + ',' + deux(Math.abs(c) % 100),
    jma = (d) => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
  const ecrire = (L) => '\uFEFF' + L.map((l) => l.join(';')).join('\r\n') + '\r\n';
  function csv(S) {
    const solde = S.debut != null;
    return ecrire(
      [
        colonnes(S)
          .filter((c) => solde || c !== 'Solde après')
          .map(champ)
      ].concat(
        S.L.map((o) =>
          [
            jma(o.date),
            o.mois.slice(5) + '/' + o.mois.slice(0, 4),
            champ(o.nom),
            champ(o.cat),
            champ(o.grp),
            champ(o.nat),
            nombre(o.c)
          ].concat(solde ? [nombre(o.solde)] : [], [champ(o.ville)], S.sansNoms ? [] : [champ(o.lib)])
        )
      )
    );
  }
  // les écritures en partie double : deux lignes par opération, un débit et un crédit
  function journal(L) {
    const J = [['Date', 'Écriture', 'Compte', 'Libellé', 'Débit', 'Crédit']],
      nom = (cle) => (L.comptes.get(cle) || {}).nom || cle;
    let k = 0;
    L.lignes.forEach((y) => {
      k++;
      const d = jma(L.C.jours[y.vrai == null ? y.i : y.vrai].date),
        m = Math.abs(y.c),
        banque = [d, k, 'Banque', champ(y.o.lib), y.c > 0 ? nombre(m) : '', y.c > 0 ? '' : nombre(m)],
        autre = [d, k, champ(nom(y.compte)), champ(y.o.lib), y.c > 0 ? '' : nombre(m), y.c > 0 ? nombre(m) : ''];
      J.push(...(y.c > 0 ? [banque, autre] : [autre, banque]));
    });
    return ecrire(J);
  }

  window.VALISE = {choisir, pages, classeur, csv, journal, zip, crc32, colonne, serie, nomMois};
})();
