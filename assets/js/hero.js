// Home hero: a blue gradient that moves like slow water, drawn live with WebGL. Falls back to a still image.
const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `precision highp float;
uniform vec2 r;uniform float t,n;
// Navy (#0B0F33) at the top, through Primer blue, brightening down to white (y runs from 0 at the top to 1 at the bottom).
vec3 ramp(float y){
  vec3 c=vec3(.043,.059,.200);
  c=mix(c,vec3(.047,.066,.420),smoothstep(.15+D,.30+D,y));
  c=mix(c,vec3(.063,.094,.690),smoothstep(.25+D,.37+D,y));
  c=mix(c,vec3(.094,.157,.824),smoothstep(.33+D,.44+D,y));
  c=mix(c,vec3(.173,.298,.941),smoothstep(.39+D,.53+D,y));
  c=mix(c,mix(vec3(.357,.518,1.),vec3(.150,.230,.800),n),smoothstep(.51+D*.5,.67,y));
  c=mix(c,mix(vec3(.612,.737,1.),vec3(.090,.130,.500),n),smoothstep(.61,.77,y));
  c=mix(c,mix(vec3(.839,.894,1.),vec3(.055,.075,.260),n),smoothstep(.75,.90,y));
  return mix(c,mix(vec3(1.),vec3(.039,.051,.141),n),smoothstep(.88,.985,y));
}
float glow(vec2 q,vec2 o,vec2 s){vec2 d=(q-o)/s;return exp(-dot(d,d));}
void main(){
  vec2 q=vec2(gl_FragCoord.x/r.x,1.-gl_FragCoord.y/r.y);
  // Swells move through the gradient; they fade out at the very top and bottom.
  float a=smoothstep(.12,.50,q.y)*(1.-smoothstep(.80,.99,q.y));
  float w=.085*sin(q.x*4.2+t)+.050*sin(q.x*7.4-t*.73+1.6)+.030*sin(q.x*2.1-t*.41);
  vec3 c=ramp(q.y+w*a);
  float x=.5+.26*sin(t*.47);
  c=mix(c,vec3(.50,.70,1.),.50*glow(q,vec2(x,K+.04*sin(t*.61)),vec2(.30,.15)));
  c=mix(c,vec3(.20,.38,1.),.45*glow(q,vec2(.14+.14*sin(t*.53+1.),.47+D+.07*sin(t*.37)),vec2(.28,.20)));
  c=mix(c,vec3(.24,.42,1.),.45*glow(q,vec2(.86+.14*sin(t*.43+4.),.44+D+.07*sin(t*.59)),vec2(.28,.20)));
  c=mix(c,vec3(.043,.059,.200),.55*glow(q,vec2(.04+.10*sin(t*.33+2.),.24+D+.05*sin(t*.41)),vec2(.30,.17)));
  c=mix(c,vec3(.043,.059,.200),.55*glow(q,vec2(.97+.10*sin(t*.29),.22+D+.05*sin(t*.37+1.)),vec2(.30,.17)));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;
  gl_FragColor=vec4(c,1.);
}`;
export function start(hero) {
  const box = hero.querySelector(".silk"); if (!box) return;
  const cv = document.createElement("canvas"), gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return;
  const phone = innerWidth < 701, sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG.replace(/\bD\b/g, phone ? ".06" : ".0").replace("K+", phone ? ".64+" : ".47+")));
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(pr, "a"), 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n), ur = u("r"), ut = u("t"), un = u("n");   // n: 1 in dark mode, where the bottom ends in the dark page color
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seen = true, on = false, last = 0;
  const size = () => { const k = Math.min(devicePixelRatio || 1, 1.25) * (phone ? 1 : .8); cv.width = box.clientWidth * k; cv.height = box.clientHeight * k; gl.viewport(0, 0, cv.width, cv.height); };
  const paint = now => { gl.uniform2f(ur, cv.width, cv.height); gl.uniform1f(ut, 6 + now / 2300); gl.uniform1f(un, document.documentElement.dataset.theme === "dark" ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const loop = now => { if (!seen || !cv.isConnected) { on = false; return; } if (now - last > 30) { last = now; paint(now); } requestAnimationFrame(loop); };
  const go = () => { if (!on && !still) { on = true; requestAnimationFrame(loop); } };
  size(); paint(0); box.append(cv); requestAnimationFrame(() => cv.classList.add("on")); go();
  new ResizeObserver(() => { size(); paint(performance.now()); }).observe(box);
  addEventListener("primer-theme", () => cv.isConnected && paint(performance.now()));
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) go(); }).observe(box);
}
