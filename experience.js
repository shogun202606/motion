(() => {
  "use strict";
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const localTime=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  function tick(){ if(!document.hidden) $("#local").textContent=localTime.format(new Date()) }
  tick();setInterval(tick,1000);
  const shelf=$("#work"),gallery=$(".gallery"),tabs=$("#project-tabs");
  const indexButton=$("#grid-view"),stageButton=$("#carousel-view");
  let stage=true, chosen=0, all=$$(".gallery article"), active=all.slice(), start=null, block=false;
  let swapTimer, moveFrame=0, shift=0;
  function switching(){
    if(!gallery.classList.contains("switching")){
      gallery.classList.add("switching");
      gallery.dispatchEvent(new Event("quiet"));
    }
    clearTimeout(swapTimer);
    swapTimer=setTimeout(()=>gallery.classList.remove("switching","coasting"),480);
  }
  $(".layouts").hidden=false;
  const tints=["184,70,39","179,130,14","163,52,22","158,99,45","179,133,59","162,86,54"];
  const modulo=(i,n)=>(i%n+n)%n;
  function render() {
    const deck=stage && active.length>=3;
    shelf.classList.toggle("deck",deck);
    indexButton.setAttribute("aria-pressed",String(!deck));
    stageButton.setAttribute("aria-pressed",String(deck));
    $(".seek").hidden=!deck;
    const current=active[chosen];
    shelf.style.setProperty("--tint",tints[all.indexOf(current)]);
    all.forEach(item=>{
      const i=active.indexOf(item);
      const position=modulo(i-chosen+Math.floor(active.length/2),active.length)-Math.floor(active.length/2);
      if(deck && i!==-1){
        const prior=Number(item.dataset.place);
        if(prior!==position) {
          // Recycle the card on the far edge, never slide it across the front.
          if(Math.abs(prior-position)>1){
            item.style.transition="none";
            requestAnimationFrame(()=>requestAnimationFrame(()=>item.style.removeProperty("transition")));
          }
          item.dataset.place=position;
        }
      } else item.removeAttribute("data-place");
      for(const a of item.querySelectorAll("a")){
        if(deck && position!==0)a.setAttribute("tabindex","-1");
        else a.removeAttribute("tabindex");
        a.draggable=false;
      }
      if(deck && position!==0)item.querySelector("video")?.pause();
    });
    [...tabs.children].forEach((b,i)=>b.setAttribute("aria-pressed",String(i===chosen)));
  }
  function select(i) {
    if(modulo(i,active.length)===chosen)return;
    switching();
    chosen=modulo(i,active.length);
    render();
  }
  function build(){
    active=all.filter(p=>!p.hidden);
    chosen=0;
    tabs.replaceChildren(...active.map((item,i)=>{
      const button=document.createElement("button"),title=item.querySelector("h3").textContent;
      button.textContent=title;button.setAttribute("aria-label","Show "+title);
      button.onclick=()=>select(i);
      return button;
    }));
    render();
  }
  indexButton.onclick=()=>{switching();stage=false;render()};
  stageButton.onclick=()=>{
    switching();
    stage=true;
    if(active.length<3)$('[data-filter="all"]').click();
    else render();
  };
  $(".next-card").onclick=()=>select(chosen+1);
  $(".prev-card").onclick=()=>select(chosen-1);
  $$(".filters button").forEach(button=>button.addEventListener("click",build));
  shelf.addEventListener("keydown",e=>{
    if (!shelf.classList.contains("deck")||!["ArrowLeft","ArrowRight"].includes(e.key))return;
    e.preventDefault();select(chosen+(e.key==="ArrowLeft"?-1:1));
    active[chosen].querySelector("a").focus({preventScroll:true});
  });
  gallery.addEventListener("dragstart",e=>e.preventDefault());
  gallery.addEventListener("pointerdown",e=>{
    if(!shelf.classList.contains("deck")||!e.isPrimary||e.button!==0)return;
    block=false;start={x:e.clientX,y:e.clientY,moved:false};
  });
  gallery.addEventListener("pointermove",e=>{
    if(!start || !e.isPrimary)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(!start.moved){
      if(Math.abs(dy)>Math.abs(dx)+7){start=null;return}
      if(Math.abs(dx)<8)return;
      gallery.setPointerCapture(e.pointerId);
      switching();
      gallery.classList.remove("coasting");
      start.moved=true;gallery.classList.add("pulling");
    }
    shift=Math.min(120,Math.max(-120,dx*.60));
    if(!moveFrame)moveFrame=requestAnimationFrame(()=>{
      moveFrame=0;
      gallery.style.setProperty("--shift",shift+"px");
    });
  });
  function finish(e){
    if(!start)return;
    if(start.moved){
      const delta=start.x-e.clientX;
      block=true;
      setTimeout(()=>{block=false},260);
      cancelAnimationFrame(moveFrame);moveFrame=0;
      switching();
      gallery.classList.add("coasting");
      gallery.classList.remove("pulling");
      gallery.style.removeProperty("--shift");
      if(Math.abs(delta)>30&&e.type==="pointerup") select(chosen+Math.sign(delta));
    }
    start=null;
  }
  window.addEventListener("pointerup",finish);
  window.addEventListener("pointercancel",finish);
  gallery.addEventListener("click",e=>{
    if(!shelf.classList.contains("deck")||e.ctrlKey||e.metaKey)return;
    const card=e.target.closest("article");
    if(block||card && card.dataset.place!=="0"){
      e.stopPropagation();e.preventDefault();
      if(!block)select(active.indexOf(card));
    }
  },true);
  build();
  function selectPlaying() {
    const slug=location.hash.slice(1).replace("-vertical","");
    if(all.some(item=>item.hidden&&item.querySelector("a").dataset.film===slug))$('[data-filter="all"]').click();
    const index=active.findIndex(item=>item.querySelector("a").dataset.film===slug);
    if(index!==-1 && stage && index!==chosen)select(index);
  }
  selectPlaying();
  new MutationObserver(selectPlaying).observe($("#film-title"),{childList:true});
  const ticker=$(".ticker div");
  for(let i=0;i<2;i++) for(const label of ["UI animation","Creative coding","Product films","Sound design","3D visualization","Art direction"]){
    const piece=document.createElement("span");
    piece.textContent=label;
    piece.insertAdjacentHTML("beforeend",'<svg viewBox="0 0 24 24"><path d="M12 0v24M0 12h24M3.5 3.5l17 17m0-17-17 17"/></svg>');
    ticker.append(piece);
  }
  const obs=new IntersectionObserver(entries=>{
    for (const e of entries){
      if(e.target===ticker.parentElement)e.target.classList.toggle("sleep",!e.isIntersecting);
      else if(e.isIntersecting){
        e.target.classList.remove("to-reveal");
        obs.unobserve(e.target);
      }
    }
  },{rootMargin:"55px"});
  obs.observe(ticker.parentElement);
  for(const el of $$(".section-head,.bio,.contact h2,.contact p,.address")){
    if (el.getBoundingClientRect().top>innerHeight)el.classList.add("to-reveal");
    obs.observe(el);
  }
  const statement=$(".statement");
  const words=statement.textContent.split(" ").map(s=>{
    const word=document.createElement("span");word.textContent=s+" ";return word;
  });
  statement.replaceChildren(...words);
  const headings=[$("#work"),$("#about"),$("#contact")], nav=$$(".mast nav a"),header=$(".mast");
  const marker=$(".edit-position"),read=$(".read-head");
  const body=document.body,strip=$(".edit-strip");
  let queued=false,endScroll=0,previousSection=-1,previousCount=-1;
  function scroll(){
    queued=false;
    // Finish layout reads before changing any classes or transforms.
    const y=window.scrollY,h=innerHeight;
    const pct=Math.min(1,Math.max(0,y/(document.documentElement.scrollHeight-h||1)));
    const lane=Math.min(1,Math.max(0,y/(shelf.offsetTop||1)));
    const stripX=(.05+.90*lane)*strip.clientWidth;
    let activeSection=-1;
    headings.forEach((s,i)=>{if(s.getBoundingClientRect().top<h*.38)activeSection=i});
    const r=statement.getBoundingClientRect();
    const count=Math.min(words.length,Math.max(0,Math.round((h*.96-r.top)/(.33*h)*words.length)));
    read.style.transform="scaleX("+pct+")";
    header.classList.toggle("docked",y>38);
    marker.style.transform="translate3d("+stripX+"px,0,0)";
    if(previousSection!==activeSection){
      previousSection=activeSection;
      nav.forEach((link,i)=>{
        if (i===activeSection && i<2)link.setAttribute("aria-current","location");
        else link.removeAttribute("aria-current");
      });
    }
    if(previousCount!==count){
      previousCount=count;
      words.forEach((w,i)=>w.classList.toggle("dim",i>=count));
    }
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(scroll)}}
  window.addEventListener("scroll",()=>{
    if(!endScroll){
      body.classList.add("scroll-busy");
      gallery.dispatchEvent(new Event("quiet"));
    }
    clearTimeout(endScroll);
    endScroll=setTimeout(()=>{
      endScroll=0;
      body.classList.remove("scroll-busy");
      document.dispatchEvent(new Event("scrollrest"));
    },115);
    schedule();
  },{passive:true});
  window.addEventListener("resize",schedule);
  document.fonts.ready.then(schedule);
  scroll();
})();
