/** Trechos em cada fio: mais trechos, curva mais suave. */
export const SEGMENTOS = 4;

const RUIDO = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;

export const VS_FIO = `#version 300 es
precision highp float;
layout(location=0) in vec2 raiz; layout(location=1) in vec3 r;
uniform vec2 uTela,uPonteiro,uVel,uCoroa,uLuz; uniform float uMax,uLargura,uFrente; uniform sampler2D uMapa;
out float vT; out float vLuz; out float vR; ${RUIDO}
void main(){
  float c=texture(uMapa,raiz/uTela).r;
  c*=1.-smoothstep(uFrente-.16,uFrente,raiz.y/uTela.y-sin(raiz.x/uTela.x*5.+1.)*.018);
  if(c<.012){gl_Position=vec4(2.,2.,0.,1.);return;}
  float t=float(gl_VertexID/2)/${SEGMENTOS}.; float lado=float(gl_VertexID%2)*2.-1.;
  float L=c*uMax*(.72+.56*r.x);
  // Direção: espiral em volta da coroa, caindo para baixo longe dela
  vec2 d=raiz-uCoroa; float dist=length(d)/uTela.y;
  float esp=atan(d.y,d.x)+.95;
  vec2 dir=normalize(mix(vec2(cos(esp),sin(esp)),vec2(-.12,1.),smoothstep(.12,.85,dist)));
  float a=atan(dir.y,dir.x)+(ruido(raiz/190.)-.5)*1.05+(r.y-.5)*.42;
  float curva=(ruido(raiz/64.+9.)-.5)*1.7*c;
  float am=a+curva*t*.5, af=a+curva*t;
  vec2 p=raiz+vec2(cos(am),sin(am))*L*t;
  // Mechas: fios vizinhos se juntam na ponta
  vec2 cel=raiz/20.; vec2 centro=(floor(cel)+.5+(vec2(h2(floor(cel)),h2(floor(cel)+7.))-.5)*.7)*20.;
  p+=(centro-raiz)*t*t*.42*c;
  float perto=exp(-dot(raiz-uPonteiro,raiz-uPonteiro)/9000.);
  p+=uVel*perto*t*t*c*1.1;
  vec2 tg=vec2(cos(af),sin(af));
  p+=vec2(-tg.y,tg.x)*lado*uLargura*(.65+.7*r.z)*(1.-t*.78);
  // Brilho anisotrópico: forte perto da luz, fraco e fixo no resto
  vec2 ld=uLuz-raiz; float dl=length(ld)/uTela.y;
  float s=dot(tg,ld/(length(ld)+1.)), s0=dot(tg,vec2(.86,-.51));
  vLuz=(pow(sqrt(max(0.,1.-s*s)),7.)*exp(-dl*dl*7.)*2.3+pow(sqrt(max(0.,1.-s0*s0)),9.)*.42)*c; vT=t; vR=r.x;
  gl_Position=vec4(p/uTela*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
export const FS_FIO = `#version 300 es
precision mediump float; in float vT; in float vLuz; in float vR; out vec4 cor;
void main(){
  vec3 base=mix(vec3(.030,.031,.034),vec3(.100,.102,.108),vR);
  float brilho=vLuz*smoothstep(.12,.55,vT)*(1.-smoothstep(.7,1.,vT)*.6);
  vec3 c=base*mix(.45,1.,vT)+vec3(.40,.42,.46)*brilho*(.35+.65*vR);
  float al=1.-smoothstep(.75,1.,vT)*.55; cor=vec4(c*al,al);
}`;
export const VS_CHAO = `#version 300 es
out vec2 uv; void main(){vec2 p=vec2(gl_VertexID%2*4-1,gl_VertexID/2*4-1);uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;
export const FS_CHAO = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uMapa; uniform vec3 uNoite,uLouca; uniform float uFrente; out vec4 cor;
void main(){vec2 m=texture(uMapa,uv).rg; float c=m.r*(1.-smoothstep(uFrente-.16,uFrente,uv.y-sin(uv.x*5.+1.)*.018)); cor=vec4(mix(uNoite,uLouca*mix(1.,.1,smoothstep(.02,.5,c)),smoothstep(.35,.65,m.g)),1.);}`;
