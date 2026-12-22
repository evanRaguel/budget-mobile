'use strict';
/* Le transmetteur d'ordres : un cadran de navire en laiton, sculpté point par point par la puce graphique (champ de distances, WebGL 1, sans bibliothèque).
   TELEGRAPHE.creer(canvas, cadran) puis t.dessiner(E). Rien ne tourne en boucle : une image quand le levier bouge, puis quelques passes de lissage à l'arrêt. */
(function () {
  const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
varying vec2 v;uniform vec2 uR,uJ;uniform vec3 uO,uF,uD,uH,uV,uL,uLc,uC;uniform float ang,nuit,foc;uniform sampler2D C;
float hh(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float cyl(vec3 p,float r,float h,float e){vec2 d=vec2(length(p.xy)-r,abs(p.z)-h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float boite(vec3 p,vec3 b,float e){vec3 d=abs(p)-b+e;return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.))-e;}
float tore(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
float mi(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
// matières : 1 laiton, 2 émail, 3 bois, 4 laiton sombre du pied
vec2 M(vec3 p){
 vec2 r=vec2(cyl(p-vec3(0.,0.,-.17),.985,.17,.05),1.);
 float t=min(tore(p-vec3(0.,0.,.0),.955,.078),tore(p-vec3(0.,0.,.035),.872,.020));if(t<r.x)r=vec2(t,1.);
 float e=cyl(p-vec3(0.,0.,-.02),.868,.024,.002);if(e<r.x)r=vec2(e,2.);
 float a=atan(p.y,p.x),s=6.283185/12.;float k=(floor(a/s)+.5)*s;vec2 b=vec2(cos(k),sin(k))*.955;float g=length(vec3(p.xy-b,(p.z-.072)*1.5))-.030;if(g<r.x)r=vec2(g,1.);
 // le pied
 vec3 q=p-vec3(0.,0.,-.17);float y=q.y;float R=mix(.20,.40,(1.-smoothstep(-2.1,-1.05,y)));float pi=max(length(q.xz)-R,max(y+.94,-y-2.6));vec2 an=vec2(length(q.xz)-.235,y+1.10);pi=mi(pi,length(an)-.045,.03);if(pi*.8<r.x)r=vec2(pi*.8,4.);
 // le levier : moyeu, bras ajouré, poignée de bois
 vec3 l=p;l.xy=rot(p.xy,ang);
 float m=min(cyl(l-vec3(0.,0.,.09),.165,.09,.03),length(l-vec3(0.,0.,.11))-.142);
 float br=boite(l-vec3(0.,.665,.155),vec3(mix(.040,.024,smoothstep(.1,1.2,l.y)),.665,.020),.012);
 float o=tore(l-vec3(0.,.632,.135),.146,.019);br=max(br,-(length(l.xy-vec2(0.,.632))-.136));m=min(m,min(br,o));
 vec3 h=l-vec3(0.,1.36,.155);float f=cyl(h.xzy-vec3(0.,0.,-.02),.072,.045,.02);f=min(f,cyl(h.xzy-vec3(0.,0.,.335),.066,.022,.018));m=min(m,f);if(m<r.x)r=vec2(m,1.);
 float w=clamp(h.y,.05,.29);float bo=(length(h-vec3(0.,w,0.))-(.060+.026*sin((w-.03)*11.)))*.85;if(bo<r.x)r=vec2(bo,3.);
 return r;}
vec3 N(vec3 p){vec2 e=vec2(.0011,0.);return normalize(vec3(M(p+e.xyy).x-M(p-e.xyy).x,M(p+e.yxy).x-M(p-e.yxy).x,M(p+e.yyx).x-M(p-e.yyx).x));}
float omb(vec3 p,vec3 d){float r=1.,t=.02;for(int i=0;i<16;i++){float h=M(p+d*t).x;r=min(r,9.*h/t);t+=clamp(h,.018,.14);if(r<.02||t>1.9)break;}return clamp(r,0.,1.);}
float occ(vec3 p,vec3 n){float o=0.,s=1.;for(int i=1;i<5;i++){float d=.035*float(i);o+=(d-M(p+n*d).x)*s;s*=.72;}return clamp(1.-3.4*o,0.,1.);}
// ce que le métal voit : le ciel du moment, l'horizon, la mer, une fenêtre et la lampe
vec3 env(vec3 d,float fl){
 float y=d.y;vec3 bas=mix(vec3(.030,.014,.006),uV*.10+vec3(.045,.022,.010),smoothstep(-.8,-.04,y));vec3 c=mix(bas,uV,smoothstep(-.07-fl,.05+fl,y));c=mix(c,uH,smoothstep(.05,.75,y));
 c+=uV*.55*exp(-abs(y-.03)*(9.-6.*fl))*(1.-.65*nuit);
 vec3 f=normalize(vec3(-.62,.50,.60));vec2 q=vec2(dot(d,normalize(cross(vec3(0.,1.,0.),f))),d.y-f.y);float w=step(0.,dot(d,f))*(1.-smoothstep(.26-fl*.1,.34+fl*.3,abs(q.x)))*(1.-smoothstep(.28-fl*.1,.36+fl*.3,abs(q.y)));w*=1.-.8*(1.-smoothstep(.012,.03+fl*.1,abs(q.x)));c+=uLc*w*(1.45-.95*nuit);
 c+=uLc*.45*(1.-smoothstep(.0,.12+fl*.2,abs(d.x-.78)))*smoothstep(-.5,.3,y)*(1.-.7*nuit);
 float s=max(dot(d,uL),0.);c+=uLc*(pow(s,mix(420.,40.,min(1.,fl*4.)))*mix(9.,1.5,min(1.,fl*4.)));return c;}
vec3 laiton(vec3 p,vec3 n,vec3 d,float so,float oc,vec3 F0,float ru){
 float g=hh(floor(p*190.))*.5+hh(floor(p*61.))*.5;vec3 r=reflect(d,normalize(n+(g-.5)*.035*ru));float fr=pow(1.-max(dot(-d,n),0.),5.);vec3 F=F0+(1.-F0)*fr;
 vec3 net=env(r,.04),flou=env(normalize(mix(r,n,.32)),.32);vec3 c=mix(net,flou,.26+.20*ru*g)*F;float nl=max(dot(n,uL),0.);c+=F0*uLc*nl*so*.26;c*=mix(.30,1.,oc);return c;}
void main(){
 vec2 u=(v*uR+uJ)/min(uR.x,uR.y)*foc;vec3 d=normalize(uF+u.x*uD+u.y*cross(uD,uF));
 gl_FragColor=vec4(0.);float b=dot(uO-uC,d),c2=dot(uO-uC,uO-uC)-3.6;float di=b*b-c2;if(di<0.)return;
 float t=max(0.,-b-sqrt(di)),fin=-b+sqrt(di);vec2 h;bool ok=false;for(int i=0;i<84;i++){h=M(uO+d*t);if(h.x<.0009){ok=true;break;}t+=h.x*.93;if(t>fin)break;}if(!ok)return;
 vec3 p=uO+d*t,n=N(p);float oc=occ(p,n),so=max(dot(n,uL),0.)>0.?omb(p+n*.004,uL):0.;vec3 c;
 vec3 amb=mix(uH*.26+uV*.40+uLc*vec3(.30,.25,.18),vec3(.10,.085,.085)+uLc*.10,nuit);
 if(h.y<1.5)c=laiton(p,n,d,so,oc,vec3(1.,.66,.245),1.);
 else if(h.y<2.5){vec4 k=texture2D(C,p.xy/1.76+.5);vec3 al=k.rgb*k.rgb;float nl=max(dot(n,uL),0.);c=al*(amb*(.42+.5*oc)+uLc*nl*(.22+.78*so)*(1.02-.25*nuit));float fr=.035+.6*pow(1.-max(dot(-d,n),0.),5.);c+=env(reflect(d,n),.08)*fr*.55;}
 else if(h.y<3.5){vec3 l=p;l.xy=rot(p.xy,ang);float ve=.5+.5*sin(l.x*60.+sin(l.y*21.)*2.4+l.z*44.);vec3 al=mix(vec3(.115,.035,.016),vec3(.235,.080,.032),ve);float nl=max(dot(n,uL),0.);c=al*(amb*oc+uLc*nl*so*1.1);float fr=.045+.75*pow(1.-max(dot(-d,n),0.),5.);c+=env(reflect(d,n),.10)*fr*mix(.4,1.,oc);}
 else c=laiton(p,n,d,so,oc,vec3(.80,.52,.23),1.4)*mix(1.,.55,(1.-smoothstep(-1.9,-1.,p.y)));
 c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.05));
 float al=smoothstep(-1.86,-1.22,p.y);gl_FragColor=vec4(c*al,al);}
`;
  const nrm = (v) => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    },
    crx = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const FOC = 0.325,
    CENTRE = [0, 0.1, 0],
    HALTON = [
      [0, 0],
      [0.5, -0.33],
      [-0.5, 0.33],
      [0.25, 0.78],
      [-0.25, -0.78],
      [0.75, 0.11],
      [-0.75, -0.11],
      [0.12, -0.56]
    ];

  // la caméra tourne un peu avec le doigt : le métal vit
  function camera(E) {
    const y = -0.13 + 0.1 * (E.px || 0),
      x = 0.1 + 0.1 * (E.py || 0),
      r = 5.35,
      O = [CENTRE[0] + r * Math.sin(y) * Math.cos(x), CENTRE[1] + r * Math.sin(x), CENTRE[2] + r * Math.cos(y) * Math.cos(x)],
      F = nrm(sub(CENTRE, O)),
      D = nrm(crx(F, [0, 1, 0]));
    return {O, F, D, H: crx(D, F)};
  }
  function creer(cv, cadran) {
    let gl,
      P,
      U,
      tC,
      perdue = false,
      lent = false;
    function init() {
      const o = {alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: 'default'};
      gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
      if (!gl) return false;
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      if (!hp || hp.precision < 23) return false;
      const sh = (t, s) => {
        const q = gl.createShader(t);
        gl.shaderSource(q, s);
        gl.compileShader(q);
        if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost())
          throw new Error('transmetteur : ' + gl.getShaderInfoLog(q));
        return q;
      };
      P = gl.createProgram();
      gl.attachShader(P, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS));
      gl.bindAttribLocation(P, 0, 'a');
      gl.linkProgram(P);
      if (!gl.getProgramParameter(P, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('transmetteur : ' + gl.getProgramInfoLog(P));
      gl.useProgram(P);
      U = {};
      ['uR', 'uJ', 'uO', 'uF', 'uD', 'uH', 'uV', 'uL', 'uLc', 'uC', 'ang', 'nuit', 'foc', 'C'].forEach((k) => {
        U[k] = gl.getUniformLocation(P, k);
      });
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      tC = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tC);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      face(cadran);
      return true;
    }
    function face(c) {
      cadran = c;
      if (!gl || gl.isContextLost()) return;
      gl.bindTexture(gl.TEXTURE_2D, tC);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((w) => gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE));
      const x = gl.getExtension('EXT_texture_filter_anisotropic');
      if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    if (window.SANSGL || !init()) return null;
    cv.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      perdue = true;
    });
    cv.addEventListener('webglcontextrestored', () => {
      try {
        perdue = !init();
      } catch (e) {
        perdue = true;
      }
      if (!perdue && T.revenu) T.revenu();
    });
    // passe 0 : l'image ; passes suivantes : la même, décalée d'une fraction de pixel et mélangée, pour des bords nets
    function dessiner(E, passe) {
      if (perdue || gl.isContextLost()) return false;
      const k = passe || 0,
        W = cv.width,
        H = cv.height,
        c = camera(E),
        h = E.teintes,
        v3 = (u, a) => gl.uniform3f(U[u], a[0], a[1], a[2]);
      gl.viewport(0, 0, W, H);
      if (k) {
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, 1 / (k + 1));
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      } else gl.disable(gl.BLEND);
      gl.uniform2f(U.uR, W, H);
      const j = HALTON[k % HALTON.length];
      gl.uniform2f(U.uJ, j[0], j[1]);
      v3('uO', c.O);
      v3('uF', c.F);
      v3('uD', c.D);
      v3('uC', CENTRE);
      v3('uH', h[0]);
      v3('uV', h[1]);
      v3('uL', nrm(E.lumiere));
      v3('uLc', E.lampe);
      gl.uniform1f(U.ang, E.angle);
      gl.uniform1f(U.nuit, E.nuit);
      gl.uniform1f(U.foc, FOC);
      gl.uniform1i(U.C, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }
    const T = {
      dessiner,
      face,
      camera,
      perdue: () => perdue,
      PASSES: 6,
      lire: () => {
        const p = new Uint8Array(4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      },
      viser: (E, x, y) => viser(E, x, y, cv.clientWidth, cv.clientHeight)
    };
    return T;
  }
  // du doigt au cadran : le point du plan du levier sous l'écran (x, y en pixels depuis le coin)
  function viser(E, x, y, W, H) {
    const c = camera(E),
      m = Math.min(W, H),
      a = ((2 * x - W) / m) * FOC,
      b = ((H - 2 * y) / m) * FOC,
      d = nrm([0, 1, 2].map((i) => c.F[i] + a * c.D[i] + b * c.H[i])),
      t = (0.155 - c.O[2]) / d[2];
    return [c.O[0] + d[0] * t, c.O[1] + d[1] * t];
  }
  function projeter(E, p, W, H) {
    const c = camera(E),
      q = sub(p, c.O),
      z = q[0] * c.F[0] + q[1] * c.F[1] + q[2] * c.F[2],
      m = Math.min(W, H),
      k = m / 2 / FOC / z;
    return [W / 2 + k * (q[0] * c.D[0] + q[1] * c.D[1] + q[2] * c.D[2]), H / 2 - k * (q[0] * c.H[0] + q[1] * c.H[1] + q[2] * c.H[2])];
  }
  window.TELEGRAPHE = {creer, viser, projeter, camera, FOC};
})();
