(() => {
  'use strict';

  // Created only in the approach zone. Keep the same seed, counts and knot geometry.
  function createRenderer(canvas, ctx, point) {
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
    function buildRow(j) {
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

    const colors = [
      [92,25,17], [143,38,19], [188,51,18], [224,68,18], [251,94,22],
      [255,131,41], [255,161,73], [255,193,122], [255,217,170], [255,235,207], [255,249,231]
    ];
    // Look up soft radial falloff by squared distance, independent of point size.
    const falloff = new Float32Array(1024);
    for (let i=0; i<falloff.length; i++) {
      const r = sqrt(i/1024);
      falloff[i] = 255 * (r < .27 ? 1-r*.04/.27 :
        r < .45 ? .96-(r-.27)*.41/.18 :
        r < .66 ? .55-(r-.45)*.42/.21 : .13*(1-r)/.34);
    }

    let row=0, image, pixels, density, stride, w=0, h=0, dpr=1;
    let time=0, warm=true, cursor=0;
    const cells = new Int32Array(n);

    function prepare() {
      const deadline = performance.now()+2;
      do { buildRow(row++); } while (row < rows && performance.now() < deadline);
      return row === rows;
    }

    function resize(width,height,scale) {
      w=width; h=height;
      const size=Math.min(w,h);
      // Bound CPU raster time on Retina desktops while retaining full mobile detail.
      dpr=Math.min(scale, 2, 960/Math.max(w,h));
      const W=Math.max(1,Math.round(w*dpr)), H=Math.max(1,Math.round(h*dpr));
      if (!image || image.width!==W || image.height!==H) {
        image=ctx.createImageData(W,H);
        pixels=image.data;
      }
      stride=Math.ceil(w*100/size)+3;
      density=new Float32Array(stride*(Math.ceil(h*100/size)+3));
      cursor=0;
    }

    // Subpixel disk with straight-alpha source-over, just like the original sprites.
    function splat(x,y,d,tone,alpha) {
      const W=image.width, H=image.height, r=d*.5, factor=1024/(r*r);
      const left=Math.max(0,Math.ceil(x-r-.5)), right=Math.min(W,Math.ceil(x+r-.5));
      const top=Math.max(0,Math.ceil(y-r-.5)), bottom=Math.min(H,Math.ceil(y+r-.5));
      const color=colors[tone], red=color[0], green=color[1], blue=color[2];
      const gain=alpha*Math.min(1,.45+tone*.09);
      for (let j=top; j<bottom; j++) {
        const dy=j+.5-y, dy2=dy*dy;
        let p=4*(j*W+left);
        for (let k=left; k<right; k++,p+=4) {
          const dx=k+.5-x, dist=((dy2+dx*dx)*factor)|0;
          if (dist>=1024) continue;
          const a=(falloff[dist]*gain+.5)|0;
          if (!a) continue;
          const old=pixels[p+3];
          if (!old || a===255) {
            pixels[p]=red; pixels[p+1]=green; pixels[p+2]=blue; pixels[p+3]=a;
          } else {
            const total=a+old*(1-a/255), weight=(256*a/total+.5)|0;
            pixels[p]+=((red-pixels[p])*weight+128)>>8;
            pixels[p+1]+=((green-pixels[p+1])*weight+128)>>8;
            pixels[p+2]+=((blue-pixels[p+2])*weight+128)>>8;
            pixels[p+3]=(total+.5)|0;
          }
        }
      }
    }

    let mouseX=0, mouseY=0;
    function project(from,to) {
      const t = time, size = Math.min(w,h);
      const yaw = .42 + .4*sin(t*.29), pitch = -.41 + .28*sin(t*.23);
      const roll = -.58 + .112*t, cx=cos(pitch), sx=sin(pitch);
      const cy=cos(yaw), sy=sin(yaw), cz=cos(roll), sz=sin(roll);
      const breathe = .045*sin(t*.89), scale = size*.214;
      const cell = size / 100;
      const reach = size*.26, reach2 = reach*reach;
      for (let i=from; i<to; i++) {
        const a = x[i]*cy + z[i]*sy, b = z[i]*cy - x[i]*sy;
        const c = y[i]*cx - b*sx, depth = b*cx + y[i]*sx + breathe*offset[i];
        const f = scale*(1 + breathe*(.3 + .5*offset[i]))/(1-depth*.117);
        let u = w*.5 + (a*cz-c*sz)*f, v = h*.5 + (a*sz+c*cz)*f;
        if (point.force > .002) {
          const dx=u-mouseX, dy=v-mouseY, near=1-(dx*dx+dy*dy)/reach2;
          if (near>0) {
            const impulse = point.force * near*near * (1.23 + depth*.29);
            u += (dx-.34*dy)*impulse;
            v += (dy+.34*dx)*impulse;
          }
        }
        px[i]=u; py[i]=v; pz[i]=depth;
        if (u<0 || u>=w || v<0 || v>=h) { cells[i]=0; continue; }
        const id = (1+(u/cell|0)) + (1+(v/cell|0))*stride;
        cells[i]=id;
        if (depth > density[id]) density[id]=depth;
      }
    }

    function raster(from,to) {
      const t=time, ratio=Math.min(1.22,Math.min(w,h)/390)*dpr;
      for (let i=from; i<to; i++) {
        const u=px[i], v=py[i], depth=pz[i];
        const id=cells[i];
        if (!id) continue;
        const shadow = Math.max(density[id],density[id-1],density[id+1],density[id-stride],density[id+stride])-depth;
        if (shadow>.64) continue;
        const light = (.76+.30*depth+.24*cos(wave[i]-t*.74)+.15*offset[i]-(v/h-.5)*.32);
        const tone = Math.min(10,Math.max(0,Math.floor(13*shade[i]*light - 6*shadow)));
        const blur = Math.max(0, .15-depth);
        const d = ratio*(radius[i]*(3.3+.75*depth)+blur*1.5);
        const alpha=(1-Math.max(0,shadow-.14)*1.8)/(1+blur*1.25);
        splat(u*dpr,v*dpr,d,tone,alpha);
        if (tone>7 && radius[i]>1.16 && shadow<.12)
          splat(u*dpr,v*dpr,d*4.8,5,.065);
      }
    }

    // Split the very first projection and raster pass. Only complete frames are published.
    function paint(dt) {
      if (!cursor) {
        time+=dt;
        mouseX=point.x; mouseY=point.y;
        point.force+=(point.target-point.force)*(1-Math.exp(-dt*6));
        density.fill(-10);
        pixels.fill(0);
      }
      if (warm) {
        const deadline=performance.now()+3;
        do {
          if (cursor<n) {
            const end=Math.min(n,cursor+1024);
            project(cursor,end);
            cursor=end;
          } else {
            const end=Math.min(2*n,cursor+512);
            raster(cursor-n,end-n);
            cursor=end;
          }
        } while (cursor<2*n && performance.now()<deadline);
        if (cursor<2*n) return false;
        warm=false;
        cursor=0;
      } else {
        project(0,n);
        raster(0,n);
      }
      if (canvas.width!==image.width) canvas.width=image.width;
      if (canvas.height!==image.height) canvas.height=image.height;
      ctx.putImageData(image,0,0);
      return true;
    }
    return { prepare, resize, paint };
  }

  function mount() {
    const canvas=document.getElementById('sculpture');
    if (!canvas) return;
    const theater=document.getElementById('theater');
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const point={ x:0, y:0, target:0, force:0 };
    const period=1000/30;
    let renderer, near=false, visible=false, ready=false, dirty=true;
    let width=0, height=0, frame=0, last=0, next=0, scrollTimer=0, slow=0;
    let quality=Math.min(2,window.devicePixelRatio||1);
    const allowed=()=>!document.hidden && !theater?.open && !scrollTimer;
    const live=()=>allowed() && visible && width>0 && height>0;
    function pause() {
      if (frame) cancelAnimationFrame(frame);
      frame=last=next=0;
      point.target=0;
    }
    function schedule() {
      if (!allowed() || (!live() && !(near && !ready))) { pause(); return; }
      if (!frame) frame=requestAnimationFrame(tick);
    }
    function tick(now) {
      frame=0;
      if (!allowed()) return;
      if (!ready && (near || visible)) {
        if (!renderer) {
          const ctx=canvas.getContext('2d',{alpha:true});
          if (!ctx) return;
          renderer=createRenderer(canvas,ctx,point);
        }
        ready=renderer.prepare();
        schedule();
        return;
      }
      if (!live()) return;
      if (dirty || now+1>=next) {
        if (dirty) {
          renderer.resize(width,height,quality);
          dirty=false;
        }
        const start=performance.now();
        if (reduce.matches) point.force=point.target=0;
        if (renderer.paint(last ? Math.min(.06,(now-last)/1000) : 0)) {
          if (reduce.matches) { last=next=0; return; }
          last=now;
          next=(next && now-next<period ? next : now)+period;
          // Degrade pixel resolution only when sustained work exceeds the frame budget.
          slow=performance.now()-start>13 ? slow+1 : Math.max(0,slow-1);
          if (slow>=8 && quality>1) {
            quality=Math.max(1,quality*.77);
            dirty=true;
            slow=0;
          }
        }
      }
      schedule();
    }
    new ResizeObserver(([{contentRect:box}])=>{
      if (box.width===width && box.height===height) return;
      width=box.width; height=box.height;
      dirty=true;
      schedule();
    }).observe(canvas);
    const warmObserver=new IntersectionObserver(([entry])=>{
      near=entry.isIntersecting;
      schedule();
    },{rootMargin:'240px 0px'});
    warmObserver.observe(canvas);
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting && entry.intersectionRatio>0;
      if (!visible) pause();
      schedule();
    },{threshold:[0,.001]}).observe(canvas);
    if (theater) new MutationObserver(schedule).observe(theater,{attributes:true,attributeFilter:['open']});
    document.addEventListener('visibilitychange',schedule);
    reduce.addEventListener('change',()=>{ pause(); schedule(); });

    let scrollY=window.scrollY, scrollAt=0;
    window.addEventListener('scroll',()=>{
      const y=window.scrollY, now=performance.now();
      const fast=Math.abs(y-scrollY)>.55*Math.min(50,Math.max(8,now-scrollAt));
      scrollY=y; scrollAt=now;
      if ((!visible && !near) || (!fast && !scrollTimer)) return;
      if (!scrollTimer) pause();
      clearTimeout(scrollTimer);
      scrollTimer=setTimeout(()=>{ scrollTimer=0; schedule(); },110);
    },{passive:true});
    function disturb(e) {
      if (reduce.matches || !live()) return;
      const b=canvas.getBoundingClientRect();
      point.x=(e.clientX-b.left)*width/b.width;
      point.y=(e.clientY-b.top)*height/b.height;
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
