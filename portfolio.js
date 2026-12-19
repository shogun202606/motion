(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const projects = {
    reel: ["Showreel", "Five concept films in 36 seconds, cut to an original score.", "foldmark"],
    foldmark: ["Foldmark", "A festival changes two set times and an entrance gate. I built a prototype and animated how a team finds the 20 designs that need updating.", "pipplu"],
    pipplu: ["Pipplu", "Three friends, one receipt. I illustrated the food and timed the music to the taps as a $12 pizza splits into three $4 shares.", "knotcue"],
    knotcue: ["Knotcue", "Six streams of activity lead from 184 alerts to one expired key. I designed the interface, animated the data and scored the keystrokes.", "vyroqe"],
    "knotcue-vertical": ["Knotcue · Vertical cut", "I rebuilt the opening with 184 tiles and gave the viewer a single path to follow down the phone screen.", "vyroqe"],
    vyroqe: ["VYROQE", "I pulled a speaker apart in 3D and dropped the music out as the copper voice coil came into view. The beat returns with the cone’s first movement.", "savrene"],
    savrene: ["SAVRENE", "One drop connects the pipette, the surface of the serum and the ripples beneath the bottle. I modeled, lit and animated the scene in 3D.", "too-easy"],
    "too-easy": ["Too Easy", "Four players, one shared screen. I cut two missed jumps side by side, kept the live reactions and saved a flashback for the punchline.", "foldmark"]
  };
  const theater = $("#theater"), player = $("#player"), loop = $("#loop"), toggle = $("#loop-toggle");
  const start = $("#start"), alt = $("#alternate"), error = $("#failed");
  const credit = $("#edit-credit"), fullCredit = credit.querySelector("details");
  const gameSource = $("#game-source").cloneNode(true);
  gameSource.removeAttribute("id");
  fullCredit.append(gameSource);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = "", firstTrigger = null, sequence = 0;
  let previewAllowed = !reduced.matches && !navigator.connection?.saveData;
  let visible = true;
  const key = () => location.hash.slice(1);
  const isFilm = slug => Object.hasOwn(projects, slug);
  function preview(){
    if (!visible || document.hidden || theater.open || !previewAllowed) {
      loop.pause();
      return;
    }
    if (!loop.hasAttribute("src")) loop.src = "media/assembly.mp4";
    loop.muted = true;
    loop.play().catch(() => { if (!theater.open) paintToggle() });
  }
  function paintToggle() {
    toggle.setAttribute("aria-label", (loop.paused ? "Play" : "Pause") + " background animation");
    toggle.querySelector("use").setAttribute("href",loop.paused ? "#play" : "#pause");
  }
  toggle.hidden = false;
  toggle.onclick = () => {previewAllowed = loop.paused; preview()};
  loop.addEventListener("manual",()=>{previewAllowed=false; loop.pause(); paintToggle()});
  loop.addEventListener("play",paintToggle);
  loop.addEventListener("pause",paintToggle);
  loop.addEventListener("error",()=>{toggle.hidden=true});
  reduced.addEventListener?.("change", e=>{previewAllowed = !e.matches; preview()});
  document.addEventListener("visibilitychange",preview);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry])=>{visible = entry.isIntersecting; preview()}).observe(loop);
  }
  const filterBar = $(".filters");
  filterBar.hidden = false;
  for (const item of filterBar.querySelectorAll("button")) {
    item.onclick = () => {
      for(const option of filterBar.children) option.setAttribute("aria-pressed",String(item===option));
      const wanted = item.dataset.filter;
      for (const p of document.querySelectorAll("[data-kind]")) {
        p.hidden = wanted!=="all" && p.dataset.kind!==wanted;
        if(!p.hidden && !reduced.matches){
          const tile=p.querySelector(".still");
          tile.getAnimations().filter(a=>a.id==="change-set").forEach(a=>a.cancel());
          tile.animate([{opacity:.4},{opacity:1}],{id:"change-set",duration:210,easing:"ease-out"});
        }
      }
    };
  }
  function playNow() {
    const run = sequence;
    start.hidden = true;
    player.play().catch(() => { if (sequence===run && !player.error) start.hidden=false });
  }
  function show(slug, auto) {
    if(!isFilm(slug)) return;
    sequence++;
    current = slug;
    loop.pause();
    player.pause();
    const [name, synopsis] = projects[slug];
    $("#film-title").textContent = name;
    document.title = name + " — Huan C. / Motion Design";
    $("#synopsis").textContent = synopsis;
    credit.hidden = slug !== "too-easy";
    fullCredit.open = false;
    $("#next").setAttribute("aria-label","Next film: " + projects[projects[slug][2]][0]);
    alt.hidden = !slug.startsWith("knotcue");
    alt.textContent = slug==="knotcue" ? "Watch vertical · 0:15" : "Watch widescreen · 0:36";
    error.hidden = true;
    start.hidden = auto;
    theater.classList.toggle("portrait",slug==="knotcue-vertical");
    player.poster = "media/" + (slug==="reel"?"hero":slug) + ".webp";
    player.setAttribute("aria-label", name);
    player.src = "media/" + slug + ".mp4";
    $("#direct").href = player.src;
    if (!theater.open) theater.showModal();
    theater.scrollTop = 0;
    if (auto) playNow();
  }
  function hide() {
    if (!theater.open) return;
    sequence++;
    current = "";
    player.pause();
    player.removeAttribute("src");
    player.removeAttribute("poster");
    player.load();
    theater.close();
    document.title = "Huan C. — Motion Designer";
    if(firstTrigger) firstTrigger.focus({preventScroll:true});
    firstTrigger = null;
    preview();
  }
  function route(){
    const slug = key();
    if (!isFilm(slug)) hide();
    else if (slug!==current) show(slug,false);
  }
  function openFilm(slug, anchor) {
    if (!theater.open) {
      firstTrigger = anchor;
      history.pushState({fromWork:true},"","#"+slug);
    } else history.replaceState(history.state,"","#"+slug);
    show(slug,true);
  }
  function leave(){
    if (history.state?.fromWork) history.back();
    else {
      history.replaceState(null,"",location.href.split("#")[0]+"#work");
      hide();
      $("#work").scrollIntoView({behavior:"instant"});
    }
  }
  for (const a of document.querySelectorAll("[data-film]")) {
    if (!window.HTMLDialogElement) break;
    a.href = "#" + a.dataset.film;
    a.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openFilm(a.dataset.film,a);
    };
  }
  window.addEventListener("popstate",route);
  window.addEventListener("hashchange",route);
  theater.addEventListener("cancel",e=>{e.preventDefault();leave()});
  theater.addEventListener("click",e=>{if(e.target===theater) leave()});
  $("#leave").onclick = leave;
  $("#next").onclick = ()=>openFilm(projects[current][2]);
  alt.onclick = ()=>openFilm(current==="knotcue"?"knotcue-vertical":"knotcue");
  start.onclick = playNow;
  player.addEventListener("playing",()=>{start.hidden=true;error.hidden=true});
  player.addEventListener("ended",()=>{start.hidden=false});
  player.addEventListener("error",()=>{if(current && player.error){error.hidden=false;start.hidden=true}});
  async function copy(text, message, container){
    const note = $(container+" .notice");
    clearTimeout(note.hideTime);
    try {
      await navigator.clipboard.writeText(text);
      note.textContent=message;
      note.hideTime=setTimeout(()=>{note.textContent=""},2100);
    } catch {
      note.textContent=text;
      const range=document.createRange();
      range.selectNodeContents(note);
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      note.hideTime=setTimeout(()=>{note.textContent=""},10000);
    }
  }
  $("#copy-email").onclick=()=>copy($(".address a").textContent,"Email copied","#contact");
  $("#copy-film").onclick=()=>copy(location.href,"Film link copied","#theater");
  if (window.HTMLDialogElement) route();
  preview();
})();
