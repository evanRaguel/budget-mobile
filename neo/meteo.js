'use strict';
/* La météo de ton argent : un ciel sur les jours qui viennent. Le temps qu'il fait, c'est la chance d'être sous zéro ce jour-là.
   Sous le ciel, la rue est à 0 € ; plus bas, c'est le sous-sol rouge. Les fils sont les suites possibles de ton compte : une par moment de ton passé qui ressemble
   à aujourd'hui, avec tes prélèvements et tes payes à leur date (moteur/prevoir.js, puis BUDGET.suites). Là où beaucoup de fils
   plongent, l'orage éclate. Le curseur « par jour » étire ou resserre les fils : le ciel change sous ton doigt.
   Rien n'est décoratif : chaque nuage est une chance calculée, chaque fil une vraie période de ta vie. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    pas = (a, b, x) => {
      const t = bor((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const court = () => (S.J1 >= 8 && S.J1 <= 14 ? S.J1 + 2 : 14); // deux semaines, ou jusqu'au lendemain de ta paye quand elle est proche

  /* ---------- le temps qu'il fait ---------- */
  const TEMPS = [
    {
      max: 0.05,
      nom: 'Grand beau',
      ico: '<circle cx="12" cy="12" r="4.400"/><path d="M12 2.800v2.400M12 18.800v2.400M2.800 12h2.400M18.800 12h2.400M5.500 5.500l1.700 1.700M16.800 16.800l1.700 1.700M18.500 5.500l-1.700 1.700M7.200 16.800l-1.700 1.700"/>',
      c: '#ffd36a'
    },
    {
      max: 0.15,
      nom: 'Éclaircies',
      ico: '<circle cx="8.600" cy="8.600" r="3.300"/><path d="M8.600 2.400v1.300M2.400 8.600h1.300M4.200 4.200l.9.900M13 4.200l-.9.900"/><path d="M9.400 19.200h7.800a3.500 3.500 0 00.400-7 4.900 4.900 0 00-9.300 1.300 2.900 2.900 0 001.100 5.700z"/>',
      c: '#ffe9ad'
    },
    {
      max: 0.35,
      nom: 'Couvert',
      ico: '<path d="M7.300 18.400h10a4 4 0 00.500-8 5.900 5.900 0 00-11.300 1.300 3.400 3.400 0 00.8 6.700z"/>',
      c: '#d4d1e1'
    },
    {
      max: 0.5, // l'orage, c'est plus d'une chance sur deux : il commence le jour où ton rythme te mène sous zéro, comme dans les alertes
      nom: 'Pluie',
      ico: '<path d="M7.300 15h10a3.900 3.900 0 00.500-7.800A5.900 5.900 0 006.500 8.500 3.300 3.300 0 007.300 15z"/><path d="M8.600 18l-.9 2.600M12.600 18l-.9 2.600M16.600 18l-.9 2.600"/>',
      c: '#8fceff'
    },
    {
      max: 2,
      nom: 'Orage',
      ico: '<path d="M7.300 14.400h10a3.900 3.900 0 00.500-7.800A5.900 5.900 0 006.500 7.900a3.300 3.300 0 00.8 6.500z"/><path d="M12.800 12.600l-2.500 4h3.300l-2.200 4.400"/>',
      c: '#ff8d78'
    }
  ];
  const niveau = (r) => TEMPS.findIndex((t) => r < t.max);

  /* ---------- l'état ---------- */
  const Z = {
    long: false,
    n: 14,
    f: 1,
    j: 0,
    lu: false,
    moment: null,
    entree: 0,
    vus: null,
    risques: null,
    visible: false,
    L: 0,
    H: 0,
    d: 1
  };
  let el = null,
    attendue = null, // le modèle dont j'attends encore la prévision : la carte montre alors un message d'attente
    S = null,
    M0 = null,
    gl = null,
    prog = null,
    tex = null,
    cv = null,
    tr = null,
    ctx = null,
    cg = null, // la toile en 3D ; tant que `gl` est vide, le ciel est peint à plat
    boucle = 0,
    dernier = 0,
    eveil = 0, // la dernière fois que quelqu'un y a touché
    eclair = {t: 0, x: 0.5, g: 0, prochain: 2.5};

  const jourDit = (t) => (t === 0 ? "aujourd'hui" : t === 1 ? 'demain' : B().fjj(S.jour(t)));
  const parJour = () => NEO.M.fdm.hab.parJour * Z.f;
  const x = (t) => ((t + 0.5) / Z.n) * Z.L;
  const quand = (px) => bor(Math.round((px / Z.L) * Z.n - 0.5), 0, Z.n - 1);

  function calculer() {
    // tout ce que l'écran montre, pour la dépense choisie
    Z.risques = [];
    for (let t = 0; t < Z.n; t++) Z.risques.push(S.risque(t, Z.f));
    let lo = 0,
      hi = 0; // l'échelle ne bouge pas quand le curseur bouge : on voit les fils monter et descendre
    for (let t = 0; t < Z.n; t++) {
      hi = Math.max(hi, S.connu[t]);
      const V = S.vie.map((l) => S.connu[t] - l[t]).sort((a, b) => a - b);
      lo = Math.min(lo, window.PREVOIR.quantile(V, 0.04));
    }
    Z.hi = Math.max(120, hi * 1.06);
    Z.lo = Math.min(-60, lo * 1.16); // les quelques suites extrêmes sortent de l'image plutôt que d'écraser les autres
  }
  const y = (v) => Z.haut + ((Z.hi - v) / (Z.hi - Z.lo)) * (Z.H - Z.haut - 6);

  /* ---------- les mots ---------- */
  function resume() {
    // « Grand beau jusqu'à samedi. Pluie dimanche… Éclaircie le 3, avec ta paye. »
    const seg = [];
    Z.risques.forEach((r, t) => {
      const n = niveau(r),
        s = seg[seg.length - 1];
      if (s && s.n === n) s.b = t;
      else seg.push({n, a: t, b: t});
    });
    const pire = Z.risques.reduce((m, r, t) => (r > Z.risques[m] ? t : m), 0),
      n0 = seg[0],
      court = (t) => {
        const d = S.jour(t);
        return t < 7 ? (B().JOURSL ? B().JOURSL[B().wd(d)] : B().fjj(d)) : 'le ' + B().fj(d);
      },
      jusque = (t) => " jusqu'" + (t === 0 ? 'à ce soir' : court(t).replace(/^(le )?/, (q, le) => (le ? 'au ' : 'à ')));
    let h = '';
    if (niveau(Z.risques[pire]) <= 1) {
      // ces jours-ci tout va bien, et plus loin ? Annoncer le beau temps sans dire l'orage qui suit, ce serait te rassurer pour rien
      let prem = -1;
      for (let t = Z.n; t <= S.T && prem < 0; t++) if (niveau(S.risque(t, Z.f)) >= 2) prem = t;
      h = TEMPS[n0.n].nom + (n0.b < Z.n - 1 ? jusque(n0.b) : prem < 0 ? ' tout du long' : jusque(Z.n - 1)) + '. ';
      if (prem < 0) h += 'Le jour le plus juste : ' + court(pire) + '.';
      else {
        // d'ici la paye qui suit : le temps le plus dur, et le premier jour où il arrive. Le jour le plus risqué, tout seul, ferait croire à un répit d'ici là
        const paye = S.payes.find((t) => t > prem),
          fin = paye == null ? S.T : paye - 1;
        let k = 0,
          d = prem;
        for (let t = prem; t <= fin; t++) {
          const n = niveau(S.risque(t, Z.f));
          if (n > k) {
            k = n;
            d = t;
          }
        }
        h += 'Après, ça se gâte : ' + TEMPS[k].nom.toLowerCase();
        if (paye != null && d === fin) h += ' ' + court(d) + ', la veille de ta paye.';
        else h += ' dès ' + court(d) + (paye != null && niveau(S.risque(fin, Z.f)) >= 2 ? ", jusqu'à ta paye." : '.');
      }
    } else {
      h = n0.n >= 2 ? TEMPS[n0.n].nom + " dès aujourd'hui." : TEMPS[n0.n].nom + jusque(n0.b) + '.';
      h += ' Le pire : ' + TEMPS[niveau(Z.risques[pire])].nom.toLowerCase() + ' ' + court(pire) + '.';
      const p = S.payes.find((t) => t > pire && t < Z.n);
      if (p != null) h += ' Ça se lève ' + court(p) + ', avec ta paye.';
    }
    return h;
  }
  function lecture() {
    const t = Z.j,
      r = Z.risques[t],
      b = S.bande(t, Z.f),
      k = niveau(r),
      T = NEO.T,
      O = (T.obl[T.auj + t] || []).filter(() => t > 0),
      nom = (o) => e(String(o.label).replace(/\s*\([^)]*\)/g, ''));
    const paye = O.find((o) => o.type === 'paye'),
      dus = O.filter((o) => o.type !== 'paye');
    return (
      '<p class="w-titre"><span class="w-ico" style="color:' +
      TEMPS[k].c +
      '">' +
      NEO.svg(TEMPS[k].ico, 30) +
      '</span><b>' +
      TEMPS[k].nom +
      '</b> <span>' +
      jourDit(t) +
      '</span></p>' +
      '<p class="w-chance">' +
      (t === 0 && NEO.M.payJour && NEO.M.fdm.reste < 0
        ? maj(B().risqueDit(NEO.M, r)) + '.</p>'
        : maj(B().chances(r)) + " d'être sous zéro.</p>") +
      '<p class="w-entre">' +
      (t === 0
        ? P(NEO.M.solde) + ' ' + B().surCompte(NEO.M) + (B().ecartBanque(NEO.M) ? '.' : ' en ce moment.')
        : 'Sans doute entre ' + P(b.lo, {rond: 1}) + ' et ' + P(b.hi, {rond: 1}) + '.') +
      (paye ? '<br>Ta paye arrive : ' + P(-paye.montant, {rond: 1}) + '.' : '') +
      (dus.length
        ? (paye ? ' Et : ' : '<br>Ce jour-là : ') +
          B().etListe(
            dus.map((o) => nom(o) + ' ' + P(o.montant)),
            2
          ) +
          '.'
        : '') +
      '</p>'
    );
  }
  const pct = (r) => (r < 0.005 ? '0' : r > 0.995 ? '99' : String(Math.round(r * 100)));
  function bande() {
    // la rangée des jours
    const pay = new Set(S.payes);
    return Z.risques
      .map((r, t) => {
        const d = S.jour(t),
          k = niveau(r),
          w = B().wd(d),
          ini = 'DLMMJVS'[w],
          n = +d.slice(8),
          voir = Z.n <= 17 || n === 1 || n % 5 === 0;
        return (
          '<button type="button" tabindex="-1" data-act="w-jour" data-t="' +
          t +
          '" class="w-j' +
          (t === Z.j ? ' on' : '') +
          (w === 0 || w === 6 ? ' we' : '') +
          (pay.has(t) ? ' paye' : '') +
          '" aria-label="' +
          jourDit(t) +
          ' : ' +
          TEMPS[k].nom +
          ', ' +
          pct(r) +
          '\u00a0%">' +
          (Z.n <= 17 ? '<small aria-hidden="true">' + ini + '</small>' : '') +
          '<b aria-hidden="true">' +
          (voir ? n : '') +
          '</b>' +
          (Z.n <= 17
            ? '<span style="color:' + TEMPS[k].c + '">' + NEO.svg(TEMPS[k].ico, 22) + '</span><u>' + pct(r) + ' %</u>'
            : '<i style="background:' + TEMPS[k].c + '"></i>') +
          '</button>'
        );
      })
      .join('');
  }
  function verdict() {
    const M = NEO.M,
      F = M.fdm,
      r = S.risqueDes(0, 0, Z.f),
      v = parJour(),
      ef = S.effort(0, 0, B().SUR),
      pres = Math.abs(Z.f - 1) < 0.012;
    const a = pres ? "Comme d'habitude, " + P(v) + ' par jour' : 'À ' + P(v) + ' par jour';
    if (F.reste < 0)
      return (
        '<b>' +
        a +
        '</b>, ' +
        B().risqueDit(M, r, 1) +
        '. ' +
        (M.payJour ? 'Attends-la avant de dépenser.' : "Même en ne dépensant rien, c'est trop juste.")
      );
    const b = B().sousZero(r, 1) + ' au moins une fois avant ' + M.payNom;
    const c =
      r <= B().SUR
        ? "C'est tenable."
        : ef == null
          ? "Même en ne dépensant rien, c'est trop juste."
          : 'Pour être tranquille : ' + P(ef * F.hab.parJour) + ' par jour, imprévus compris.';
    return '<b>' + a + '</b>, ' + b + '. ' + c;
  }

  /* ---------- le ciel (WebGL) ---------- */
  const VS = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  // la matière des nuages, calculée une fois au démarrage : des boules (Worley) creusées dans un bruit doux (Perlin), qui se raccordent aux bords
  const FN = `precision highp float; varying vec2 v;
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float pe(vec2 p,float n){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=h2(mod(i,n))*2.-1.,b=h2(mod(i+vec2(1.,0.),n))*2.-1.,c=h2(mod(i+vec2(0.,1.),n))*2.-1.,d=h2(mod(i+1.,n))*2.-1.;
  return mix(mix(dot(a,f),dot(b,f-vec2(1.,0.)),u.x),mix(dot(c,f-vec2(0.,1.)),dot(d,f-1.),u.x),u.y);}
float wo(vec2 p,float n){vec2 i=floor(p),f=fract(p);float m=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),q=g+h2(mod(i+g,n)+.5)-f;m=min(m,dot(q,q));}return 1.-sqrt(m);}
void main(){
  float s=0.,a=.5,n=4.;for(int k=0;k<5;k++){s+=a*pe(v*n,n);n*=2.;a*=.5;} s=clamp(s*1.05+.5,0.,1.);
  float w1=wo(v*5.,5.)*.62+wo(v*10.,10.)*.26+wo(v*20.,20.)*.12,w2=wo(v*14.,14.)*.6+wo(v*28.,28.)*.27+wo(v*56.,56.)*.13;
  gl_FragColor=vec4(clamp((s-(w1-1.)*.9)/(1.-(w1-1.)*.9)*.92,0.,1.),w1,w2,s);
}`;
  const FS = `precision highp float;
varying vec2 v; uniform vec2 uR; uniform float uT, uZ, uE, uEx, uS, uB; uniform sampler2D uJ, uN;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float nu(vec2 p,float y,float r){
  float c=smoothstep(.02,.50,r),n=smoothstep(.36,.80,r),bas=mix(.55,.61,c),haut=mix(.30,-.30,smoothstep(.10,.42,r));
  vec4 k=texture2D(uN,p*vec2(.80,.30)+vec2(uT*.0030,.7)); bas+=(k.g-.55)*.16;
  float env=smoothstep(haut,haut+.30,y)*(1.-smoothstep(bas-.13,bas+.02,y)); if(env<.01)return 0.;
  vec4 g=texture2D(uN,p*vec2(.34,.50)+vec2(uT*.0021,.13)),m=texture2D(uN,p*vec2(1.02,1.44)+vec2(uT*.0036,.41));
  float co=mix(.40,.97,c)*env,b=g.r*.72+m.r*.28,d=clamp((b-(1.-co))/max(co,.001)*mix(1.5,2.3,c),0.,1.);
  return clamp(d-(1.-(m.g*.55+m.b*.45))*mix(.55,.34,n)*(1.-d*.72),0.,1.);
}
void main(){
  float as=uR.x/uR.y; vec4 J=texture2D(uJ,vec2(v.x,.5)); float r=J.r,pay=J.g; vec2 p=vec2(v.x*as,v.y);
  // le bord d'un front de nuages n'est jamais droit : la chance est lue un peu de travers
  float dev=(texture2D(uN,vec2(p.x*.55+.2,p.y*.62)).a-.5)*.30+(texture2D(uN,p*1.7+.6).a-.5)*.09; vec4 K=texture2D(uJ,vec2(v.x+dev,.5)); float rn=mix(max(K.b,K.a*1.45),K.b,smoothstep(.02,.40,v.y/uZ)),rl=J.b;
  float zz=uZ,y=v.y/uZ;
  float gris=smoothstep(.08,.42,rl),noir=smoothstep(.34,.78,rl); vec3 col;
  vec3 h0=mix(vec3(.035,.215,.545),vec3(.26,.36,.47),gris),h1=mix(vec3(.60,.86,.955),vec3(.60,.67,.73),gris);
  h0=mix(h0,vec3(.040,.058,.098),noir);h1=mix(h1,vec3(.185,.235,.31),noir);
  vec3 ciel=mix(h0,h1,pow(clamp(y,0.,1.),1.25));
  vec2 so=vec2(uS,.17*uZ+.02); float ds=length((v-so)*vec2(as,1.)),clair=1.-smoothstep(.03,.34,texture2D(uJ,vec2(uS,.5)).b);
  ciel+=clair*(vec3(1.,.90,.66)*exp(-ds*6.2)*.62+vec3(1.,.97,.90)*exp(-ds*ds*900.)*.9+vec3(1.,.98,.93)*(1.-smoothstep(.029,.036,ds)));
  // l'or de la paye : le ciel s'ouvre et la lumière descend
  float ang=v.x*as-.42*(uZ-v.y)*0.; float ray=pay*(1.-noir*.6)*(.30+.90*texture2D(uN,vec2(ang*1.1+(v.y)*.16+uT*.004,.37)).a)*smoothstep(-.1,.55,y);
  ciel=mix(ciel,vec3(1.,.80,.44),clamp(ray*.46,0.,.62));
  if(v.y<zz){
    vec4 ci=texture2D(uN,vec2(p.x*.16+uT*.0012,p.y*.95+p.x*.10)); ciel+=vec3(.95,.98,1.)*smoothstep(.52,.86,ci.a)*(1.-gris)*(1.-smoothstep(.05,.62,y))*.20;
    float d=nu(p,y,rn);
    if(d>.004){
      vec2 l=normalize(vec2((so.x-v.x)*as*.75,-.62)); float o=0.; for(int k=1;k<=4;k++){vec2 q=p+l*float(k)*.021; o+=nu(q,q.y/uZ,rn);}
      float g=smoothstep(.06,.40,rn),n=smoothstep(.34,.76,rn),bo=texture2D(uN,p*vec2(.86,1.18)+vec2(uT*.0030,.22)).g; float lu=clamp(exp(-o*mix(.60,.40,n))*(1.-.40*smoothstep(.12,.60,y)*g)+(bo-.52)*mix(.35,.85,n)*(1.-.55*smoothstep(.25,.6,y)),0.,1.);
      vec3 om=mix(mix(vec3(.52,.64,.78),vec3(.33,.39,.47),g),vec3(.060,.078,.118),n),cl=mix(mix(vec3(1.05,1.03,.99),vec3(.86,.89,.92),g),vec3(.43,.485,.565),n);
      vec3 nc=mix(om,cl,lu); nc+=vec3(1.,.66,.26)*pay*.42*lu; float li=exp(-abs(v.x-uEx)*as*3.6); nc+=vec3(.60,.70,1.)*uE*li*(.25+.95*lu);
      ciel=mix(ciel,nc,smoothstep(0.,.34,d));
    }
    // la pluie, là où le risque passe un tiers
    float pl=smoothstep(.30,.58,r)*smoothstep(.50,.66,y); if(pl>.01){
      vec2 q=v*uR+vec2(v.y*uR.y*.16,0.); float s=0.;
      for(int k=0;k<3;k++){float w=2.2+float(k)*1.7,cc=floor(q.x/w),a=h(vec2(cc,float(k)*7.1+1.)),t=fract(q.y/(54.+46.*a)-uT*(1.7+a*.9)+a*9.); s+=smoothstep(.74,1.,t)*step(.42,a)*(1.-abs(fract(q.x/w)-.5)*2.)*(1.-float(k)*.22);}
      float voile=texture2D(uN,vec2(p.x*.9+p.y*.14+uT*.012,p.y*.10)).a; ciel=mix(ciel,vec3(.30,.37,.46),pl*(.16+.34*voile)*(1.-noir*.35)); ciel+=vec3(.55,.66,.78)*pl*s*.24;
    }
    if(uE>.01){float q=y,w=(texture2D(uN,vec2(q*.23,uB*.37)).a-.5)*.34+(texture2D(uN,vec2(q*1.1,uB*.71)).a-.5)*.10,dx=abs(v.x-uEx-w/as)*uR.x,tr=smoothstep(.46,.56,q); ciel+=uE*tr*(vec3(1.)*exp(-dx*1.1)+vec3(.45,.55,1.)*exp(-dx*.10)*.38);}
    // la ville au ras de la rue : deux rangées d'immeubles, leurs fenêtres s'allument quand le ciel noircit
    for(int k=0;k<2;k++){
      float fk=float(k),bw=mix(.052,.071,fk),cel=floor(p.x/bw+fk*.37),hh=mix(.085,.040,fk)+mix(.075,.050,fk)*h(vec2(cel,3.+fk)),fx=fract(p.x/bw+fk*.37),ht=(uZ-v.y)*uR.y;
      if(v.y>uZ-hh&&fx>.05&&fx<.95){
        vec3 mu=mix(mix(vec3(.45,.47,.68),vec3(.27,.26,.46),fk),vec3(.075,.068,.155),max(gris*.55,noir))*(.86+.22*h(vec2(cel,9.+fk)));
        vec2 fe=vec2(fx*bw*uR.y/5.5,ht/6.5),ci=floor(fe),q=fract(fe);
        float on=step(.30,q.x)*step(q.x,.74)*step(.28,q.y)*step(q.y,.76),al=step(.52,h(ci+vec2(cel*7.,fk*13.)));
        mu+=on*mix(vec3(.10,.11,.14),vec3(1.,.74,.40)*(.25+.65*max(noir,gris*.6)),al)*mix(.6,1.,fk);
        ciel=mix(ciel,mu,mix(.80,1.,fk));
      }
    }
    col=ciel;
  } else {
    // la rue, puis ce qu'il y a dessous : le sous-sol, un trait par niveau
    float q=(v.y-zz)/(1.-uZ),pr=(v.y-zz)*uR.y; vec3 ru=mix(vec3(.27,.25,.43),vec3(.115,.105,.205),noir);
    col=mix(vec3(.36,.115,.19),vec3(.115,.045,.115),pow(clamp(q,0.,1.),.6)); col+=vec3(.16,.05,.06)*smoothstep(1.3,.2,abs(fract((pr-9.)/15.)*15.-14.))*(1.-q*.7);
    col=mix(ru,col,smoothstep(8.5,9.5,pr)); col+=vec3(.95,.78,.45)*step(.45,fract(v.x*uR.x/15.))*smoothstep(1.1,.3,abs(pr-4.5))*.7;
    col+=vec3(1.,.70,.28)*pay*exp(-pr*.07)*.28; col+=vec3(.5,.6,1.)*uE*exp(-abs(v.x-uEx)*as*2.6)*exp(-pr*.10)*.4;
  }
  gl_FragColor=vec4(clamp(col,0.,1.)+(h(v*uR+uT)-.5)*.012,1.);
}`;
  const TN = 512;
  // La scène en 3D : préparée hors de l'écran, étape par étape et jamais sous un doigt ; prête, elle se pose sur le ciel peint à plat.
  // Les deux programmes se compilent de leur côté : la page ne demande où ils en sont qu'une fois qu'ils ont fini.
  function* monter3D() {
    const c = document.createElement('canvas'),
      g = c.getContext('webgl', {alpha: false, antialias: false, depth: false, stencil: false});
    if (!g) return;
    yield;
    const pr = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT);
    if (!pr || pr.precision < 23) return;
    const PR = programmes(g);
    yield 60;
    const suite = g.getExtension('KHR_parallel_shader_compile');
    if (suite) for (let k = 0; k < 40 && !PR.every((x) => g.getProgramParameter(x.p, suite.COMPLETION_STATUS_KHR)); k++) yield 50;
    yield* matiere(g, PR);
    yield;
    cg = c;
    gl = g;
    mesurer();
    peindre(performance.now());
    c.className = 'w-3d';
    c.setAttribute('aria-hidden', 'true');
    c.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      if (gl === g) gl = null; // le ciel à plat reprend sa place dessous
      c.hidden = true;
      peindre(performance.now());
    });
    c.addEventListener('webglcontextrestored', () => {
      c.remove();
      lancer3D();
    });
    cv.after(c);
    yield;
    c.classList.add('on');
    veiller();
  }
  function lancer3D() {
    const n = el;
    cg = gl = null;
    if (!window.SANSGL) NEO.parEtapes(monter3D(), () => el === n && n.isConnected, 'ciel de la météo');
  }
  function programmes(gl) {
    const co = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      return q;
    };
    return [FN, FS].map((fs) => {
      const p = gl.createProgram(),
        s = [co(gl.VERTEX_SHADER, VS), co(gl.FRAGMENT_SHADER, fs)];
      s.forEach((q) => gl.attachShader(p, q));
      gl.bindAttribLocation(p, 0, 'a');
      gl.linkProgram(p);
      return {p, s};
    });
  }
  function* matiere(gl, PR) {
    const lier = (x, U) => {
      if (!gl.getProgramParameter(x.p, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error('météo : ' + (gl.getProgramInfoLog(x.p) || x.s.map((q) => gl.getShaderInfoLog(q)).join(' ')));
      const o = {p: x.p};
      U.forEach((u) => {
        o[u] = gl.getUniformLocation(x.p, u);
      });
      return o;
    };
    const q = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // la matière des nuages, une fois pour toutes
    const mat = gl.createTexture(),
      fb = gl.createFramebuffer(),
      pn = lier(PR[0], []);
    gl.bindTexture(gl.TEXTURE_2D, mat);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TN, TN, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mat, 0);
    gl.viewport(0, 0, TN, TN);
    gl.useProgram(pn.p);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteProgram(pn.p);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    yield;
    prog = lier(PR[1], ['uR', 'uT', 'uZ', 'uE', 'uEx', 'uS', 'uB', 'uJ', 'uN']);
    gl.useProgram(prog.p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, mat);
    gl.uniform1i(prog.uN, 1);
    gl.uniform1i(prog.uJ, 0);
    gl.activeTexture(gl.TEXTURE0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((w) => gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE));
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((w) => gl.texParameteri(gl.TEXTURE_2D, w, gl.LINEAR));
  }
  // ce que le ciel lit, colonne par colonne : la chance du jour (r), la paye (g), et la même chance adoucie sur les jours voisins, pour les nuages (b)
  const LT = 128,
    donnees = new Uint8Array(LT * 4),
    net = new Float32Array(LT);
  function profil(k) {
    // k : avancée de l'entrée (0 à 1)
    const V = Z.vus,
      pay = S.payes.filter((p) => p < Z.n),
      sig = Z.n > 20 ? 0.8 : 0.62;
    for (let i = 0; i < LT; i++) {
      const t = ((i + 0.5) / LT) * Z.n - 0.5,
        a = bor(Math.floor(t), 0, Z.n - 1),
        b = Math.min(Z.n - 1, a + 1);
      net[i] = V[a] + (V[b] - V[a]) * pas(0.15, 0.85, bor(t - a, 0, 1));
    }
    for (let i = 0; i < LT; i++) {
      const t = ((i + 0.5) / LT) * Z.n - 0.5,
        vu = k >= 1 ? 1 : pas(i / LT - 0.2, i / LT + 0.02, k * 1.22);
      let g = 0,
        s = 0,
        w = 0,
        s2 = 0,
        w2 = 0;
      pay.forEach((p) => {
        g = Math.max(g, Math.exp(-Math.pow((t - p - 0.25) / (Z.n > 20 ? 1.5 : 0.95), 2)));
      });
      const R = Math.ceil((5 * sig * LT) / Z.n);
      for (let q = -R; q <= R; q++) {
        const j = bor(i + q, 0, LT - 1),
          dj = ((q / LT) * Z.n) / sig,
          a = Math.exp(-0.5 * dj * dj),
          b = Math.exp((-0.5 * dj * dj) / 5.3);
        s += net[j] * a;
        w += a;
        s2 += net[j] * b;
        w2 += b;
      }
      donnees[i * 4] = Math.round(255 * bor(net[i] * vu, 0, 1));
      donnees[i * 4 + 1] = Math.round(255 * g * vu);
      donnees[i * 4 + 2] = Math.round(255 * bor((s / w) * vu, 0, 1));
      donnees[i * 4 + 3] = Math.round(255 * bor((s2 / w2) * vu, 0, 1));
    }
  }
  const pret = () => Z.L > 0 && Z.H > 0 && Z.hi > Z.lo; // rien à peindre tant que la scène n'a ni taille ni échelle
  function peindre(ms) {
    // une image du ciel
    if (!pret() || !Z.vus || Z.vus.length !== Z.n) return;
    profil(Z.entree);
    // le soleil se tient dans le plus beau morceau de ciel, à droite des montants de l'échelle
    let so = 0.3,
      mn = 9;
    for (let i = 4; i < LT - 4; i++) {
      const v = donnees[i * 4 + 2] / 255 + Math.abs(i / LT - 0.3) * 0.16;
      if (v < mn) {
        mn = v;
        so = (i + 0.5) / LT;
      }
    }
    Z.but = so;
    Z.so = Z.so == null ? so : Z.so + (so - Z.so) * 0.1;
    const s = bor(Z.so, 0.08, 0.92);
    if (!gl) {
      secours(s);
      return;
    }
    if (gl.isContextLost()) return;
    const w = cg.width,
      hh = cg.height;
    gl.viewport(0, 0, w, hh);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, LT, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, donnees);
    gl.uniform2f(prog.uR, Z.L, Z.H);
    gl.uniform1f(prog.uT, NEO.reduit ? 12 : (ms / 1000) % 3600);
    gl.uniform1f(prog.uZ, y(0) / Z.H);
    gl.uniform1f(prog.uE, eclair.g);
    gl.uniform1f(prog.uEx, eclair.x);
    gl.uniform1f(prog.uB, eclair.b || 0);
    gl.uniform1f(prog.uS, s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function secours(s) {
    // sans 3D : le même ciel, peint à plat
    const c = cv.getContext('2d');
    if (!c) return;
    const w = cv.width,
      hh = cv.height,
      z = (y(0) / Z.H) * hh,
      mel = (a, b, k) => a.map((q, i) => Math.round(q + (b[i] - q) * k)),
      rgb = (q) => 'rgb(' + q.join() + ')';
    const nb = Math.min(LT, Math.ceil(w / 3));
    for (let i = 0; i < nb; i++) {
      const p = Math.floor(((i + 0.5) / nb) * LT) * 4,
        r = (donnees[p] * 0.45 + donnees[p + 2] * 0.55) / 255,
        g = pas(0.1, 0.44, r),
        n = pas(0.36, 0.8, r),
        h0 = mel(mel([14, 72, 156], [78, 104, 128], g), [13, 18, 28], n),
        h1 = mel(mel([142, 212, 242], [154, 174, 190], g), [52, 66, 86], n),
        gr = c.createLinearGradient(0, 0, 0, z);
      gr.addColorStop(0, rgb(h0));
      gr.addColorStop(1, rgb(h1));
      c.fillStyle = gr;
      c.fillRect(Math.floor((i / nb) * w), 0, Math.ceil(w / nb) + 1, z);
    }
    const so = c.createRadialGradient(s * w, z * 0.22, 0, s * w, z * 0.22, w * 0.22);
    so.addColorStop(0, 'rgba(255,240,200,.95)');
    so.addColorStop(0.13, 'rgba(255,236,180,.75)');
    so.addColorStop(1, 'rgba(255,230,170,0)');
    c.fillStyle = so;
    c.fillRect(0, 0, w, z);
    for (let i = 0; i < 46; i++) {
      const f = (i * 0.618034) % 1,
        r = donnees[Math.floor(f * LT) * 4] / 255;
      if (r < 0.03 + (i % 5) * 0.02) continue;
      const n = pas(0.36, 0.8, r),
        q = mel([238, 243, 248], [66, 78, 98], n),
        R = w * (0.05 + 0.05 * r) * (0.7 + ((i * 0.37) % 1) * 0.6),
        cy = z * (0.12 + 0.42 * ((i * 0.271) % 1));
      const g = c.createRadialGradient(f * w, cy, 0, f * w, cy, R);
      g.addColorStop(0, 'rgba(' + q.join() + ',' + (0.35 + 0.4 * r) + ')');
      g.addColorStop(1, 'rgba(' + q.join() + ',0)');
      c.fillStyle = g;
      c.fillRect(f * w - R, cy - R, 2 * R, 2 * R);
    }
    // la ville au ras de la rue, la rue, et le sous-sol rouge
    for (let i = 0, a = 0; a < w; i++) {
      const l = w * (0.035 + 0.02 * ((i * 0.381) % 1)),
        t = z * (0.07 + 0.09 * ((i * 0.618) % 1));
      c.fillStyle = i % 2 ? '#3b3566' : '#4a4279';
      c.fillRect(a, z - t, l - 1, t);
      a += l;
    }
    const m = c.createLinearGradient(0, z, 0, hh);
    m.addColorStop(0, '#5a1f33');
    m.addColorStop(1, '#1f0c20');
    c.fillStyle = m;
    c.fillRect(0, z, w, hh - z);
    c.fillStyle = '#3b355f';
    c.fillRect(0, z, w, (9 * hh) / Z.H);
  }

  /* ---------- les fils, l'échelle, le curseur ---------- */
  function tracer() {
    if (!ctx || !pret()) return;
    const c = ctx,
      d = Z.d,
      L = Z.L,
      Hh = Z.H,
      f = Z.f,
      n = Z.n,
      bout = Z.entree * (n - 1),
      T = S.connu;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, L, Hh);
    const zero = y(0),
      montre = !NEO.pref.discret;
    c.lineJoin = 'round';
    // l'échelle
    c.font = '600 14px Instrument, system-ui, sans-serif';
    c.textBaseline = 'middle';
    const pasE = [50, 100, 200, 500, 1000, 2000].find((q) => (Z.hi - Z.lo) / q <= 5) || 5000;
    for (let v = Math.ceil(Z.lo / pasE) * pasE; v <= Z.hi; v += pasE) {
      const yy = y(v);
      if (v && (yy < Z.haut + 6 || yy > Hh - 10 || Math.abs(yy - zero) < 18)) continue;
      c.fillStyle = v ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.75)';
      c.fillRect(0, yy - (v ? 0.5 : 0.75), L, v ? 1 : 1.5);
    }
    // les fils : clairs au-dessus de zéro, corail dessous
    // d'un jour à l'autre, la vie courante coule ; un prélèvement ou une paye fait une marche, à minuit
    const demi = L / n / 2,
      m2 = Math.min(3, demi * 0.35);
    const trace = (V, stop) => {
      const z = Math.min(n - 1, Math.floor(stop));
      c.moveTo(x(0), y(V(0)));
      for (let t = 1; t <= z; t++) {
        const av = V(t - 1),
          ap = V(t),
          dT = T[t] - T[t - 1];
        if (Math.abs(dT) > 0.5) {
          const vm = (av + ap - dT) / 2;
          c.lineTo(x(t) - demi - m2, y(vm));
          c.lineTo(x(t) - demi + m2, y(vm + dT));
        }
        c.lineTo(x(t), y(ap));
      }
    };
    const chemin = (q, stop) => {
      const v = S.vie[q];
      trace((t) => T[t] - f * v[t], stop);
    };
    const passe = (haut) => {
      c.save();
      c.beginPath();
      if (haut) c.rect(0, 0, L, zero);
      else c.rect(0, zero, L, Hh - zero);
      c.clip();
      c.beginPath();
      for (let q = 0; q < S.n; q++) chemin(q, bout);
      c.strokeStyle = haut ? 'rgba(255,255,255,.24)' : 'rgba(255,128,104,.42)';
      c.lineWidth = 1.05;
      c.stroke();
      c.restore();
    };
    passe(true);
    passe(false);
    // le milieu
    const mi = [];
    for (let t = 0; t < n; t++) mi.push(S.bande(t, f).me);
    const ligne = (V, coul, ep) => {
      c.beginPath();
      trace((t) => V[t], bout);
      c.strokeStyle = coul;
      c.lineWidth = ep;
      c.stroke();
    };
    ligne(mi, 'rgba(11,10,28,.55)', 5.5);
    ligne(mi, '#fff', 2.6);
    if (Z.moment != null) {
      const v = S.vie[Z.moment],
        V = [];
      for (let t = 0; t < n; t++) V.push(T[t] - f * v[t]);
      ligne(V, 'rgba(11,10,28,.6)', 6);
      ligne(V, '#ffd36a', 3);
    }
    // le jour lu
    const jx = x(Z.j),
      b = S.bande(Z.j, f);
    if (Z.entree >= 1) {
      c.fillStyle = 'rgba(255,255,255,.9)';
      c.fillRect(jx - 0.75, 0, 1.5, Hh);
      c.fillStyle = 'rgba(255,255,255,.95)';
      if (Z.j) {
        c.fillRect(jx - 7, y(b.hi) - 1, 14, 2);
        c.fillRect(jx - 7, y(b.lo) - 1, 14, 2);
      }
      c.beginPath();
      c.arc(jx, y(b.me), 6.5, 0, 7);
      c.fillStyle = '#fff';
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = b.me < 0 ? '#ff8d78' : '#726ab5';
      c.stroke();
    }
    // les nombres, par-dessus tout
    c.textAlign = 'left';
    const dire = (s, px, py) => {
      c.lineWidth = 3.5;
      c.strokeStyle = 'rgba(8,7,18,.72)';
      c.strokeText(s, px, py);
      c.fillStyle = '#fff';
      c.fillText(s, px, py);
    };
    for (let v = Math.ceil(Z.lo / pasE) * pasE; v <= Z.hi; v += pasE) {
      const yy = y(v);
      if (v && (yy < Z.haut + 6 || yy > Hh - 10 || Math.abs(yy - zero) < 18)) continue;
      const s = v ? (montre ? B().eur0(v) : '•••') : '0 €',
        w = c.measureText(s).width,
        gauche = jx > L * 0.5;
      dire(s, gauche ? 8 : L - w - 8, yy - 9);
    }
  }
  function points() {
    // chaque point est un moment de ta vie, posé là où il te laisserait la veille de la paye
    const z = $('w-points');
    if (!z) return;
    const t = Math.max(0, S.J1 - 1),
      L = z.clientWidth || 320,
      V = S.vie.map((l, q) => ({q, v: S.connu[t] - Z.f * l[t]})).sort((a, b) => a.v - b.v),
      lo = Math.min(V[0].v, -20),
      hi = Math.max(V[V.length - 1].v, 20),
      px = (v) => 9 + ((v - lo) / (hi - lo)) * (L - 18),
      D = 9.4,
      col = [];
    V.forEach((p) => {
      p.x = px(p.v);
      let k = 0;
      while (col[k] != null && p.x - col[k] < D) k++;
      col[k] = p.x;
      p.k = k;
    });
    const h = Math.max(5, Math.max(...V.map((p) => p.k)) + 1) * D + 6,
      zx = px(0),
      nb = V.filter((p) => p.v < 0).length;
    z.innerHTML =
      '<svg width="' +
      L +
      '" height="' +
      (h + 24) +
      '" viewBox="0 0 ' +
      L +
      ' ' +
      (h + 24) +
      '" role="img" aria-label="' +
      nb +
      ' moments sur ' +
      S.n +
      ' finissent sous zéro">' +
      '<rect x="0" y="0" width="' +
      zx.toFixed(1) +
      '" height="' +
      h +
      '" fill="rgba(255,141,120,.09)"/>' +
      V.map(
        (p) =>
          '<circle cx="' +
          p.x.toFixed(1) +
          '" cy="' +
          (h - 6 - p.k * D).toFixed(1) +
          '" r="4.100" fill="' +
          (p.v < 0 ? '#ff8d78' : '#46f0d2') +
          '"' +
          (p.q === Z.moment ? ' stroke="#ffd36a" stroke-width="3"' : '') +
          '/>'
      ).join('') +
      '<line x1="' +
      zx.toFixed(1) +
      '" x2="' +
      zx.toFixed(1) +
      '" y1="0" y2="' +
      h +
      '" stroke="#fff" stroke-width="1.500"/><text x="' +
      bor(zx, 16, L - 16).toFixed(1) +
      '" y="' +
      (h + 17) +
      '" text-anchor="middle" fill="#f5f3fa" font-size="14" font-weight="650">0 €</text>' +
      (zx > 74 ? '<text x="2" y="' + (h + 17) + '" fill="#cecadc" font-size="14" class="n-m">' + B().eur0(lo) + '</text>' : '') +
      (L - zx > 74
        ? '<text x="' +
          (L - 2) +
          '" y="' +
          (h + 17) +
          '" text-anchor="end" fill="#cecadc" font-size="14" class="n-m">' +
          B().eur0(hi) +
          '</text>'
        : '') +
      '</svg>';
    z._V = V;
    z._h = h;
    z._D = D;
    $('w-compte').innerHTML = '<b>' + nb + '</b> sur ' + S.n + ' finissent sous zéro la veille de ta paye.';
  }
  function momentHTML() {
    const q = Z.moment;
    if (q == null) return '<p class="n-note">Touche un point pour voir de quel moment de ta vie il vient.</p>';
    const p = NEO.M.prev,
      u = p.jumeaux[q],
      d = p.date(u),
      t = Math.max(0, S.J1 - 1),
      fin = S.connu[t] - Z.f * S.vie[q][t],
      b = B(),
      k = p.depuis[u],
      vrai = p.brut[q][S.J];
    return (
      '<p class="w-moment"><b>Après le ' +
      b.fj(d) +
      ' ' +
      d.slice(0, 4) +
      '</b> : ' +
      (k === 0 ? "de l'argent venait d'arriver" : 'ton dernier argent datait de ' + b.plural(k, 'jour')) +
      '. Les ' +
      S.J +
      " jours suivants t'ont coûté " +
      P(vrai, {rond: 1}) +
      " en plus des prélèvements. Recalée sur tes habitudes d'aujourd'hui, cette suite te laisse " +
      P(fin, {rond: 1}) +
      ' la veille de ta paye.</p><div class="d-boutons"><button type="button" class="d-bt" data-act="w-ops">Voir ces jours-là</button></div>'
    );
  }

  /* ---------- l'écran ---------- */
  const note = () => {
    const r = NEO.M.prev.bilan(NEO.M.fdm.jours);
    return r && r.n ? Math.round(r.part * 100) : null;
  };
  function rendre(n) {
    // la fourchette se règle en rejouant trois ans : la carte garde son dernier dessin, ou sa place, le temps que ce soit fait
    if (NEO.M.prev && !NEO.M.prev.prete()) {
      attendue = NEO.M;
      return el === n && n._pret
        ? undefined
        : NEO.attente('La météo de ton argent', 'Je rejoue tes trois ans pour régler ma prévision.', 760);
    }
    attendue = null;
    S = B().suites(NEO.M);
    if (!S) {
      n._pret = false; // la carte se remontera entière au prochain dessin
      return NEO.bloc(
        'La météo de ton argent',
        '',
        NEO.M.aveugle
          ? NEO.sansSolde('Je ne peux pas la prévoir.')
          : '<p class="n-note">Il me faut environ six mois de relevés pour prévoir.</p>'
      );
    }
    if (el !== n || !n._pret) {
      el = n;
      n._pret = true;
      ctx = null;
      n.innerHTML =
        '<div class="n-carte w-carte"><header><h2>La météo de ton argent</h2><p class="w-phrase" id="w-phrase"></p></header><div class="w-col w-c1"><div class="w-scene" id="w-scene" tabindex="0" role="slider" aria-label="Jour de la prévision" aria-valuemin="0"><canvas id="w-ciel" aria-hidden="true"></canvas><canvas id="w-fils" aria-hidden="true"></canvas></div>' +
        '<div class="w-jours" id="w-jours"></div><div class="w-duree" role="group" aria-label="Durée"><button type="button" data-act="w-duree" data-n="0" id="w-d0"></button><button type="button" data-act="w-duree" data-n="1">45 jours</button></div><p class="n-note w-pied" id="w-pied"></p></div>' +
        '<div class="w-col w-c2"><div class="w-lu" id="w-lu" aria-live="polite"></div><div class="w-regle"><h3>Et si tu dépensais autrement ?</h3><p class="w-verdict" id="w-verdict"></p><div class="w-curseur"><input type="range" id="w-f" min="0" max="200" step="1" aria-label="Dépense par jour"><i id="w-m1" class="w-m"></i></div><div class="d-pre w-pre" id="w-pre"></div></div>' +
        '<div class="w-moments"><h3>Chaque point est un moment de ta vie</h3><p class="n-note"><span id="w-compte"></span></p><div class="w-points" id="w-points"></div><div id="w-moment"></div></div></div></div>';
      cv = $('w-ciel');
      tr = $('w-fils');
      ctx = tr.getContext('2d');
      lancer3D();
      gestes();
      if ('IntersectionObserver' in window)
        new IntersectionObserver(
          (L) => {
            Z.visible = L[L.length - 1].isIntersecting;
            veiller();
          },
          {rootMargin: '40px'}
        ).observe($('w-scene'));
      else Z.visible = true;
      if ('ResizeObserver' in window)
        new ResizeObserver(() => {
          const z = $('w-scene');
          if (!z || (z.clientWidth === Z.L && z.clientHeight === Z.H)) return; // le premier appel ne dit rien de nouveau
          mesurer();
          tracer();
          points();
          peindre(performance.now());
        }).observe($('w-scene'));
    }
    if (M0 !== NEO.M) {
      M0 = NEO.M;
      Z.moment = null;
      Z.n = Z.long ? S.T + 1 : court();
      Z.vus = null;
      if (!Z.lu) Z.j = -1;
    }
    $('w-d0').textContent = court() + ' jours';
    mesurer();
    tout();
    peindre(performance.now()); // le ciel est là tout de suite, même si la page glisse encore
    veiller();
  }
  function mesurer() {
    const z = $('w-scene');
    if (!z || !z.clientWidth || !z.clientHeight) return;
    Z.L = z.clientWidth;
    Z.H = z.clientHeight;
    Z.d = Math.min(devicePixelRatio || 1, 2);
    Z.haut = 16;
    [
      [cv, 1],
      [cg, Math.min(devicePixelRatio || 1, 1.25)]
    ].forEach(([c, k]) => {
      const w = Math.round(Z.L * k),
        h = Math.round(Z.H * k);
      if (!c || (c.width === w && c.height === h)) return;
      c.width = w;
      c.height = h;
    });
    const w2 = Math.round(Z.L * Z.d),
      h2 = Math.round(Z.H * Z.d);
    if (tr.width !== w2 || tr.height !== h2) {
      tr.width = w2;
      tr.height = h2;
    }
  }
  function tout(sansMots) {
    calculer();
    if (Z.j < 0 || Z.j >= Z.n) {
      Z.j = 0;
      Z.risques.forEach((r, t) => {
        if (r > Z.risques[Z.j] + 1e-9) Z.j = t;
      });
    } // on ouvre sur le jour le plus risqué
    if (!Z.vus || Z.vus.length !== Z.n) Z.vus = Z.risques.slice();
    if (NEO.reduit) {
      Z.entree = 1;
      Z.vus = Z.risques.slice();
    }
    const M = NEO.M,
      F = M.fdm,
      h = F.hab.parJour,
      ef = S.effort(0, 0, B().SUR),
      fi = $('w-f'),
      i = Math.round(Z.f * 100);
    if (+fi.value !== i) fi.value = i;
    fi.setAttribute('aria-valuetext', B().eur(parJour()) + ' par jour');
    fi.style.setProperty('--k', i / 2 + '%');
    $('w-verdict').innerHTML = verdict();
    $('w-jours').className = 'w-jours' + (Z.n > 17 ? ' long' : '');
    $('w-jours').innerHTML = bande();
    $('w-jours').style.setProperty('--n', Z.n);
    const C = [["Comme d'habitude", 1, h]];
    if (ef != null && ef < 1) C.push(['Tranquille', ef, ef * h]);
    if (F.parJour > 0 && F.parJour < h * 2) C.push(['Ta limite', F.parJour / h, F.parJour]);
    C.push(['Rien du tout', 0, 0]);
    $('w-pre').innerHTML = C.map(
      (q) =>
        '<button type="button" class="d-mod' +
        (Math.abs(Z.f - q[1]) < 0.012 ? ' on' : '') +
        '" data-act="w-f" data-f="' +
        q[1] +
        '">' +
        q[0] +
        ' · ' +
        P(q[2]) +
        '</button>'
    ).join('');
    const m1 = $('w-m1');
    m1.hidden = !(F.parJour > 0 && F.parJour < h * 2);
    m1.style.left = bor((F.parJour / h) * 50, 0, 100) + '%';
    document.querySelectorAll('.w-duree button').forEach((q) => {
      const on = (q.dataset.n === '1') === Z.long;
      q.classList.toggle('on', on);
      q.setAttribute('aria-pressed', String(on));
    });
    if (!sansMots) {
      $('w-phrase').innerHTML = resume();
      const p = note();
      $('w-pied').innerHTML =
        'Les nuages viennent de ' +
        B().plural(S.n, 'moment') +
        " de ton passé qui ressemblent à aujourd'hui, recalés sur tes 60 derniers jours, imprévus compris." +
        (p
          ? ' Refaite chaque jour de tes 3 dernières années, cette prévision avait raison ' +
            p +
            ' fois sur 100. <button type="button" class="n-lien" data-act="note">Voir la note de cette prévision</button>'
          : '');
      $('w-moment').innerHTML = momentHTML();
    }
    lire();
    tracer();
    points();
  }
  function lire() {
    $('w-lu').innerHTML = lecture();
    const z = $('w-scene');
    z.setAttribute('aria-valuemax', Z.n - 1);
    z.setAttribute('aria-valuenow', Z.j);
    z.setAttribute('aria-valuetext', $('w-lu').textContent);
    document.querySelectorAll('#w-jours .w-j').forEach((q, t) => q.classList.toggle('on', t === Z.j));
  }
  function choisir(t) {
    t = bor(t, 0, Z.n - 1);
    if (t === Z.j) return;
    Z.j = t;
    Z.lu = true;
    lire();
    tracer();
    veiller();
  }
  function gestes() {
    const z = $('w-scene');
    let bas = null;
    const ou = (ev) => quand(ev.clientX - z.getBoundingClientRect().left);
    z.addEventListener('pointerdown', (ev) => {
      bas = {x: ev.clientX, y: ev.clientY};
      choisir(ou(ev));
    });
    z.addEventListener('pointermove', (ev) => {
      if (bas || ev.pointerType === 'mouse') choisir(ou(ev));
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) =>
      z.addEventListener(t, () => {
        bas = null;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const k = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 7, PageDown: -7, Home: -99, End: 99}[ev.key];
      if (!k) return;
      ev.preventDefault();
      ev.stopPropagation();
      choisir(Z.j + k);
    });
    $('w-f').addEventListener('input', (ev) => {
      Z.f = +ev.target.value / 100;
      if (Math.abs(Z.f - 1) < 0.021) Z.f = 1;
      tout(true);
      veiller();
    });
    $('w-f').addEventListener('change', () => tout());
    $('w-points').addEventListener('click', (ev) => {
      const p = $('w-points'),
        r = p.getBoundingClientRect(),
        px = ev.clientX - r.left,
        py = ev.clientY - r.top;
      let m = null,
        d = 900;
      (p._V || []).forEach((v) => {
        const q = Math.hypot(v.x - px, p._h - 6 - v.k * p._D - py);
        if (q < d) {
          d = q;
          m = v;
        }
      });
      if (!m || d > 60) return;
      Z.moment = Z.moment === m.q ? null : m.q;
      $('w-moment').innerHTML = momentHTML();
      points();
      tracer();
    });
  }

  /* ---------- la vie du ciel : 30 images par seconde, seulement quand on le regarde ---------- */
  function veiller() {
    eveil = performance.now();
    if (!boucle && Z.visible && NEO.espace === 'maintenant' && !document.hidden && Z.L) {
      dernier = 0;
      boucle = requestAnimationFrame(image);
    }
  }
  function image(ms) {
    boucle = 0;
    if (!Z.visible || document.hidden || NEO.espace !== 'maintenant' || !el || !el.isConnected) return;
    if (NEO.enDefil()) {
      dernier = 0;
      boucle = requestAnimationFrame(image);
      return;
    }
    const dt = dernier ? Math.min(0.1, (ms - dernier) / 1000) : 0.016;
    if (dernier && ms - dernier < 30) {
      boucle = requestAnimationFrame(image);
      return;
    }
    dernier = ms;
    let bouge = false,
      change = !!gl; // peint à plat, le ciel ne se refait que quand il change
    if (Z.entree < 1) {
      Z.entree = NEO.reduit ? 1 : Math.min(1, Z.entree + dt / 1.7);
      bouge = true;
    }
    if (Z.vus && Z.risques)
      for (let t = 0; t < Z.n; t++) {
        const d = Z.risques[t] - Z.vus[t];
        if (Math.abs(d) > 0.002) {
          Z.vus[t] += d * Math.min(1, dt * 7);
          change = true;
        } else Z.vus[t] = Z.risques[t];
      }
    // un éclair de temps en temps, là où l'orage commence, jamais plus d'un toutes les 4 secondes
    eclair.t += dt;
    if (eclair.g > 0.01) eclair.g *= Math.exp(-dt * 5.5);
    else eclair.g = 0;
    if (!NEO.reduit && eclair.t > eclair.prochain && Z.entree >= 1) {
      const L = Z.risques.map((r, t) => (r >= TEMPS[3].max ? t : -1)).filter((t) => t >= 0);
      eclair.t = 0;
      eclair.prochain = 4 + Math.random() * 5;
      if (L.length) {
        eclair.g = 1;
        eclair.x = (L[Math.floor(Math.random() * L.length)] + 0.2 + Math.random() * 0.6) / Z.n;
        eclair.b = Math.random() * 90;
      }
    }
    if (bouge || change || Math.abs(Z.but - Z.so) > 0.002) peindre(ms);
    if (bouge) tracer();
    if (NEO.reduit && !bouge && Z.fige) return;
    if (!bouge && !eclair.g && performance.now() - eveil > 20000) return; // personne ne le touche : le ciel garde sa dernière image
    Z.fige = true;
    boucle = requestAnimationFrame(image);
  }
  document.addEventListener('visibilitychange', veiller);

  Object.assign(NEO.ACTES, {
    'w-jour': (b) => choisir(+b.dataset.t),
    'w-duree': (b) => {
      const l = b.dataset.n === '1';
      if (l === Z.long) return;
      Z.long = l;
      Z.n = l ? S.T + 1 : court();
      Z.lu = false;
      Z.j = -1;
      Z.vus = null;
      Z.entree = NEO.reduit ? 1 : 0;
      Z.fige = false;
      tout();
      veiller();
    },
    'w-f': (b) => {
      Z.f = +b.dataset.f;
      Z.fige = false;
      tout();
      veiller();
    },
    'w-ops': () => {
      const p = NEO.M.prev,
        u = p.jumeaux[Z.moment],
        a = p.date(u + 1),
        z = p.date(u + S.J);
      NEO.feuilleOps(
        NEO.base(NEO.M).L.filter((o) => o.date >= a && o.date <= z),
        'Après le ' + B().fj(p.date(u)) + ' ' + p.date(u).slice(0, 4)
      );
    },
    meteo: () => {
      NEO.fermer(() => {
        if (NEO.espace !== 'maintenant') NEO.aller('maintenant');
        NEO.sommaire.aller('meteo');
      });
    }
  });
  NEO.module('maintenant', {id: 'meteo', ordre: 8, large: true, haut: 760, rendre});
  NEO.meteo = {
    etat: Z,
    reprendre: () => {
      if (!attendue || attendue !== NEO.M || !NEO.M.prev.prete()) return;
      attendue = null;
      NEO.salir('maintenant', 'meteo');
    },
    TEMPS,
    niveau,
    peindre: (ms) => {
      profil(1);
      peindre(ms);
    },
    regler: (f) => {
      Z.f = f;
      tout();
      veiller();
    },
    choisir,
    moment: (q) => {
      Z.moment = q;
      tout();
    },
    get S() {
      return S;
    }
  };
})();
