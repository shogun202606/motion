// A drag maps to the actual 3D sequence. No product geometry is stretched in CSS.
(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const scene = $(".scrub"), film = $("#loop"), range = $("#assembly");
  const dial = $(".dial"), track = $(".track"), cursor = $(".drag-badge");
  const modal = $("#theater"), hero = $(".hero");
  const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
  const tau = 2*Math.PI;
  const seen = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) seen.add(e.target);
      else seen.delete(e.target);
    }
    queue();
  });
  let frame = 0, last = -1, drift=0;
  let hot=0, targetX=.55, targetY=.5, x=.55, y=.5;
  let drag=null, pending=null, percent=.78, pulse=0, was=0;
  let tween=null, stopped=false;
  const queue = () => {
    if(!frame && !document.hidden && !modal.open) frame=requestAnimationFrame(update);
  };
  const getValue = () => {
    // First 17 frames finish opening. A hold precedes the reversed, then forward edit.
    const f = film.currentTime*25;
    return clamp((f<17?f+53:f<53?69:f<=121?121-f:f<132?0:f-131)/69);
  };
  function syncDial(v) {
    const n=Math.round(v*100);
    if(Number(range.value)!==n)range.value=n;
    track.style.setProperty("--pos",n+"%");
    cursor.textContent=drag?n+"%":"Drag";
  }
  function commit(){
    if (pending===null || film.seeking || !film.duration || !film.paused) return;
    const t=(121-Math.round(pending*68))/25;
    pending=null;
    if(Math.abs(film.currentTime-t)>.015) film.currentTime=t;
  }
  function set(v) {
    pulse=clamp(pulse+Math.abs(percent-v)*4);
    percent=clamp(v);
    pending=percent;
    syncDial(percent);
    commit();
    queue();
  }
  function stop() {
    tween=null;
    if(!film.paused) percent=getValue();
    film.dispatchEvent(new Event("manual"));
    if(!film.hasAttribute("src")){film.src="media/assembly.mp4";film.preload="auto";film.load()}
  }
  function tracked(e){
    const r=scene.getBoundingClientRect();
    targetX=clamp((e.clientX-r.left)/r.width);
    targetY=clamp((e.clientY-r.top)/r.height);
    cursor.style.transform="translate("+Math.round(e.clientX-r.left)+"px,"+Math.round(e.clientY-r.top)+"px)";
    hot=1;
    if(drag){
      const d=e.clientX-drag.x;
      drag.moved ||= Math.abs(d)>3;
      if(drag.moved) set(drag.v+d/(r.width*.54));
    }
    queue();
  }
  scene.addEventListener("pointerenter",tracked);
  scene.addEventListener("pointermove",tracked);
  scene.addEventListener("pointerleave",()=>{targetX=.55;targetY=.5;hot=0;queue()});
  scene.addEventListener("pointerdown",e=>{
    if (!e.isPrimary || e.button!==0) return;
    tracked(e);
    stop();
    drag={x:e.clientX,v:percent,moved:false};
    scene.setPointerCapture(e.pointerId);
    scene.classList.add("is-down");
    syncDial(percent);
  });
  function release(e) {
    if (!drag) return;
    if (!drag.moved && e.type==="pointerup"){
      const goal=percent>.5?0:1;
      if(motion.matches) tween={from:percent,to:goal,time:performance.now()};
      else set(goal);
    }
    drag=null;
    cursor.textContent="Drag";
    scene.classList.remove("is-down");
    queue();
  }
  scene.addEventListener("pointerup",release);
  scene.addEventListener("pointercancel",release);
  range.addEventListener("input",()=>{const n=Number(range.value);stop();set(n/100)});
  range.addEventListener("pointerdown",stop);
  film.addEventListener("seeked",commit);
  film.addEventListener("loadedmetadata",()=>{commit();queue()});
  film.addEventListener("play",()=>{stopped=false;tween=null;pending=null;queue()});
  film.addEventListener("pause",()=>{stopped=true;queue()});
  film.addEventListener("error",()=>{scene.hidden=true;dial.hidden=true});
  film.addEventListener("manual",()=>{stopped=true});
  dial.hidden=false;
  scene.classList.add("ready");

  // Thin copper filaments follow the axis of the speaker. The rear arcs fade
  // behind the housing. A small moving highlight responds to the pointer.
  function surface(canvas) {
    const ctx=canvas.getContext("2d");
    const info={canvas,ctx,w:0,h:0};
    function resize(){
      const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.6);
      if(!r.width||!r.height) return;
      canvas.width=Math.round(d*r.width);
      canvas.height=Math.round(d*r.height);
      info.w=r.width;info.h=r.height;
      ctx.setTransform(d,0,0,d,0,0);
      queue();
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    return info;
  }
  const arcs=surface($("#orbits")), sound=surface($("#soundprint"));
  function spark(c,X,Y,w,a){
    const g=c.createRadialGradient(X,Y,0,X,Y,w);
    g.addColorStop(0,"rgba(255,247,206,"+a+")");
    g.addColorStop(.16,"rgba(255,150,68,"+(a*.84)+")");
    g.addColorStop(.45,"rgba(255,91,18,"+(a*.26)+")");
    g.addColorStop(1,"rgba(255,60,10,0)");
    c.fillStyle=g;c.fillRect(X-w,Y-w,2*w,2*w);
  }
  function orbital(t) {
    const {ctx:c,w,h}=arcs;if(!w)return;
    c.clearRect(0,0,w,h);
    const amount=percent*percent*(3-2*percent);
    const pointer=(x-.55)*.12;
    const a=w*(.298+.112*amount),b=h*(.25+.05*amount);
    const theta=-.305+pointer+.046*Math.sin(.6*t);
    c.save();
    c.translate(w*(.505+(x-.55)*.025),h*(.50+(y-.5)*.038));c.rotate(theta);
    c.globalCompositeOperation="lighter";
    const v=.5+Math.sin(.75*t)*.5;
    const tint=c.createLinearGradient(-a,0,a,0);
    tint.addColorStop(0,"#ff9555");tint.addColorStop(.32,"#ff6a37");
    tint.addColorStop(.64,"#b4532a");tint.addColorStop(1,"#ffa968");
    c.strokeStyle=tint;
    const boost=pulse*.7+hot*.15;
    for(let i=0;i<10;i++){
      const k=i/9;
      const angle=(k-.5)*(.09+.08*v+(y-.5)*.22+pulse*.18);
      const ease=1+Math.sin(k*4+t*.71)*.009;
      const A=a*(1-.05*k)*ease,B=b*(.94+.18*k+.026*Math.cos(t+i*.4));
      c.save();c.rotate(angle);
      c.beginPath();
      c.lineWidth=i===0?.95:.65;
      c.globalAlpha=i===0?.40+boost*.4:.08+.07*(1-k)+boost*.12;
      c.ellipse(0,0,A,B,0,0,tau);c.stroke();
      if(i===0 || i===6){
        const angle2=(t*.63+i*1.71+x*.77)%tau;
        for(let j=1;j<=16;j++){
          c.beginPath();c.lineWidth=1.25;
          c.globalAlpha=(1-j/17)*.56;
          c.ellipse(0,0,A,B,0,angle2-j*.028,angle2-(j-1)*.028);c.stroke();
        }
        c.globalAlpha=.96;spark(c,A*Math.cos(angle2),B*Math.sin(angle2),w*.015,1);
      }
      c.restore();
    }
    // Calibrated against the assembled and expanded endpoints.
    c.globalAlpha=1;
    for(let i=0;i<76;i++){
      const q=i*2.39996+t*.047, r=1.024+.085*Math.sin(i*4+t*.64);
      c.fillStyle="rgba(255,152,82,"+(.27+.24*Math.sin(i*6+t*1.5))+")";
      c.beginPath();c.arc(Math.cos(q)*a*r,Math.sin(q)*b*r,.42+(i%4)*.21,0,tau);c.fill();
    }
    c.restore();
  }
  // A field of thin sound waves responds to horizontal motion in the footer.
  let energy=0, aim=.5,follow=.5;
  $("#contact").addEventListener("pointermove",e=>{if(motion.matches){energy=1;aim=e.clientX/innerWidth;queue()}});
  $("#contact").addEventListener("pointerleave",()=>{aim=.5});
  function print(t){
    const {ctx:c,w,h}=sound;if(!w)return;
    follow+=(aim-follow)*.09;
    c.clearRect(0,0,w,h);
    c.save();c.globalCompositeOperation="lighter";
    const gradient=c.createLinearGradient(0,0,w,0);
    gradient.addColorStop(0,"#cf481f");gradient.addColorStop(.24,"#ff803d");
    gradient.addColorStop(.46,"#9f311a");gradient.addColorStop(.73,"#ff5625");
    gradient.addColorStop(1,"#f9894d");
    const q=t*.46, step=Math.max(4,w/185);
    c.strokeStyle=gradient;
    for(let i=0;i<54;i++){
      const s=i/53;
      c.beginPath();c.lineWidth=i%7===0?1.1:.78;c.globalAlpha=.13+.23*Math.pow(s,2);
      for(let j=0;j<w+step;j+=step){
        const u=j/w, near=Math.pow(2*u-1,2), influence=Math.exp(-((u-follow)**2)*65);
        const vibrate=Math.sin(7.5*u+q+s*3.5)*(.085+near*.11)+.044*Math.sin(13*u-q*.8-s*2.5);
        const dy=.9+.14*(s-.5)+vibrate-.105*near-.085*energy*influence*Math.sin(s*3.1);
        c.lineTo(j,dy*h);
      }
      c.stroke();
    }
    c.restore();
  }
  function update(now){
    frame=0;if(document.hidden||modal.open)return;
    const run=motion.matches;
    const dt=clamp((now-last)/1000,0,.06);
    if(dt<.031&&!tween&&run){queue();return}
    last=now;
    if(tween){
      const u=clamp((now-tween.time)/1150),k=u*u*(3-2*u);
      set(tween.from+(tween.to-tween.from)*k);
      if(u>=1)tween=null;
    }
    if(seen.has(hero)){
      if(!film.paused){percent=getValue();syncDial(percent)}
      if(run&&!stopped)drift+=dt;
      const f=run?.22:1;
      x+=(targetX-x)*f;y+=(targetY-y)*f;pulse*=.88;
      orbital(drift);
    }
    if(seen.has(sound.canvas)){print(run?now*.001:0);energy*=.94}
    if((run&&((seen.has(hero)&&(!stopped||hot||pulse>.015))||seen.has(sound.canvas)))||tween)queue();
  }
  observer.observe(hero);observer.observe(sound.canvas);
  document.addEventListener("visibilitychange",queue);
  modal.addEventListener("close",queue);
  motion.addEventListener("change",queue);
  const hoverClips=[];
  for (const still of document.querySelectorAll(".still")){
    const a=still.closest("a"),slug=a.dataset.film;
    let clip,progress,active=false;
    function stopPreview(){
      active=false;
      still.classList.remove("previewing");
      for(const key of ["--rx","--ry","--dx","--dy"])still.style.removeProperty(key);
      if(clip){clip.pause();progress.style.transform="scaleX(0)"}
    }
    hoverClips.push(stopPreview);
    still.addEventListener("pointerenter",()=>{
      const pos=still.closest("article").dataset.place;
      if((pos&&pos!=="0")||!fine.matches||!motion.matches||navigator.connection?.saveData||modal.open)return;
      if(!clip){
        clip=document.createElement("video");
        clip.className="poster-preview";
        clip.muted=true;clip.playsInline=true;clip.loop=true;
        clip.setAttribute("aria-hidden","true");
        clip.src="preview/"+slug+".mp4";
        progress=document.createElement("span");progress.className="scrub-line";
        still.append(clip,progress);
        clip.addEventListener("playing",()=>{if(active)still.classList.add("previewing")});
        clip.addEventListener("timeupdate",()=>{if(active&&clip.duration)progress.style.transform="scaleX("+clip.currentTime/clip.duration+")"});
      }
      active=true;
      if(clip.readyState>0)clip.currentTime=0;
      clip.play().catch(stopPreview);
    });
    still.addEventListener("pointermove",e=>{
      if(!active)return;
      const r=still.getBoundingClientRect(),u=e.clientX-r.left-r.width/2,v=e.clientY-r.top-r.height/2;
      still.style.setProperty("--rx",(-v*4/r.height)+"deg");
      still.style.setProperty("--ry",(u*4/r.width)+"deg");
      still.style.setProperty("--dx",(u*.67)+"px");
      still.style.setProperty("--dy",(v*.65)+"px");
    });
    still.addEventListener("pointerleave",stopPreview);
    new MutationObserver(()=>{if(active)stopPreview()}).observe(still.closest("article"),{attributes:true,attributeFilter:["data-place","hidden"]});
    a.addEventListener("click",stopPreview);
  }
  new MutationObserver(()=>{if(modal.open)hoverClips.forEach(stop=>stop())}).observe(modal,{attributes:true,attributeFilter:["open"]});
})();
