(() => {
  'use strict';
  function mount() {
    const canvas = document.getElementById('sculpture');
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;
    const theater = document.getElementById('theater');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const { sin, cos, sqrt, PI } = Math, tau = 2 * PI;
    const small = matchMedia('(max-width: 650px)').matches;
    const rows = small ? 31 : 43, steps = small ? 345 : 415, n = rows * steps;
    const buffer = () => new Float32Array(n);
    const x = buffer(), y = buffer(), z = buffer(), px = buffer(), py = buffer(), pz = buffer();
    const shade = buffer(), radius = buffer(), wave = buffer(), offset = buffer();
    let seed = 72319;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;

    // A closed (2,3) torus knot. Carry a pleated ribbon on two axes normal to its tangent.
    function spine(t) {
      const r = 1.12 + .49 * cos(3*t + .16) + .09 * sin(t);
      return [r*cos(2*t), r*sin(2*t), .68*sin(3*t) + .15*cos(2*t)];
    }
    for (let j = 0; j < rows; j++) {
      const u = (j / (rows-1) - .5) * 2, phase = random();
      const strand = .69 + .31*random() + .15*cos(j*.94);
      for (let k = 0; k < steps; k++) {
        const i = j*steps + k, t = tau * (k + phase + .42*random()) / steps;
        const [a,b,c] = spine(t), next = spine(t+.0001);
        const dx = next[0]-a, dy = next[1]-b, dz = next[2]-c;
        const d = sqrt(dx*dx+dy*dy), len = sqrt(d*d+dz*dz);
        const twist = 2*t + .54*sin(3*t+.35) + .7;
        const stray = random() < .095, fuzz = stray ? .32*random() : .014;
        const v = u + fuzz*(random()-.5)*2;
        const width = (.365 + .095*cos(3*t-.75)) * v;
        const fold = .095*sin(4*v + 3*t) + .05*cos(9*v-2*t) + fuzz*(random()-.5);
        const m = (width*cos(twist)-fold*sin(twist))/d;
        const h = (width*sin(twist)+fold*cos(twist))/len;
        x[i] = a - m*dy - h*dx*dz/d;
        y[i] = b + m*dx - h*dy*dz/d;
        z[i] = c + h*d;
        radius[i] = (.53 + .77*random()**2 + (random()<.018 ? .88 : 0))*(stray ? .75 : 1);
        shade[i] = strand * (.56 + .32*random() + .32*Math.abs(u)**6) * (stray ? .63 : 1);
        wave[i] = 3*t + 1.8*v;
        offset[i] = .4*cos(6*t + 2*v) + .6*sin(3*t + 3*v);
      }
    }

    // Prebaked soft point lights. The near strands remain crisp against receding embers.
    const colors = ['92,25,17','143,38,19','188,51,18','224,68,18','251,94,22',
      '255,131,41','255,161,73','255,193,122','255,217,170','255,235,207','255,249,231'];
    const sprites = colors.map((rgb, index) => {
      const s = document.createElement('canvas');
      s.width = s.height = 24;
      const g = s.getContext('2d'), grad = g.createRadialGradient(12,12,0,12,12,12);
      for (const [at, alpha] of [[0,1],[.27,.96],[.45,.55],[.66,.13],[1,0]])
        grad.addColorStop(at, 'rgba('+rgb+','+alpha*Math.min(1,.45+index*.09)+')');
      g.fillStyle = grad;
      g.fillRect(0,0,24,24);
      return s;
    });
    let w=0, h=0, density, stride, visible=false, frame=0, last=0, time=0;
    const point = { x:0, y:0, target:0, force:0 };
    function draw(dt) {
      time += dt;
      const t = time, size = Math.min(w,h), ratio = Math.min(1.22, size/390);
      const yaw = .42 + .4*sin(t*.29), pitch = -.41 + .28*sin(t*.23);
      const roll = -.58 + .112*t, cx=cos(pitch), sx=sin(pitch);
      const cy=cos(yaw), sy=sin(yaw), cz=cos(roll), sz=sin(roll);
      const breathe = .045*sin(t*.89), scale = size*.214;
      const cell = size / 100;
      density.fill(-10);
      point.force += (point.target-point.force)*(1-Math.exp(-dt*6));
      const reach = size*.26, reach2 = reach*reach;
      for (let i=0; i<n; i++) {
        const a = x[i]*cy + z[i]*sy, b = z[i]*cy - x[i]*sy;
        const c = y[i]*cx - b*sx, depth = b*cx + y[i]*sx + breathe*offset[i];
        const f = scale*(1 + breathe*(.3 + .5*offset[i]))/(1-depth*.117);
        let u = w*.5 + (a*cz-c*sz)*f, v = h*.5 + (a*sz+c*cz)*f;
        if (point.force > .002) {
          const dx=u-point.x, dy=v-point.y, near=1-(dx*dx+dy*dy)/reach2;
          if (near>0) {
            const impulse = point.force * near*near * (1.23 + depth*.29);
            u += (dx-.34*dy)*impulse;
            v += (dy+.34*dx)*impulse;
          }
        }
        px[i]=u; py[i]=v; pz[i]=depth;
        const id = (1+(u/cell|0)) + (1+(v/cell|0))*stride;
        if (depth > density[id]) density[id]=depth;
      }
      ctx.clearRect(0,0,w,h);
      for (let i=0; i<n; i++) {
        const u=px[i], v=py[i], depth=pz[i];
        if (u<0 || u>=w || v<0 || v>=h) continue;
        const id = (1+(u/cell|0)) + (1+(v/cell|0))*stride;
        const shadow = Math.max(density[id],density[id-1],density[id+1],density[id-stride],density[id+stride])-depth;
        if (shadow>.64) continue;
        const light = (.76+.30*depth+.24*cos(wave[i]-t*.74)+.15*offset[i]-(v/h-.5)*.32);
        const tone = Math.min(10,Math.max(0,Math.floor(13*shade[i]*light - 6*shadow)));
        const blur = Math.max(0, .15-depth);
        const d = ratio*(radius[i]*(3.3+.75*depth)+blur*1.5);
        ctx.globalAlpha = (1 - Math.max(0,shadow-.14)*1.8)/(1+blur*1.25);
        ctx.drawImage(sprites[tone], u-d*.5,v-d*.5,d,d);
        if (tone > 7 && radius[i] > 1.16 && shadow < .12) {
          ctx.globalAlpha = .065;
          ctx.drawImage(sprites[5], u-d*2.4,v-d*2.4,d*4.8,d*4.8);
        }
      }
      ctx.globalAlpha = 1;
    }
    const live = () => visible && w>0 && h>0 && !document.hidden && !theater?.open;
    function tick(now) {
      frame=0;
      if (!live() || reduce.matches) return;
      if (now-last >= 32) {
        draw(last ? Math.min(.08,(now-last)/1000) : 0);
        last=now;
      }
      frame=requestAnimationFrame(tick);
    }
    function restart() {
      cancelAnimationFrame(frame);
      last=0;
      if (!live()) return;
      if (reduce.matches) {
        point.force=0;
        draw(0);
      } else frame=requestAnimationFrame(tick);
    }
    new ResizeObserver(([entry]) => {
      const box=entry.contentRect, dpr=Math.min(2,window.devicePixelRatio||1);
      w=box.width; h=box.height;
      if (w && h) {
        canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
        ctx.setTransform(dpr,0,0,dpr,0,0);
        stride=Math.ceil(w*100/Math.min(w,h))+3;
        density=new Float32Array(stride*(Math.ceil(h*100/Math.min(w,h))+3));
      }
      restart();
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible=entry.isIntersecting;
      restart();
    }).observe(canvas);
    if (theater) new MutationObserver(restart).observe(theater,{attributes:true,attributeFilter:['open']});
    document.addEventListener('visibilitychange',restart);
    reduce.addEventListener('change',restart);
    function disturb(e) {
      if (reduce.matches || !live()) return;
      const b=canvas.getBoundingClientRect();
      point.x=(e.clientX-b.left)*w/b.width;
      point.y=(e.clientY-b.top)*h/b.height;
      point.target=1;
    }
    canvas.addEventListener('pointerdown',disturb,{passive:true});
    canvas.addEventListener('pointermove',disturb,{passive:true});
    for (const event of ['pointerleave','pointercancel','pointerup'])
      canvas.addEventListener(event,()=>{point.target=0},{passive:true});
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
