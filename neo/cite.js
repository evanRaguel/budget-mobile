'use strict';
/* La cité : trois ans de ta vie bâtis le long d'un fleuve. Un paiement est un immeuble, un étage pour 10 €, la couleur du toit dit le type de dépense.
   L'argent reçu arrive en bateau. Le niveau du fleuve est ton solde. La lumière est celle de 18 h ce jour-là, là où tu étais, face au couchant.
   CITE.plan(M) range tout (aucun dessin) ; CITE.creer(toile, plan) dessine avec la puce graphique (WebGL 1, sans bibliothèque). */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET;
  const {sin, cos, tan, sqrt, hypot, max, min, abs, floor, round, PI, exp, pow} = Math;
  const RAD = PI / 180,
    bor = (v, a, b) => max(a, min(b, v)),
    mix = (a, b, k) => a + (b - a) * k,
    lisse = (a, b, x) => {
      const t = bor((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
  const PAS = 1.8; // mètres par jour
  const CASE = 3.6; // une parcelle : deux jours de quai
  const ETAGE = 3.2; // un étage, pour 10 €
  const RIVE = 21.4; // du milieu du fleuve au mur du quai
  const QUAI = 26; // du milieu du fleuve à la première façade
  const GROUPES = ['Charges fixes', 'Vie courante', 'Plaisirs', 'Projets et dettes', 'Autres'];
  const COUL = ['#3dacff', '#46f0d2', '#ff8a72', '#8f66ef', '#d65ca0'];
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  const TOITS = COUL.map(hex);
  const hauteur = (v) => max(1.5, (abs(v) / 10) * ETAGE);
  // le milieu du fleuve : la même formule est écrite dans les programmes de la puce graphique
  const milieu = (z) => 19 * sin(z * 0.0078 + 0.6) + 8 * sin(z * 0.0191 + 2.1);
  // du solde au niveau de l'eau : il monte vite près de zéro, là où chaque euro compte
  const niveau = (v) => (v <= -100 ? -6.6 : -6.6 + 6.1 * pow((v + 100) / 1100, 0.72));

  /* ---------- le plan : qui se trouve où, sans aucun dessin ---------- */
  function lieuxParJour(M, T) {
    // latitude, longitude et fuseau, jour par jour, d'après tes séjours
    const R = (window.MARCHANDS && window.MARCHANDS.reperes) || {},
      S = NEO.sejours(M),
      C = {};
    (R.villes || []).forEach((v) => {
      const z = (C[v[3]] = C[v[3]] || {la: 0, lo: 0, n: 0});
      z.la += v[1];
      z.lo += v[2];
      z.n++;
    });
    const zone = (cle) => {
        const z = C[cle];
        return z && z.n ? {lat: z.la / z.n, lon: z.lo / z.n} : {lat: 16.25, lon: -61.55};
      },
      L = new Array(T.auj + 1);
    let k = 0;
    for (let i = 0; i <= T.auj; i++) {
      const j = i + T.d0;
      while (k < S.length - 1 && j >= S[k + 1].ja) k++;
      const s = S[k],
        p = s ? zone(s.zone) : {lat: 16.25, lon: -61.55};
      L[i] = {lat: p.lat, lon: p.lon, zone: s ? s.zone : '', nom: s && j >= s.ja - 3 ? s.nom : '', sud: abs(p.lat) < 23.5 ? 1 : 0};
    }
    return L;
  }
  // 18 h à la montre, là-bas : l'heure d'été est lue dans l'appareil, une fois par mois
  function dixHuitHeures(j, lon) {
    const fus = lon < -30 ? 'America/Guadeloupe' : 'Europe/Paris',
      t = (j + 0.75) * 864e5,
      cle = fus + floor(j / 7);
    if (dixHuitHeures.c[cle] == null) {
      let h = 18;
      try {
        h = +new Intl.DateTimeFormat('en-GB', {timeZone: fus, hour: '2-digit', hourCycle: 'h23'}).format(new Date(t));
      } catch (x) {
        h = lon < -30 ? 14 : 19;
      }
      dixHuitHeures.c[cle] = h - 18;
    }
    return t - dixHuitHeures.c[cle] * 36e5;
  }
  dixHuitHeures.c = {};
  function ciels(T, P) {
    // hauteur et direction du soleil à 18 h, vues par quelqu'un qui regarde vers l'ouest
    const n = T.auj + 1,
      el = new Float32Array(n),
      az = new Float32Array(n),
      sud = new Float32Array(n),
      A = window.ASTRES;
    for (let i = 0; i < n; i++) {
      const s = A.soleil(dixHuitHeures(i + T.d0, P[i].lon), P[i].lat, P[i].lon);
      el[i] = s.el;
      az[i] = s.az - 90;
      sud[i] = P[i].sud;
    }
    const adoucir = (a, w) => {
      const r = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let s = 0,
          q = 0;
        for (let k = -w; k <= w; k++) {
          const j = i + k;
          if (j < 0 || j >= n) continue;
          const p = w + 1 - abs(k);
          s += a[j] * p;
          q += p;
        }
        r[i] = s / q;
      }
      return r;
    };
    return {el: adoucir(el, 9), az: adoucir(az, 9), sud: adoucir(sud, 9)};
  }
  // les panneaux : un titre par époque, une année qui commence
  function panneaux(M, T, EP) {
    const L = [],
      poser = (jour, titre, sous, o) => L.push(Object.assign({jour, z: -jour * PAS, y: 18, l: 46, lignes: lignes(titre), sous}, o));
    EP.forEach((c) => poser(max(0, c.ja - T.d0), c.titre, B().fjj(c.a).replace(/^\S+ /, '') + ' ' + c.a.slice(0, 4)));
    for (let a = +T.date(0).slice(0, 4) + 1; a <= +M.today.slice(0, 4); a++) {
      const j = T.idx(a + '-01-01');
      if (j > 40) poser(j, String(a), '', {annee: true, y: 20, l: 50});
    }
    return L;
  }
  let garde = null;
  function renommer(M) {
    // un titre a changé : les époques et leurs lettres sont relues, la ville reste
    if (!garde || garde.X !== NEO.base(M)) return;
    garde.epoques = window.EPOQUES.liste(M);
    garde.signes = panneaux(M, garde.T, garde.epoques);
  }
  function plan(M) {
    M = M || NEO.M;
    const X = NEO.base(M);
    if (garde && garde.X === X) return garde; // les lieux peuvent arriver après la page : une nouvelle base, une nouvelle ville
    const T = NEO.T && NEO.T.M === M ? NEO.T : window.TEMPS.construire(M),
      lieux = lieuxParJour(M, T),
      prises = {},
      L = [],
      petites = [];
    let graine = 41;
    const alea = () => {
      graine = (graine * 1664525 + 1013904223) >>> 0;
      return graine / 4294967296;
    };
    // chaque type de dépense a sa rive et sa rue
    const RUE = {'Vie courante': [1, 0], 'Charges fixes': [1, 3], Plaisirs: [-1, 0], Autres: [-1, 3], 'Projets et dettes': [-1, 5]};
    const rang = (jour) => floor((jour * PAS) / CASE);
    const libre = (cote, c, j, n) => {
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (prises[cote + '|' + (c + a) + '|' + (j + b)]) return false;
      return true;
    };
    const prendre = (cote, c, j, n) => {
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) prises[cote + '|' + (c + a) + '|' + (j + b)] = 1;
    };
    X.L.slice()
      .sort((p, q) => p.j - q.j || p.v - q.v)
      .forEach((x) => {
        const jour = bor(x.j - T.d0, 0, T.auj),
          z = -jour * PAS,
          bateau = x.v > 0 || x.k === 'epargne_out';
        if (bateau) {
          const e = 0.62 + sqrt(abs(x.v)) / 17,
            cote = alea() < 0.5 ? -1 : 1;
          L.push({
            x,
            jour,
            bateau: true,
            bx: milieu(z) + cote * (0.8 + alea() * 3.6),
            bz: z + (alea() - 0.5) * 2,
            e,
            h: 5.6 * e,
            larg: 5 * e,
            source: x.v > 0 ? NEO.sourceDe(x) : 'comptes',
            a: (alea() - 0.5) * 0.7,
            g: 5
          });
          return;
        }
        const g = max(0, GROUPES.indexOf(x.grp)),
          h = hauteur(x.v),
          n = h < 18 ? 1 : h < 48 ? 2 : h < 130 ? 3 : 6,
          r = RUE[x.grp] || RUE.Autres;
        let pose = null;
        for (let d = 0; d < 6 && !pose; d++)
          for (let c = r[1]; c < r[1] + 5 + d * 4 && !pose; c++)
            for (const s of d ? [d, -d] : [0])
              if (libre(r[0], c, rang(jour) + s, n)) {
                pose = {c, j: rang(jour) + s};
                break;
              }
        if (!pose) pose = {c: r[1] + 12 + floor(alea() * 8), j: rang(jour)};
        prendre(r[0], pose.c, pose.j, n);
        const o = {x, jour, h, larg: n * CASE - (n > 1 ? 1.2 : 0.45), n, g, cote: r[0], c: pose.c, j: pose.j, s: alea()};
        L.push(o);
        if (n === 1 && h >= 3) petites.push(o);
      });
    // une maison s'élargit le long du quai quand la parcelle d'à côté est restée vide
    petites.forEach((o) => {
      for (const d of [1, -1])
        if (libre(o.cote, o.c, o.j + d, 1)) {
          prendre(o.cote, o.c, o.j + d, 1);
          o.d = d;
          break;
        }
    });
    L.forEach((o) => {
      if (o.bateau) return;
      o.bz = -(o.j + o.n / 2 + (o.d || 0) / 2) * CASE;
      o.prof = o.larg + (o.d ? CASE : 0);
      o.bx = milieu(o.bz) + o.cote * (QUAI + (o.c + o.n / 2) * CASE);
    });
    const C = ciels(T, lieux),
      EP = window.EPOQUES ? window.EPOQUES.liste(M) : [];
    // le compte des opérations, jour après jour
    const nombre = new Uint16Array(T.auj + 1);
    L.forEach((o) => {
      nombre[o.jour]++;
    });
    for (let i = 1; i <= T.auj; i++) nombre[i] += nombre[i - 1];
    garde = {
      M,
      X,
      T,
      L,
      lieux,
      ciel: C,
      prises,
      signes: panneaux(M, T, EP),
      jours: T.auj + 1,
      epoques: EP,
      ponts: EP.slice(1).map((c) => ({c, jour: c.ja - T.d0})),
      nombre
    };
    return garde;
  }

  /* ---------- les programmes ---------- */
  const FLEUVE = 'float mil(float z){return 19.*sin(z*.0078+.6)+8.*sin(z*.0191+2.1);}\n';
  const VCITE = `attribute vec4 aB;attribute vec3 aP;attribute vec4 aN,aC;attribute vec2 aU;uniform mat4 VP,LP;uniform float S,niv,T,miroir;uniform vec3 sel;
varying vec3 vP,vN,vO;varying vec4 vC;varying vec4 vU;varying float vS;
void main(){float g=floor(aN.w*127.+.5),q=clamp((S-aB.w)/9.,0.,1.),k=1.-pow(1.-q,3.);k+=.55*sin(q*3.1416)*(1.-q)*q;vec3 P=aB.xyz+vec3(aP.x,aP.y*k,aP.z);
 if(g>4.5&&g<5.5){float h=sin(T*1.25+aB.x*3.1)*.13,r=sin(T*.9+aB.z)*.045;P=vec3(aB.x+(aP.x+aP.y*r)*k,niv+h+aP.y*k,aB.z+aP.z*k);}
 else if(g>5.5&&g<6.5){P=aB.xyz+aP*k;P.x+=sin(T*1.2+aB.z)*aP.y*.012;}
 vP=P;vN=aN.xyz;vC=aC;vU=vec4(aU,g,fract(aB.x*7.31+aB.z*3.17));vS=sel.z*step(distance(aB.xz,sel.xy),.02);vO=(LP*vec4(P,1.)).xyz;
 if(miroir>.5)P.y=2.*niv-P.y;gl_Position=VP*vec4(P,1.);}`;
  const fcite = (G) =>
    G.COMMUN +
    G.FOMBRE +
    `uniform vec3 amb;uniform float niv,miroir,seul,S,soir,bru;varying vec4 vC;varying vec3 vP,vN;varying vec4 vU;varying float vS;
void main(){if(miroir>.5&&vP.y<niv)discard;vec3 V=uO-vP;float D=length(V);V/=D;vec3 n=normalize(vN);if(vU.z>4.5&&dot(n,V)<0.)n=-n;
 float ndl=dot(n,uD),s=miroir>.5?1.:ombre(max(ndl,0.));vec3 m=vC.rgb;float lu=vC.a;
 float bas=smoothstep(-1.5,7.,vP.y)*.42+.58;vec3 li=uL*(max(ndl,0.)*.96+.05)*mix(.10,1.,s)+amb*(.88+.30*n.y+.20*max(dot(n,normalize(vec3(uSol.x,.2,uSol.z))),0.))*bas+uL*vec3(1.,.80,.58)*max(uD.y,.12)*.26*(1.-abs(n.y))*bas;
 vec3 c;float hors=seul>-.5&&vU.z<4.5&&abs(vU.z-seul)>.5?1.:0.;
 if(vU.x>-900.){vec2 q=vec2(vU.x/1.42,vU.y/3.2),i=floor(q),f=q-i;float loin=smoothstep(110.,330.,D);
  float w=smoothstep(.20,.26,f.x)*(1.-smoothstep(.74,.80,f.x))*smoothstep(.20,.26,f.y)*(1.-smoothstep(.74,.80,f.y));w=mix(w,.34,loin);
  float r=texture2D(N,(i+floor(vU.w*vec2(211.,157.))+.5)/256.).a,r2=texture2D(N,(i.yx+floor(vU.w*vec2(91.,37.))+.5)/256.).a;float on=mix(step(r,.62),.62,loin);
  m*=.93+.07*step(.06,f.y);vec3 vitre=mix(vec3(.07,.11,.16),ciel0(reflect(-V,n))*.80,.24+.5*pow(1.-max(dot(n,V),0.),3.));c=mix(m*li,vitre*(.35+.65*(1.-nuit)),w);
  vec3 lum=mix(vec3(1.,.62,.26),vec3(1.,.86,.58),r2);c+=lum*w*on*soir*1.15*(1.-hors);}
 else c=m*li+m*lu*mix(.10,1.35,soir)*(1.-hors);
 c=mix(c,vec3(dot(c,vec3(.33)))*.62+.03,hors*.82);c+=vec3(.36,1.,.88)*vS*(.34+.22*sin(T*5.));
 if(vP.y<niv)c*=.45;vec3 ho=ciel0(normalize(vec3(-V.x,.012,-V.z)));c=mix(c,ho,1.-exp(-D*D*bru));gl_FragColor=vec4(gris(c),1.);}`;
  const VSOLC =
    FLEUVE +
    `attribute vec3 aP;uniform mat4 VP,LP;uniform float z0,sud;varying vec3 vP,vO;varying vec2 vD;
float col(float z,float d){return (sin(z*.0031+d*.0052+1.3)*.5+sin(z*.0083-d*.0041)*.28+sin(z*.0171+d*.0117+4.)*.14+.62);}
void main(){float z=z0+aP.z,d=aP.x,a=abs(d);float h=smoothstep(190.,900.,a)*max(col(z,d),.03)*mix(46.,150.,sud);vec3 P=vec3(mil(z)+d,aP.y+h,z);vP=P;vD=vec2(d,h);vO=(LP*vec4(P,1.)).xyz;gl_Position=VP*vec4(P,1.);}`;
  const fsolc = (G) =>
    G.COMMUN +
    G.FOMBRE +
    `uniform vec3 amb;uniform float niv,sud,soir,bru;varying vec3 vP;varying vec2 vD;
void main(){vec3 V=uO-vP;float D=length(V);V/=D;float a=abs(vD.x),y=vP.y;
 vec4 b1=texture2D(N,vP.xz*.0071),b2=texture2D(N,vP.xz*.041+.3),b3=texture2D(N,vP.xz*.19);
 vec3 n=vec3(0.,1.,0.);if(a<21.3)n=normalize(vec3(-sign(vD.x)*.36,1.,0.));n=normalize(n+vec3(b2.r-.5,0.,b2.g-.5)*.34*step(a,21.3)+vec3(b1.r-.5,0.,b1.g-.5)*1.5*smoothstep(4.,40.,vD.y));
 float ndl=max(dot(n,uD),0.),s=ombre(ndl);vec3 li=uL*ndl*mix(.10,1.,s)+amb*(.66+.34*n.y);
 vec3 sable=mix(mix(vec3(.60,.55,.45),vec3(.74,.68,.55),b3.r),mix(vec3(.93,.80,.58),vec3(1.,.92,.74),b3.r),sud);
 vec3 herbe=mix(mix(vec3(.34,.46,.22),vec3(.22,.38,.18),b2.r),mix(vec3(.38,.60,.22),vec3(.16,.44,.18),b2.r),sud)*(.8+.4*b3.g);
 vec3 pave=vec3(.62,.58,.54)*(.82+.30*b3.r)*(.90+.10*step(.08,fract(vP.z*.5))*step(.08,fract(vD.x*.5)));
 vec3 rue=mix(herbe,vec3(.50,.47,.43)*(.8+.35*b3.r),smoothstep(.46,.60,b1.r*.62+b2.g*.38)*.8);
 vec3 m=mix(sable,herbe,smoothstep(-1.6,-.5,y+(b2.g-.5)*1.4)*(1.-smoothstep(21.2,21.4,a)));m=mix(m,pave,smoothstep(21.2,21.4,a)*(1.-smoothstep(25.,25.6,a)));m=mix(m,rue,smoothstep(25.,25.6,a));
 m=mix(m,herbe*mix(.62,.80,sud),smoothstep(66.,110.,a));m=mix(m,mix(vec3(.30,.32,.26),vec3(.12,.30,.16),sud)*(.75+.5*b2.g),smoothstep(6.,34.,vD.y));
 float p=niv-y;vec3 c;if(p<0.)m*=mix(1.,.62,smoothstep(-.75,-.05,p));
 if(p>0.){vec3 lw=(uL*max(uD.y,0.)*.5+amb*.8);float ca=min(texture2D(N,vP.xz*.034+vec2(T*.011,T*.006)).b,texture2D(N,vP.xz*.041+vec2(-T*.009,T*.010)+.4).b);
  c=profond(sable*li+mix(e1,vec3(1.),.6)*ca*exp(-p*.2)*.4*(1.-nuit),p*2.2,V.y,lw);}
 else c=m*li;
 float ec=(1.-smoothstep(.0,.34,abs(p+.06+.10*sin(T*1.1+vP.z*.35+b2.r*5.))))*smoothstep(.30,.62,b3.r*.6+b2.g*.5);c=mix(c,vec3(.95,1.,1.)*(amb*1.1+uL*.5*max(uD.y,.2)),ec*.8*step(a,30.));
 // les lampadaires du quai, et la lueur de la ville sur le sol
 float lz=(fract(vP.z/18.+.5)-.5)*18.,la=a-22.3;c+=m*vec3(1.,.66,.30)*soir*(1.15*exp(-(lz*lz+la*la)/17.)+.15*exp(-pow((a-36.)/22.,2.)));
 vec3 ho=ciel0(normalize(vec3(-V.x,.012,-V.z)));c=mix(c,ho,1.-exp(-D*D*bru));gl_FragColor=vec4(gris(c),1.);}`;
  const VEAU =
    'attribute vec3 aP;uniform mat4 VP;uniform float niv,z0;uniform vec3 uO;varying vec3 vP;void main(){vP=vec3(uO.x+aP.x,niv,uO.z+aP.z);gl_Position=VP*vec4(vP,1.);}';
  const feau = (G) =>
    G.COMMUN +
    `uniform sampler2D W,REF;uniform float vent,refl,bru;uniform vec2 ecran;varying vec3 vP;
void main(){vec3 V=uO-vP;float D=length(V);V/=D;vec2 w=vP.xz*.026;float am=(.26+.55*vent)/(1.+D*.0022);
 vec4 a=texture2D(W,w*1.9+vec2(T*.011,T*.030)),b=texture2D(W,vec2(w.y,-w.x)*4.3+vec2(-T*.030,T*.018)),g=texture2D(W,w*.43+vec2(T*.004,T*.011));
 vec2 pe=((a.rg-.502)*.95+(b.gr-.502)*vec2(.62,-.62)+(g.rg-.502)*.9)*am;vec3 n=normalize(vec3(-pe.x,1.,-pe.y)),r=reflect(-V,n);r.y=abs(r.y)+.004;
 float fr=min(.05+.95*pow(1.-max(dot(n,V),0.),4.),.95);vec3 ci=ciel0(r);
 if(refl>.5){vec2 u=gl_FragCoord.xy/ecran;u+=vec2(pe.x*.11,abs(pe.y)*.17-.004);vec4 q=texture2D(REF,clamp(u,.002,.998));ci=mix(ci,q.rgb,q.a);fr=max(fr,q.a*(.40+.35*fr));}
 float vis=smoothstep(-.05,.04,uSol.y)*(1.-orage),sp=max(dot(r,uSol),0.);vec3 ecl=mix(cS,vec3(1.),.45)*vis*(pow(sp,900.)*3.+pow(sp,130.)*.32)*mix(1.,.14,smoothstep(.12,.42,uSol.y));
 float mou=smoothstep(.62,.82,a.b*.55+b.b*.30+g.b*.2)*vent*vent*.5;ecl+=vec3(.9,.97,1.)*mou*(1.-.7*nuit);
 vec3 ho=ciel0(normalize(vec3(-V.x,.012,-V.z)));float f=1.-exp(-D*D*bru);vec3 c=mix(ci*fr+ecl,ho,f);gl_FragColor=vec4(gris(c),mix(fr,1.,f));}`;
  const VETO =
    'attribute vec4 a;uniform mat4 VP;uniform vec3 uO;uniform mat3 tour;uniform float T,al,dpr;varying float o;varying vec3 k;void main(){vec3 d=tour*a.xyz;gl_Position=VP*vec4(uO+d*5000.,1.);if(d.y<.01)gl_Position=vec4(2.,2.,2.,1.);float m=floor(a.w)/10.,c=fract(a.w);gl_PointSize=max(1.5,(5.6-m*1.05))*dpr*.62;o=al*clamp(1.30-m*.22,.16,1.)*(.76+.24*sin(T*(2.+fract(a.x*91.7)*3.)+a.x*400.))*smoothstep(.01,.12,d.y);k=mix(vec3(.70,.82,1.),vec3(1.,.82,.62),c);}';
  const FETO =
    'precision mediump float;varying float o;varying vec3 k;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);gl_FragColor=vec4(k,1.)*o*((1.-smoothstep(.05,.22,d))+.30*(1.-smoothstep(.1,.5,d)));}';

  // les lettres géantes : la même image, dix fois l'une derrière l'autre, la première claire, les autres dans l'ombre
  const NC = 10;
  const VSIGNE = `attribute vec3 a;uniform mat4 VP;uniform vec3 pos;uniform vec2 dim;uniform float k,niv,miroir,sens;varying vec2 u;varying float c;
void main(){vec3 P=vec3(pos.x+a.x*dim.x*sens,pos.y+a.y*dim.y*k,pos.z-a.z*1.9*sens);u=vec2(a.x+.5,1.-a.y);c=a.z;if(miroir>.5)P.y=2.*niv-P.y;gl_Position=VP*vec4(P,1.);}`;
  const fsigne = (G) =>
    G.COMMUN +
    `uniform vec3 amb;uniform sampler2D TX;uniform float al,soir;varying vec2 u;varying float c;
void main(){vec4 t=texture2D(TX,u);if(c>.01&&t.a<.45)discard;vec3 jour=min(vec3(1.06),t.rgb*(.74+amb*.62)),f=mix(jour,t.rgb*1.08,soir);
 vec3 d=(vec3(.10,.30,.40)*(1.15-.55*c))*(amb*1.3+uL*.35+.10+.25*soir)*t.a;vec3 q=gris(mix(f,d,step(.01,c)));gl_FragColor=vec4(q*al,t.a*al);}`;
  function couches() {
    // de la plus profonde à la plus proche
    const V = [];
    for (let i = NC - 1; i >= 0; i--) {
      const z = i / (NC - 1);
      [
        [-0.5, 0],
        [0.5, 0],
        [0.5, 1],
        [-0.5, 0],
        [0.5, 1],
        [-0.5, 1]
      ].forEach((q) => V.push(q[0], q[1], z));
    }
    return new Float32Array(V);
  }
  // un titre en deux ou trois lignes de longueurs voisines
  function lignes(t) {
    const M = String(t).split(' '),
      n = bor(Math.ceil(t.length / 17), 1, 3);
    let mieux = [t],
      cout = Infinity;
    const essai = (i, L) => {
      if (L.length === n) {
        if (i < M.length) return;
        const c = max(...L.map((x) => x.length));
        if (c < cout) {
          cout = c;
          mieux = L;
        }
        return;
      }
      for (let k = i + 1; k <= M.length; k++) essai(k, L.concat(M.slice(i, k).join(' ')));
    };
    essai(0, []);
    return mieux;
  }
  const LETTRES = [1024, 512];
  function ecrire(s) {
    // les lettres d'un panneau, dessinées une fois
    const cv = document.createElement('canvas'),
      [W, H] = LETTRES,
      g = ((cv.width = W), (cv.height = H), cv.getContext('2d')),
      L = s.lignes;
    const police = (p) => '760 condensed ' + p + 'px Bricolage, Instrument, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    let p = s.annee ? 460 : 250;
    g.font = police(p);
    const large = max(...L.map((x) => g.measureText(x).width));
    p = min(p, (p * (W - 40)) / large, (H - (s.sous ? 92 : 20)) / (L.length * 0.92));
    g.font = police(p);
    g.fillStyle = '#ffffff';
    const bas = H - 14 - p * 0.2;
    L.forEach((x, i) => g.fillText(x, W / 2, bas - (L.length - 1 - i) * p * 0.92));
    if (s.sous) {
      g.font = police(62);
      g.fillStyle = '#ffd98a';
      g.fillText(s.sous, W / 2, bas - (L.length - 1) * p * 0.92 - p * 0.8 - 8);
    }
    return cv;
  }

  /* ---------- l'atelier : des triangles, jour par jour ---------- */
  const TAILLE = 44;
  function atelier() {
    let F = new Float32Array(1 << 18),
      O = new Uint8Array(F.buffer),
      S8 = new Int8Array(F.buffer),
      n = 0;
    const b = {x: 0, y: 0, z: 0, j: 0, g: 0, c: 1, d: 0, e: 1};
    const pt = (x, y, z, N, c, lum, u, v) => {
      const i = n * 11,
        k = n * TAILLE,
        ex = x * b.e,
        ez = z * b.e;
      F[i] = b.x;
      F[i + 1] = b.y;
      F[i + 2] = b.z;
      F[i + 3] = b.j;
      F[i + 4] = ex * b.c + ez * b.d;
      F[i + 5] = y * b.e;
      F[i + 6] = -ex * b.d + ez * b.c;
      S8[k + 28] = round((N[0] * b.c + N[2] * b.d) * 127);
      S8[k + 29] = round(N[1] * 127);
      S8[k + 30] = round((-N[0] * b.d + N[2] * b.c) * 127);
      S8[k + 31] = b.g;
      O[k + 32] = min(1, c[0]) * 255;
      O[k + 33] = min(1, c[1]) * 255;
      O[k + 34] = min(1, c[2]) * 255;
      O[k + 35] = (lum || 0) * 255;
      F[i + 9] = u;
      F[i + 10] = v;
      n++;
    };
    const G = {
      poser(x, y, z, j, g, a, e) {
        b.x = x;
        b.y = y;
        b.z = z;
        b.j = j;
        b.g = g;
        b.c = cos(a || 0);
        b.d = sin(a || 0);
        b.e = e || 1;
        return G;
      },
      tri(p, q, r, c, lum) {
        if ((n + 6) * TAILLE > F.byteLength) {
          const H = new Float32Array(F.length * 2);
          H.set(F);
          F = H;
          O = new Uint8Array(F.buffer);
          S8 = new Int8Array(F.buffer);
        }
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
          v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = hypot(N[0], N[1], N[2]) || 1;
        N = N.map((w) => w / l);
        pt(p[0], p[1], p[2], N, c, lum, -999, 0);
        pt(q[0], q[1], q[2], N, c, lum, -999, 0);
        pt(r[0], r[1], r[2], N, c, lum, -999, 0);
        return G;
      },
      quad(p, q, r, s, c, lum) {
        G.tri(p, q, r, c, lum);
        return G.tri(p, r, s, c, lum);
      },
      // une façade : ses fenêtres se comptent depuis le sol, un rang par étage
      facade(x0, z0, x1, z1, y0, y1, c, u0) {
        if ((n + 6) * TAILLE > F.byteLength) {
          const H = new Float32Array(F.length * 2);
          H.set(F);
          F = H;
          O = new Uint8Array(F.buffer);
          S8 = new Int8Array(F.buffer);
        }
        const l = hypot(x1 - x0, z1 - z0),
          N = [-(z1 - z0) / l, 0, (x1 - x0) / l],
          w = round(l / 1.42) * 1.42 || 1.42,
          a = u0 || 0;
        pt(x0, y0, z0, N, c, 0, a, y0);
        pt(x1, y0, z1, N, c, 0, a + w, y0);
        pt(x1, y1, z1, N, c, 0, a + w, y1);
        pt(x0, y0, z0, N, c, 0, a, y0);
        pt(x1, y1, z1, N, c, 0, a + w, y1);
        pt(x0, y1, z0, N, c, 0, a, y1);
        return G;
      },
      bloc(x, y, z, l, h, p, c, lum) {
        // une boîte sans dessous
        const a = x - l / 2,
          d = x + l / 2,
          e = z - p / 2,
          f = z + p / 2,
          t = y + h;
        G.quad([a, y, f], [d, y, f], [d, t, f], [a, t, f], c, lum);
        G.quad([d, y, e], [a, y, e], [a, t, e], [d, t, e], c, lum);
        G.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], c, lum);
        G.quad([d, y, f], [d, y, e], [d, t, e], [d, t, f], c, lum);
        return G.quad([a, t, f], [d, t, f], [d, t, e], [a, t, e], c, lum);
      },
      corps(l, p, y0, y1, c) {
        const a = l / 2,
          d = p / 2;
        G.facade(-a, d, a, d, y0, y1, c, 0);
        G.facade(a, d, a, -d, y0, y1, c, 14.2);
        G.facade(a, -d, -a, -d, y0, y1, c, 28.4);
        return G.facade(-a, -d, -a, d, y0, y1, c, 42.6);
      },
      pignon(l, h, p, y, c, mur, long) {
        const a = l / 2,
          d = p / 2,
          t = y + h,
          o = 0.28;
        if (long) {
          G.quad([a + o, y - 0.2, d + o], [a + o, y - 0.2, -d - o], [0, t, -d - o], [0, t, d + o], c);
          G.quad([-a - o, y - 0.2, -d - o], [-a - o, y - 0.2, d + o], [0, t, d + o], [0, t, -d - o], c);
          G.tri([-a, y, d], [a, y, d], [0, t, d], mur);
          return G.tri([a, y, -d], [-a, y, -d], [0, t, -d], mur);
        }
        G.quad([-a - o, y - 0.2, d + o], [a + o, y - 0.2, d + o], [a + o, t, 0], [-a - o, t, 0], c);
        G.quad([a + o, y - 0.2, -d - o], [-a - o, y - 0.2, -d - o], [-a - o, t, 0], [a + o, t, 0], c);
        G.tri([a, y, d], [a, y, -d], [a, t, 0], mur);
        return G.tri([-a, y, -d], [-a, y, d], [-a, t, 0], mur);
      },
      fut(x, y, z, r0, r1, h, k, c, lum) {
        for (let i = 0; i < k; i++) {
          const a = (i / k) * 2 * PI,
            d = ((i + 1) / k) * 2 * PI;
          G.quad(
            [x + r0 * sin(a), y, z + r0 * cos(a)],
            [x + r0 * sin(d), y, z + r0 * cos(d)],
            [x + r1 * sin(d), y + h, z + r1 * cos(d)],
            [x + r1 * sin(a), y + h, z + r1 * cos(a)],
            c,
            lum
          );
        }
        return G;
      },
      nombre: () => n,
      donnees: () => new Uint8Array(F.buffer, 0, n * TAILLE)
    };
    return G;
  }
  const MURS_SUD = [
      [1, 0.93, 0.8],
      [0.99, 0.84, 0.62],
      [0.98, 0.78, 0.72],
      [0.8, 0.93, 0.9],
      [0.97, 0.97, 0.93],
      [0.78, 0.87, 0.96]
    ],
    MURS_NORD = [
      [0.9, 0.84, 0.74],
      [0.82, 0.73, 0.62],
      [0.93, 0.9, 0.84],
      [0.76, 0.6, 0.5],
      [0.85, 0.8, 0.76],
      [0.7, 0.66, 0.64]
    ];
  const teinte = (a, b, k) => a.map((v, i) => mix(v, b[i], k)),
    sombre = (c, k) => c.map((v) => v * k);
  function maison(G, o, sud) {
    const M = sud ? MURS_SUD : MURS_NORD,
      mur = M[floor(o.s * M.length) % M.length],
      t = teinte(TOITS[o.g], sud ? [0.86, 0.34, 0.24] : [0.46, 0.34, 0.3], 0.22),
      l = o.larg,
      q = o.prof,
      h = o.h,
      neon = TOITS[o.g];
    G.poser(o.bx, 0.6, o.bz, o.jour, o.g, 0, 1);
    if (h < 3) {
      // un kiosque : moins d'un étage
      G.bloc(0, -0.8, 0, l * 0.72, 0.8 + h * 0.66, l * 0.72, mur);
      G.bloc(-o.cote * l * 0.37, h * 0.18, 0, 0.12, h * 0.34, l * 0.46, [1, 0.8, 0.5], 0.9);
      G.quad([-l * 0.5, h * 0.66, l * 0.46], [l * 0.5, h * 0.66, l * 0.46], [l * 0.36, h, 0], [-l * 0.36, h, 0], t, 0.12);
      G.quad([l * 0.5, h * 0.66, -l * 0.46], [-l * 0.5, h * 0.66, -l * 0.46], [-l * 0.36, h, 0], [l * 0.36, h, 0], t, 0.12);
      return;
    }
    if (h < 20) {
      // une maison de quai : pignon et étages
      const r = min(2.3, h * 0.32),
        m = h - r;
      G.bloc(0, -1.2, 0, l + 0.1, 1.4, q + 0.1, sombre(mur, 0.62));
      G.corps(l, q, 0, m, mur);
      G.pignon(l, r, q, m, t, mur, o.d ? 1 : 0);
      G.bloc(0, m - 0.22, 0, l + 0.34, 0.22, q + 0.34, neon, 0.55);
      G.bloc(-o.cote * (l / 2 + 0.05), 0, 0, 0.14, 2.1, 0.95, sombre(neon, 0.8), 0.25);
      return;
    }
    if (h < 60) {
      // un immeuble : corps, couronne, édicule
      const m = h * 0.9;
      G.bloc(0, -1.2, 0, l + 0.5, 1.8, l + 0.5, sombre(mur, 0.6));
      G.corps(l, l, 0, m, mur);
      G.bloc(0, m, 0, l + 0.5, 0.9, l + 0.5, neon, 0.75);
      G.corps(l * 0.62, l * 0.62, m + 0.9, h - 0.4, sombre(mur, 0.94));
      G.bloc(0, h - 0.4, 0, l * 0.7, 0.4, l * 0.7, t, 0.4);
      G.fut(l * 0.18, h, 0, 0.12, 0.05, 5, 3, [0.7, 0.72, 0.76], 0.2);
      return;
    }
    // un gratte-ciel : trois retraits, une flèche
    const e = [
      [1, 0, 0.52],
      [0.8, 0.52, 0.8],
      [0.58, 0.8, 0.94]
    ];
    G.bloc(0, -1.2, 0, l + 1.6, 3.4, l + 1.6, sombre(mur, 0.55));
    e.forEach((k) => {
      G.corps(l * k[0], l * k[0], h * k[1], h * k[2], teinte(mur, [0.62, 0.72, 0.84], 0.42));
      G.bloc(0, h * k[2], 0, l * k[0] + 0.8, 1.3, l * k[0] + 0.8, neon, 0.95);
    });
    G.fut(0, h * 0.94, 0, l * 0.24, 0.3, h * 0.06, 6, t, 0.7);
    G.fut(0, h, 0, 0.45, 0.08, h * 0.1, 4, [0.86, 0.88, 0.92], 0.5);
  }
  function bateau(G, o) {
    // l'argent reçu : une voile de la couleur de la source, une lanterne
    const c = hex((NEO.SOURCES[o.source] || ['', '#9db6c6'])[1]),
      coque = [0.42, 0.27, 0.17],
      clair = [0.96, 0.92, 0.84],
      K = 4,
      W = (t) => 1.05 * pow(sin(PI * (0.14 + 0.74 * t)), 0.7),
      Z = (t) => 2.6 - 5.4 * t;
    G.poser(o.bx, 0, o.bz, o.jour, 5, o.a, o.e);
    for (let k = 0; k < K; k++) {
      const a = k / K,
        d = (k + 1) / K,
        h = (t) => 0.72 + 0.55 * t * t;
      [1, -1].forEach((s) => {
        G.quad(
          [W(a) * s, h(a), Z(a)],
          [W(d) * s, h(d), Z(d)],
          [W(d) * 0.4 * s, -0.4, Z(d) * 0.9],
          [W(a) * 0.4 * s, -0.4, Z(a) * 0.9],
          coque
        );
      });
      G.quad([W(a), 0.5, Z(a)], [W(d), 0.5, Z(d)], [-W(d), 0.5, Z(d)], [-W(a), 0.5, Z(a)], clair);
    }
    G.fut(0, 0.5, -0.1, 0.09, 0.05, 5.1, 3, coque);
    G.tri([0.05, 1.1, -0.25], [0.05, 5.4, -0.15], [0.75, 1.25, 2.3], c, 0.42);
    G.tri([-0.05, 1.1, -0.3], [-0.05, 4.9, -0.2], [-0.5, 1.1, -2.6], teinte(c, [1, 1, 1], 0.35), 0.36);
    G.bloc(0, 0.6, 1.5, 0.5, 0.55, 0.5, [1, 0.78, 0.42], 1);
  }
  function arbre(G, x, z, j, sud, r) {
    G.poser(x, 0.6, z, j, 6, r() * 6.28, 0.8 + r() * 0.5);
    if (sud) {
      // un palmier
      const h = 6 + r() * 3.4,
        p = (r() - 0.4) * 1.6;
      G.quad([-0.22, 0, 0.1], [0.22, 0, 0.1], [p + 0.14, h, 0.05], [p - 0.14, h, 0.05], [0.5, 0.38, 0.26]);
      G.quad([0.1, 0, 0.22], [-0.1, 0, -0.22], [p - 0.05, h, -0.14], [p + 0.05, h, 0.14], [0.44, 0.33, 0.22]);
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * 6.283 + r() * 0.5,
          c = cos(a),
          s = sin(a),
          v = [0.2 + r() * 0.08, 0.52 + r() * 0.14, 0.2],
          q = (d, y, w) => [p + c * d - s * w, h + y, s * d + c * w];
        G.quad(q(0, 0.1, 0.1), q(0, 0.1, -0.1), q(1.9, 0.55, -0.55), q(1.9, 0.55, 0.55), v);
        G.tri(q(1.9, 0.55, 0.55), q(1.9, 0.55, -0.55), q(3.6, -0.9, 0), sombre(v, 0.86));
      }
      return;
    }
    const h = 1.6 + r() * 1.2,
      R = 1.3 + r() * 0.8,
      H = 2.6 + r() * 2.4,
      v = [0.24 + r() * 0.12, 0.42 + r() * 0.12, 0.18];
    G.fut(0, 0, 0, 0.18, 0.12, h + 0.6, 3, [0.36, 0.27, 0.2]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283,
        d = ((i + 1) / 5) * 6.283,
        p = (q, k, y) => [R * k * sin(q), h + H * y, R * k * cos(q)],
        c = sombre(v, i % 2 ? 0.88 : 1);
      G.quad(p(a, 0.55, 0), p(d, 0.55, 0), p(d, 1, 0.42), p(a, 1, 0.42), c);
      G.tri(p(a, 1, 0.42), p(d, 1, 0.42), [0, h + H, 0], sombre(c, 1.16));
    }
  }
  // il enjambe le fleuve là où une époque commence : trois arches de pierre claire et quatre lanternes
  const DEMI = 24.5; // demi-longueur du tablier
  const tablier = (x) => 1.2 + 4.6 * sin((PI * (x / DEMI + 1)) / 2);
  const ARCHES = [
    [-13.4, 5.6, 5.2],
    [0, 6.6, 7.4],
    [13.4, 5.6, 5.2]
  ]; // [milieu, demi-ouverture, flèche]
  function dessous(x) {
    // le bas de la joue : la voûte, ou le pied d'une pile
    for (const a of ARCHES) {
      const q = (x - a[0]) / a[1];
      if (abs(q) < 1) return -3.4 + a[2] * sqrt(1 - q * q);
    }
    return -9;
  }
  const LANTERNES = [-20.4, -6.9, 6.9, 20.4];
  function pont(G, z, j) {
    const pierre = [1, 0.9, 0.72],
      joue = [1, 0.88, 0.7],
      voute = [0.7, 0.6, 0.48],
      coupes = [];
    G.poser(milieu(z), 0.6, z, j, 7, 0, 1);
    for (let x = -DEMI; x < DEMI; x += 1.75) coupes.push(x);
    ARCHES.forEach((a) => coupes.push(a[0] - a[1], a[0] - a[1] + 0.02, a[0] + a[1] - 0.02, a[0] + a[1]));
    coupes.push(DEMI);
    coupes.sort((p, q) => p - q);
    for (let k = 0; k < coupes.length - 1; k++) {
      const a = coupes[k],
        b = coupes[k + 1];
      if (b - a < 0.001) continue;
      const ya = tablier(a),
        yb = tablier(b),
        da = dessous(a),
        db = dessous(b);
      G.quad([a, ya, 2.5], [b, yb, 2.5], [b, yb, -2.5], [a, ya, -2.5], pierre);
      [2.6, -2.6].forEach((s) => G.quad([a, da, s], [b, db, s], [b, yb + 0.95, s], [a, ya + 0.95, s], joue));
      G.quad([a, da, 2.6], [a, da, -2.6], [b, db, -2.6], [b, db, 2.6], voute);
      G.quad([a, ya + 0.95, 2.85], [b, yb + 0.95, 2.85], [b, yb + 0.95, 2.3], [a, ya + 0.95, 2.3], pierre);
    }
    LANTERNES.forEach((x) => {
      G.fut(x, tablier(x) + 0.9, 2.6, 0.1, 0.07, 2.5, 3, [0.2, 0.22, 0.26]);
      G.bloc(x, tablier(x) + 3.4, 2.6, 0.5, 0.6, 0.5, [1, 0.8, 0.46], 1);
    });
  }

  /* ---------- le chantier : la ville se bâtit par petites tranches, l'écran ne fige jamais ---------- */
  const HALTE = 9; // jours pour sortir de terre
  function chantier(P) {
    const G = atelier(),
      DEB = new Uint32Array(P.jours + 2),
      LAMPES = [],
      ponts = {};
    const parJour = Array.from({length: P.jours}, () => []);
    let graine = 9,
      j = 0;
    const r = () => {
      graine = (graine * 1664525 + 1013904223) >>> 0;
      return graine / 4294967296;
    };
    P.L.forEach((o) => parJour[o.jour].push(o));
    P.ponts.forEach((p) => {
      ponts[p.jour] = p;
    });
    // lampe : [x, y, z, taille, r, v, b, jour, genre] ; genre 0 rue, 1 bateau, 2 feu de flèche, 3 couronne d'immeuble
    const lampe = (x, y, z, t, c, genre) => LAMPES.push([x, y, z, t, c[0], c[1], c[2], j, genre]);
    function unJour() {
      DEB[j] = G.nombre();
      const s = P.lieux[j].sud,
        z = -j * PAS;
      parJour[j].forEach((o) => {
        if (o.bateau) {
          bateau(G, o);
          lampe(o.bx, 1.3 * o.e, o.bz, 7 + 3 * o.e, [1, 0.74, 0.38], 1);
          return;
        }
        maison(G, o, s);
        if (o.h >= 20) lampe(o.bx, 0.6 + o.h * 0.92, o.bz, 15 + o.h * 0.07, TOITS[o.g], 3);
        if (o.h >= 60) lampe(o.bx, 0.6 + o.h * 1.1, o.bz, 11, [1, 0.24, 0.2], 2);
      });
      if (j % 2 === 0)
        [-1, 1].forEach((c) => {
          const rang = floor((j * PAS) / CASE);
          if (j % 10 === 0) lampe(milieu(z) + c * 22.3, 4.4, z, 6.5, [1, 0.7, 0.36], 0);
          if ((rang * 7 + (c > 0 ? 3 : 0)) % 5 === 0) arbre(G, milieu(z) + c * (23.7 + r() * 0.6), z + r() * 2, j, s, r);
          for (let k = 0; k < 9; k++)
            if (!P.prises[c + '|' + k + '|' + rang] && r() < 0.1)
              arbre(G, milieu(z) + c * (QUAI + (k + 0.5) * CASE), z - CASE / 2, j, s, r);
        });
      if (ponts[j] && j > 20) {
        pont(G, z, j);
        LANTERNES.forEach((x) => lampe(milieu(z) + x, 0.6 + tablier(x) + 3.7, z + 2.6, 9, [1, 0.8, 0.46], 0));
      }
      j++;
    }
    return {
      avancer(ms) {
        const t = performance.now();
        while (j < P.jours && performance.now() - t < ms) unJour();
        return j / P.jours;
      },
      finir() {
        while (j < P.jours) unJour();
        const n = G.nombre();
        DEB[P.jours] = DEB[P.jours + 1] = n;
        return {geo: G.donnees(), DEB, LAMPES, total: n};
      }
    };
  }

  /* ---------- la scène ---------- */
  const OMBRE = 1024;
  function creer(cv, P, bati) {
    const SC = window.SCENE,
      Q = SC.GLSL;
    bati = bati || chantier(P).finir();
    const DEB = bati.DEB,
      LAMPES = bati.LAMPES,
      total = bati.total;
    let gl,
      PR = {},
      BU = {},
      tex = {},
      fb = {},
      perdue = false,
      vie = {},
      ombres = false,
      reflets = false,
      detruite = false,
      nbEto = 0,
      geo = bati.geo;
    const sh = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('cité : ' + gl.getShaderInfoLog(q));
      return q;
    };
    function lier(nom, vs, fs, attrs) {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('cité : ' + gl.getProgramInfoLog(p));
      const u = {},
        k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < k; i++) {
        const a = gl.getActiveUniform(p, i);
        u[a.name] = gl.getUniformLocation(p, a.name);
      }
      PR[nom] = {p, u, n: attrs.length};
    }
    const tampon = (d, t) => {
      const b = gl.createBuffer();
      gl.bindBuffer(t || gl.ARRAY_BUFFER, b);
      gl.bufferData(t || gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      return b;
    };
    function texture(d, l, h, doux) {
      const t = gl.createTexture(),
        r = d ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, d || doux ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, d ? gl.LINEAR_MIPMAP_LINEAR : doux ? gl.LINEAR : gl.NEAREST);
      if (d) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    }
    function cadre(l, h, doux) {
      // une image dans laquelle on dessine
      const t = texture(null, l, h, doux),
        f = gl.createFramebuffer(),
        rb = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, l, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return {t, f, rb, l, h, ok};
    }
    // le profil d'une rive à l'autre : [distance au milieu, hauteur]
    const COUPE = [
      [0, -7.4],
      [3, -7.2],
      [6, -6.3],
      [9.5, -4.9],
      [13, -3.5],
      [16.4, -2.1],
      [19.2, -1.0],
      [RIVE - 0.2, -0.4],
      [RIVE, 0.6],
      [23, 0.6],
      [QUAI, 0.6],
      [32, 0.6],
      [42, 0.6],
      [58, 0.6],
      [84, 0.6],
      [130, 0.6],
      [180, 0.4],
      [260, 0.4],
      [380, 0.4],
      [560, 0.4],
      [820, 0.4],
      [1300, 0.4],
      [2400, 0.4]
    ];
    function sol() {
      const D = COUPE.slice(1)
          .reverse()
          .map((c) => [-c[0], c[1]])
          .concat(COUPE),
        Z = [];
      let z = 0,
        d = 9;
      while (z > -3600) {
        Z.push(z);
        z -= d;
        if (z < -420) d = min(z > -2300 ? 26 : 400, d * 1.06);
      }
      Z.slice(1).forEach((q) => Z.unshift(-q)); // devant et derrière : on peut se retourner
      const V = [],
        I = [],
        C = D.length;
      Z.forEach((q) => D.forEach((c) => V.push(c[0], c[1], q)));
      for (let a = 0; a < Z.length - 1; a++)
        for (let b = 0; b < C - 1; b++) {
          const i = a * C + b;
          I.push(i, i + 1, i + C, i + 1, i + C + 1, i + C);
        }
      return {V: new Float32Array(V), I: new Uint16Array(I)};
    }
    function init() {
      const o = {antialias: true, alpha: false, powerPreference: 'default', preserveDrawingBuffer: false};
      gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
      if (!gl || gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 5) return false;
      const A = ['aB', 'aP', 'aN', 'aC', 'aU'];
      lier('ciel', Q.VCIEL, Q.FCIEL, ['a']);
      lier('cite', VCITE, fcite(Q), A);
      lier('citeO', VCITE, Q.FPROF, A);
      lier('sol', VSOLC, fsolc(Q), ['aP']);
      lier('eau', VEAU, feau(Q), ['aP']);
      lier('eto', VETO, FETO, ['a']);
      lier('lum', Q.VLUM, Q.FLUM, ['a', 'aC']);
      lier('signe', VSIGNE, fsigne(Q), ['a']);
      lier('pluie', Q.VCIEL, Q.FPLUIE, ['a']);
      BU.plein = tampon(new Float32Array([-1, -1, 3, -1, -1, 3]));
      BU.cite = tampon(geo);
      const s = sol();
      BU.sol = tampon(s.V);
      BU.solI = tampon(s.I, gl.ELEMENT_ARRAY_BUFFER);
      BU.solN = s.I.length;
      BU.eau = tampon(new Float32Array([-3600, 0, 3600, 3600, 0, 3600, -3600, 0, -3600, 3600, 0, 3600, 3600, 0, -3600, -3600, 0, -3600]));
      BU.eto = gl.createBuffer();
      BU.lum = gl.createBuffer();
      BU.signe = tampon(couches());
      const X = window.MER.textures();
      gl.activeTexture(gl.TEXTURE0);
      tex.N = texture(X[0], 256, 256);
      gl.activeTexture(gl.TEXTURE1);
      tex.W = texture(X[1], 256, 256);
      gl.activeTexture(gl.TEXTURE2);
      fb.omb = cadre(OMBRE, OMBRE, false);
      ombres = fb.omb.ok;
      fb.ref = null;
      etoiles();
      return true;
    }
    function etoiles() {
      // le catalogue, en directions fixes ; la Terre tourne dans le programme
      const L = String(window.ETOILES || '')
          .split(';')
          .filter(Boolean)
          .map((x) => x.split(',').map(Number)),
        a = new Float32Array(L.length * 4);
      L.forEach((e, i) => {
        const ra = (e[0] / 10) * RAD,
          de = (e[1] / 10) * RAD;
        a[i * 4] = cos(de) * cos(ra);
        a[i * 4 + 1] = sin(de);
        a[i * 4 + 2] = cos(de) * sin(ra);
        a[i * 4 + 3] = round(max(0, e[2])) + min(0.98, max(0, (e[3] / 10) * 0.7));
      });
      nbEto = L.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.eto);
      gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    }
    // du ciel fixe à l'horizon de l'endroit : x vers le nord (droite), y vers le haut, −z vers l'ouest
    function tour(t, lat, lon) {
      const s = window.ASTRES.sideral(t) + lon * RAD,
        p = lat * RAD,
        cs = cos(s),
        ss = sin(s),
        cp = cos(p),
        sp = sin(p);
      // axes de l'endroit dans le repère du ciel (x, z = équateur, y = pôle)
      const haut = [cp * cs, sp, cp * ss],
        est = [-ss, 0, cs],
        nord = [-sp * cs, cp, -sp * ss];
      return new Float32Array([nord[0], haut[0], est[0], nord[1], haut[1], est[1], nord[2], haut[2], est[2]]);
    }
    const actifs = (n) => {
      for (let i = 0; i < 5; i++)
        if (i < n) gl.enableVertexAttribArray(i);
        else gl.disableVertexAttribArray(i);
    };
    function user(nom, E, VP) {
      const q = PR[nom],
        u = q.u;
      gl.useProgram(q.p);
      actifs(q.n);
      const f3 = {
          cH: E.c[0],
          cB: E.c[1],
          cS: E.c[2],
          e1: E.c[3],
          e2: E.c[4],
          cF: E.c[5],
          uSol: E.sol,
          uLun: E.lun,
          uL: E.lum,
          uD: E.dir,
          uO: E.oeil,
          amb: E.amb
        },
        f1 = {
          T: E.T,
          nuit: E.nuit,
          orage: E.orage,
          nua: E.nua,
          lune: 0,
          vent: E.vent,
          niv: E.niv,
          S: E.S,
          sud: E.sud,
          soir: E.soir,
          z0: E.z0,
          seul: E.seul,
          bru: E.bru,
          miroir: 0,
          omb: ombres && E.ombres && E.lumBas ? 1 : 0
        };
      for (const k in f3) if (u[k]) gl.uniform3fv(u[k], f3[k]);
      for (const k in f1) if (u[k]) gl.uniform1f(u[k], f1[k]);
      if (u.VP) gl.uniformMatrix4fv(u.VP, false, VP || E.VP);
      if (u.LP) gl.uniformMatrix4fv(u.LP, false, E.LP);
      if (u.N) gl.uniform1i(u.N, 0);
      if (u.W) gl.uniform1i(u.W, 1);
      if (u.OMB) gl.uniform1i(u.OMB, 2);
      if (u.REF) gl.uniform1i(u.REF, 3);
      if (u.sel) gl.uniform3fv(u.sel, E.sel);
      return u;
    }
    const lierCite = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.cite);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, TAILLE, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, TAILLE, 16);
      gl.vertexAttribPointer(2, 4, gl.BYTE, true, TAILLE, 28);
      gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, TAILLE, 32);
      gl.vertexAttribPointer(4, 2, gl.FLOAT, false, TAILLE, 36);
    };
    const tracer = (E) => {
      const a = DEB[bor(floor(E.j0), 0, P.jours)],
        b = DEB[bor(Math.ceil(min(E.j1, E.S)) + 1, 0, P.jours)];
      if (b > a) gl.drawArrays(gl.TRIANGLES, a, b - a);
    };
    function camera(E) {
      const c = E.cam,
        v = SC.regard(c.o, c.c, [sin(c.r || 0), cos(c.r || 0), 0]),
        a = E.L / E.H,
        ty = tan(c.fov / 2),
        tx = ty * a;
      E.oeil = c.o;
      E.VP = SC.mul(SC.persp(c.fov, a, 1.2, 9000, 0, 0), v.m);
      E.bX = v.r.map((x) => x * tx);
      E.bY = v.u.map((x) => x * ty);
      E.bZ = v.f;
      E.z0 = floor(c.o[2] / 9) * 9;
      // l'ombre suit ce que l'on regarde
      const R = 150,
        d = E.dir,
        f = SC.nrm([v.f[0], 0, v.f[2]]),
        q = [c.o[0] + f[0] * R * 0.92, 0, c.o[2] + f[2] * R * 0.92],
        pas = ((2 * R) / OMBRE) * 8;
      q[0] = round(q[0] / pas) * pas;
      q[2] = round(q[2] / pas) * pas;
      E.LP = SC.mul(SC.plate(R, 1, R * 7), SC.regard([q[0] + d[0] * R * 3, d[1] * R * 3, q[2] + d[2] * R * 3], q, [0, 1, 0]).m);
    }
    const projeter = (E, x, y, z) => {
      const m = E.VP,
        w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0.5) return null;
      return [
        (0.5 + (0.5 * (m[0] * x + m[4] * y + m[8] * z + m[12])) / w) * E.L,
        (0.5 - (0.5 * (m[1] * x + m[5] * y + m[9] * z + m[13])) / w) * E.H,
        w
      ];
    };
    const T4 = new Float32Array(4096 * 8);
    function lampes(E, u, miroir) {
      let n = 0;
      const z1 = -E.j1 * PAS,
        z0 = -E.j0 * PAS;
      for (const l of LAMPES) {
        if (l[7] > E.S || l[2] < z1 - 5 || l[2] > z0 + 5 || n >= 4096) continue;
        const q = bor((E.S - l[7]) / HALTE, 0, 1),
          monte = l[8] >= 2 ? 1 - pow(1 - q, 3) : 1;
        if (l[8] === 2 && q < 0.7) continue;
        const y = l[8] === 1 ? E.niv + l[1] : l[1] * monte;
        if (y < E.niv + 0.2) continue;
        const k = E.soir * (l[8] === 2 ? (sin(E.T * 2.6 + l[0]) > 0 ? 1 : 0.18) : l[8] === 1 ? 0.55 : l[8] === 3 ? 0.3 : 0.85);
        if (k < 0.02) continue;
        T4.set([l[0], miroir ? 2 * E.niv - y : y, l[2], l[3], l[4], l[5], l[6], k], n * 8);
        n++;
      }
      if (!n) return;
      gl.uniform1f(u.ech, E.Hp / (2 * tan(E.cam.fov / 2)));
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.lum);
      gl.bufferData(gl.ARRAY_BUFFER, T4.subarray(0, n * 8), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      gl.drawArrays(gl.POINTS, 0, n);
    }
    // les panneaux : on n'écrit que ceux qui sont en vue, on efface les autres
    function signes(E, miroir) {
      const proche = [];
      P.signes.forEach((s) => {
        const d = (s.z - E.cam.o[2]) * (E.cam.c[2] < E.cam.o[2] ? -1 : 1),
          vu = s.jour <= E.S && d > 6 && d < 520 && !E.sansSignes;
        if (vu) proche.push(s);
        else if (s.t && d < -40) {
          gl.deleteTexture(s.t);
          s.t = null;
        }
      });
      if (!proche.length) return;
      gl.activeTexture(gl.TEXTURE4);
      proche.forEach((s) => {
        if (s.t && s.vie === vie) return; // les images faites avant une perte de la carte graphique ne valent plus rien
        s.t = gl.createTexture();
        s.vie = vie;
        gl.bindTexture(gl.TEXTURE_2D, s.t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ecrire(s));
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
      const u = user('signe', E);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.signe);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.uniform1i(u.TX, 4);
      gl.uniform1f(u.miroir, miroir ? 1 : 0);
      gl.uniform1f(u.sens, E.cam.c[2] < E.cam.o[2] ? 1 : -1);
      const dernier = max(...P.signes.filter((s) => s.jour <= E.S).map((s) => s.jour));
      proche
        .sort((a, b) => abs(b.z - E.cam.o[2]) - abs(a.z - E.cam.o[2]))
        .forEach((s) => {
          const q = bor((E.S - s.jour) / HALTE, 0, 1),
            k = 1 - pow(1 - q, 3) + 0.4 * sin(q * PI) * (1 - q) * q,
            d = abs(s.z - E.cam.o[2]);
          gl.bindTexture(gl.TEXTURE_2D, s.t);
          gl.uniform3f(u.pos, milieu(s.z), s.y, s.z);
          gl.uniform2f(u.dim, s.l * (E.lettres || 1), (s.l * (E.lettres || 1) * LETTRES[1]) / LETTRES[0]);
          gl.uniform1f(u.k, k);
          gl.uniform1f(
            u.al,
            lisse((E.pres || [8, 30])[0], (E.pres || [8, 30])[1], d) * (E.tous || s.jour === dernier ? 1 : 1 - lisse(0, 5, E.S - dernier))
          );
          gl.drawArrays(gl.TRIANGLES, 0, NC * 6);
        });
      gl.disable(gl.BLEND);
    }
    function dessiner(E) {
      if (perdue || detruite || !gl || gl.isContextLost()) return false;
      const w = max(2, round(E.L * E.d)),
        h = max(2, round(E.H * E.d));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      E.Hp = h;
      camera(E);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex.N);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex.W);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
      let u;
      if (ombres && E.ombres && E.lumBas) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb.omb.f);
        gl.viewport(0, 0, OMBRE, OMBRE);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(1, 1, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        user('citeO', E, E.LP);
        lierCite();
        const j = E.j1;
        E.j1 = min(E.j1, E.j0 + 330 / PAS);
        tracer(E);
        E.j1 = j;
      }
      // le reflet : la même ville, à l'envers, dans une image deux fois plus petite
      reflets = false;
      if (E.reflets) {
        const rl = max(64, round(w * 0.5)),
          rh = max(64, round(h * 0.5));
        if (!fb.ref || fb.ref.l !== rl || fb.ref.h !== rh) {
          if (fb.ref) {
            gl.deleteTexture(fb.ref.t);
            gl.deleteFramebuffer(fb.ref.f);
            gl.deleteRenderbuffer(fb.ref.rb);
          }
          gl.activeTexture(gl.TEXTURE3);
          fb.ref = cadre(rl, rh, true);
        }
        if (fb.ref.ok) {
          reflets = true;
          gl.activeTexture(gl.TEXTURE3);
          gl.bindTexture(gl.TEXTURE_2D, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ref.f);
          gl.viewport(0, 0, rl, rh);
          gl.disable(gl.BLEND);
          gl.enable(gl.DEPTH_TEST);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          u = user('cite', E);
          gl.uniform1f(u.miroir, 1);
          lierCite();
          const j = E.j1;
          E.j1 = min(E.j1, E.j0 + 560 / PAS);
          tracer(E);
          signes(E, true);
          if (E.soir > 0.03) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE);
            gl.depthMask(false);
            u = user('lum', E);
            const H = E.Hp;
            E.Hp = rh;
            lampes(E, u, true);
            E.Hp = H;
            gl.depthMask(true);
            gl.disable(gl.BLEND);
          }
          E.j1 = j;
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, fb.omb.t);
      if (reflets) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, fb.ref.t);
      }
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.depthMask(false);
      u = user('ciel', E);
      gl.uniform3fv(u.bX, E.bX);
      gl.uniform3fv(u.bY, E.bY);
      gl.uniform3fv(u.bZ, E.bZ);
      if (u.phase) gl.uniform1f(u.phase, 0.5);
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.plein);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (nbEto && E.nuit > 0.03) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        u = user('eto', E);
        gl.uniform1f(u.al, E.nuit * (1 - 0.6 * E.nua * E.nua) * (1 - E.orage));
        gl.uniform1f(u.dpr, E.d);
        gl.uniformMatrix3fv(u.tour, false, tour(E.instant, E.lat, E.lon));
        gl.bindBuffer(gl.ARRAY_BUFFER, BU.eto);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, nbEto);
        gl.disable(gl.BLEND);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      user('sol', E);
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.sol);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, BU.solI);
      gl.drawElements(gl.TRIANGLES, BU.solN, gl.UNSIGNED_SHORT, 0);
      user('cite', E);
      lierCite();
      tracer(E);
      signes(E, false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      u = user('eau', E);
      gl.uniform1f(u.refl, reflets ? 1 : 0);
      gl.uniform2f(u.ecran, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.eau);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (E.soir > 0.03) {
        gl.blendFunc(gl.ONE, gl.ONE);
        u = user('lum', E);
        lampes(E, u, false);
      }
      if (E.orage > 0.05) {
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.disable(gl.DEPTH_TEST);
        u = user('pluie', E);
        gl.uniform1f(u.asp, E.L / E.H);
        gl.bindBuffer(gl.ARRAY_BUFFER, BU.plein);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      return true;
    }
    if (window.SANSGL || !init()) return null;
    cv.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      perdue = true;
    });
    cv.addEventListener('webglcontextrestored', () => {
      if (detruite) return;
      try {
        PR = {};
        BU = {};
        tex = {};
        fb = {};
        vie = {};
        perdue = !init();
      } catch (e) {
        perdue = true;
      }
    });
    return {
      dessiner,
      projeter,
      sommets: () => total,
      perdue: () => perdue || gl.isContextLost(),
      detruire() {
        detruite = true;
        geo = null;
        const x = gl.getExtension('WEBGL_lose_context');
        if (x) x.loseContext();
      }
    };
  }

  /* ---------- la lumière d'un jour ---------- */
  function etat(P) {
    return {
      T: 10,
      S: 0,
      niv: 0,
      c: null,
      sol: [0, 1, 0],
      lun: [0, -1, 0],
      nuit: 0,
      soir: 0,
      orage: 0,
      nua: 0.34,
      vent: 0.4,
      dir: [0, 1, 0],
      lum: [1, 1, 1],
      amb: [0.5, 0.5, 0.5],
      lumBas: true,
      sud: 0,
      lat: 16,
      lon: -61,
      instant: 0,
      sel: [0, 0, 0],
      seul: -1,
      cam: {o: [0, 20, 0], c: [0, 5, -100], r: 0, fov: 1},
      L: 1,
      H: 1,
      d: 1,
      j0: 0,
      j1: 0,
      ombres: true,
      reflets: true,
      solde: P.T.A[0],
      bru: 2.1e-6
    };
  }
  function eclairer(E, P, S) {
    // la lumière vraie de 18 h, au jour S (fraction admise)
    const n = P.jours - 1,
      s = bor(S, 0, n),
      i = floor(s),
      f = s - i,
      k = min(n, i + 1),
      C = P.ciel,
      e = mix(C.el[i], C.el[k], f),
      a = mix(C.az[i], C.az[k], f) * RAD,
      h = e * RAD;
    E.c = window.MER.teintes(e);
    E.sol = [sin(a) * cos(h), sin(h), -cos(a) * cos(h)];
    E.nuit = bor((-e - 1) / 11, 0, 1);
    E.soir = bor((7 - e) / 9, 0, 1);
    E.sud = mix(C.sud[i], C.sud[k], f);
    E.lat = P.lieux[i].lat;
    E.lon = P.lieux[i].lon;
    E.instant = dixHuitHeures(s + P.T.d0, E.lon);
    E.elSol = e;
    const j = lisse(-3, 12, e),
      nu = E.nuit * 0.2,
      R = E.c[2];
    E.dir = window.SCENE.nrm(e > -3 ? [E.sol[0], max(E.sol[1], 0.17), E.sol[2]] : [0.25, 1, 0.35]);
    E.lumBas = e > -2.5 && E.orage < 0.6;
    E.lum = [0, 1, 2].map((q) => R[q] * 1.15 * j * (1 - 0.7 * E.orage) + [0.44, 0.55, 0.8][q] * nu);
    E.amb = [0, 1, 2].map((q) => mix(mix(E.c[1][q], E.c[0][q], 0.42) * 0.58 + 0.07, [0.13, 0.17, 0.29][q] * 0.95, E.nuit));
    return E;
  }
  const suivre = (de, vers, dt, v) => de + (vers - de) * (1 - exp(-dt * v));

  window.CITE = {
    plan,
    renommer,
    chantier,
    creer,
    etat,
    eclairer,
    niveau,
    milieu,
    hauteur,
    suivre,
    lisse,
    lignes,
    PAS,
    CASE,
    QUAI,
    ETAGE,
    HALTE,
    GROUPES,
    COUL,
    dixHuitHeures
  };
})();
