// Le ciel : un seul dessin calculé par la carte graphique (nuages, étoiles, comète, lune).
// Renvoie null si la carte graphique n'est pas disponible : la page garde alors son fond uni.
export function creerCiel(c) {
    const gl = c.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    const fs = `precision highp float;
uniform vec2 R;uniform float T,H,F,G;uniform vec3 C,M;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+7.1));}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 m2=mat2(1.6,1.2,-1.2,1.6);
float f3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*no(p);p=m2*p;a*=.5;}return s;}
float f5(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*no(p);p=m2*p;a*=.5;}return s;}
float etoiles(vec2 p,float k,float d){vec2 g=p*k,i=floor(g),f=fract(g)-.5;vec2 r=h2(i);if(r.x>d)return 0.;vec2 o=(h2(i+3.7)-.5)*.7;float b=pow(r.y,7.)*1.4+.12;float l=length(f-o)*R.y/k;return b*exp(-l*l*1.5/(.35+b))*(.8+.2*sin(T*1.7+r.y*60.));}
// cratères : creux ombré + bord éclairé, renvoie une pente
vec3 crateres(vec2 p,float k){vec2 g=p*k,i=floor(g),f=fract(g);vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 r=h2(i+o);float rad=.14+.34*r.x*r.x;vec2 d=o+.2+.6*r-f;float l=length(d);if(l<rad*1.5){float u=l/rad;float pe=smoothstep(.55,.9,u)*(1.-smoothstep(1.,1.45,u))*(u<1.?-1.:.7)*1.0;s.xy+=normalize(d+1e-4)*pe;s.z+=(1.-smoothstep(.5,1.,u))*.5;}}return s;}
// visage : yeux en lame et rictus, en unités de rayon lunaire
float dents(float x){return abs(fract(x*7.4+.16*sin(x*11.))-.5)*2.;}
vec2 visage(vec2 q){float w=(f3(q*7.)-.45)*.07;q+=w;vec2 e=vec2(abs(q.x),q.y);
 vec2 a=e-vec2(.40,.22);a=mat2(.90,-.436,.436,.90)*a;float ha=.115*(1.-pow(abs(a.x)/.27,1.7));float oe=min(ha-a.y*.9,a.y*1.5+ha*.45);if(abs(a.x)>.27)oe=-.1;
 float bas=-.66+.92*q.x*q.x,haut=-.25+.36*q.x*q.x;float d=dents(q.x);float t=q.y;
 float ouv=min(haut-t,t-bas);float cr=haut-(haut-bas)*(.04+.50*d);float cb=bas+(haut-bas)*.36*(1.-dents(q.x+.02));
 float bo=min(ouv,max(min(cr-t,t-cb)+.0,-.05));if(abs(q.x)>.86)bo=-.1;
 return vec2(max(oe,bo),step(bo,oe));}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*R)/R.y;float asp=R.x/R.y;vec2 q=vec2(p.x,p.y+H);
 float y=p.y+.5+H*.35;
 vec3 col=mix(vec3(.105,.095,.135),vec3(.032,.048,.092),smoothstep(0.,.55,y));col=mix(col,vec3(.012,.019,.042),smoothstep(.45,1.25,y));
 // nuages
 vec2 s=q*vec2(1.15,2.1)+vec2(T*.006,0.);vec2 w=vec2(f3(s*1.4+3.),f3(s*1.4+9.2));float n=f5(s*1.5+w*1.7+vec2(T*.008,0.));float n2=f5(s*1.5+w*1.7+vec2(T*.008,0.)+vec2(.05,.07));
 float nu=smoothstep(.40,.78,n+.10*(1.-y));float lum=clamp((n-n2)*4.5+.35,0.,1.);
 // étoiles
 float et=etoiles(q,30.,.20)+etoiles(q+9.,64.,.24)*.6;float voie=exp(-pow((q.y-.35*q.x-.18+.2*w.x)*3.2,2.));
 col+=voie*vec3(.030,.036,.060)*(.4+n);
 col+=et*mix(vec3(1.,.86,.66),vec3(.72,.84,1.),h1(floor(q*34.)))*(1.-nu*.92)*(.7+voie*.6);
 // éclairages
 vec2 dc=p-C.xy;float lc=length(dc);vec2 dm=p-M.xy;float lm=length(dm);float r=M.z;
 vec3 ncol=mix(vec3(.030,.040,.070),vec3(.125,.130,.180),lum);
 ncol+=vec3(.50,.29,.13)*exp(-max(y,0.)*4.2)*(.25+lum)*.62;
 ncol+=vec3(.85,.58,.28)*exp(-lc*3.4/max(C.z,.2))*(.12+lum)*.62*min(C.z,1.);
 ncol+=vec3(.22,.62,.26)*exp(-max(lm-r,0.)*3.6/(r*2.+.12))*(.12+lum)*(.30+1.2*r);
 col=mix(col,ncol,nu*.86);
 col+=vec3(.34,.19,.09)*exp(-max(y,0.)*7.)*.42;
 // comète à deux queues
 if(C.z>.02){float z=C.z;vec2 u=dc/z;
  vec2 d1=normalize(vec2(.90,.44)),d2=normalize(vec2(.985,.17));
  float a=dot(u,d1),b=dot(u,vec2(-d1.y,d1.x));b-=.20*a*a;float wd=.010+.125*max(a,0.);
  float st=.45+.9*f3(vec2(b/wd*2.6+4.,a*2.2-T*.10));float q1=step(0.,a)*exp(-b*b/(wd*wd))*exp(-a*1.9)*st;
  float a2=dot(u,d2),b2=dot(u,vec2(-d2.y,d2.x));float wi=.006+.030*max(a2,0.);b2+=.010*sin(a2*17.-T*.7)*a2;
  float s2=.4+1.*f3(vec2(b2/wi*2.+1.,a2*5.-T*.35));float q2=step(0.,a2)*exp(-b2*b2/(wi*wi))*exp(-a2*1.5)*s2;
  float l=length(u);float vo=1.-nu*.42;
  col+=vo*(q1*mix(vec3(1.,.80,.46),vec3(.86,.38,.13),clamp(a*1.5,0.,1.))*1.15+q2*vec3(.50,.73,1.)*.95);
  col+=vec3(1.,.90,.70)*(.0011/(l*l+.0008))*vo+vec3(1.,.66,.30)*exp(-l*13.)*.38;
 }
 // Morrslieb
 col+=vec3(.20,.62,.24)*exp(-max(lm-r,0.)/(r*.55+.01))*.34*(1.-nu*.3);
 if(lm<r*1.01){vec2 k=dm/r;float zz=sqrt(max(1.-dot(k,k),0.));vec3 N=vec3(k,zz);vec2 g=k/(1.+zz)*1.55+vec2(.4,.2);
  vec3 cr=crateres(g,2.6)+crateres(g+3.1,5.5)*.75+crateres(g+8.,12.)*.5;float al=f5(g*3.2+w.x*.0);float al2=f5(g*3.2+vec2(.03,.04));
  N=normalize(N+vec3(-cr.xy*.55+(al-al2)*5.,0.)*.8);vec3 L=normalize(vec3(.62,.50,.62));float di=max(dot(N,L),0.);
  float mer=smoothstep(.42,.62,f3(g*1.3+2.));
  vec3 base=mix(vec3(.50,.66,.36),vec3(.17,.31,.17),mer*.75)*(.55+.75*al)*(1.-cr.z*.35);
  vec3 lu=base*(di*1.25+.035)+vec3(.10,.30,.12)*pow(1.-zz,3.)*.8;
  if(F>.01){vec2 v=visage(k);float in_=smoothstep(-.004,.014,v.x),bo=exp(-abs(v.x)*24.);float fl=.88+.12*sin(T*1.3+k.x*3.);
   float feu=f3(k*7.+vec2(0.,-T*.22));vec3 lave=mix(vec3(.10,.42,.10),vec3(.80,1.,.46),smoothstep(.25,.72,feu+v.x*3.2));
   lu*=mix(1.,.45,F*exp(-abs(v.x)*9.)*(1.-in_));
   lu=mix(lu,lave*fl,in_*F);lu+=vec3(.26,.62,.18)*bo*(1.-in_)*F*.55*fl;}
  float ed=smoothstep(1.01,1.-2.5/(r*R.y),lm/r);col=mix(col,lu,ed*(1.-nu*.35*(1.-F)));}
 col*=1.-.32*dot(p/vec2(asp,1.),p/vec2(asp,1.))*2.;
 col+=(h1(gl_FragCoord.xy+fract(T))-.5)*.014;
 gl_FragColor=vec4(pow(max(col,0.),vec3(.88)),1.);}`;
    const sh = (t, s) => {
        const o = gl.createShader(t);
        gl.shaderSource(o, s);
        gl.compileShader(o);
        return o;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        c.hidden = true;
        return null;
    }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(pr, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n),
        u = { R: U('R'), T: U('T'), H: U('H'), F: U('F'), C: U('C'), M: U('M') };
    let ech = window.innerWidth < 768 ? 0.75 : 1,
        perdu = false;
    c.addEventListener('webglcontextlost', () => {
        perdu = true;
        c.hidden = true;
    });
    const taille = () => {
        const k = Math.min(window.devicePixelRatio || 1, 1.25) * ech;
        c.width = Math.round(window.innerWidth * k);
        c.height = Math.round(window.innerHeight * k);
        gl.viewport(0, 0, c.width, c.height);
    };
    window.addEventListener('resize', taille);
    taille();
    return {
        rendre(t, e) {
            if (perdu) return false;
            const a = window.innerWidth / window.innerHeight;
            gl.uniform2f(u.R, c.width, c.height);
            gl.uniform1f(u.T, t);
            gl.uniform1f(u.H, e.h);
            gl.uniform1f(u.F, e.f);
            gl.uniform3f(u.C, e.cx * a, e.cy, e.cz);
            gl.uniform3f(u.M, e.mx * a, e.my, e.mr);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        alleger() {
            if (ech > 0.45) {
                ech *= 0.75;
                taille();
            }
        },
    };
}
