// Bible Explorers UI. Hash routes: #/home #/topics #/topic/<id> #/item/<topicId>/<itemId>
// #/bible[/<book>/<chapter>] #/teacher #/notifications
(function () {
  "use strict";
  var S = window.BEStore;
  var app = document.getElementById("app");
  var toastEl = document.getElementById("toast");
  var deferredInstall = null;

  // Old (adult-style) image paths — including topics already synced in
  // Supabase — are remapped to the new kid artwork, so no DB migration
  // is needed. Unknown image paths fall back to embedded kid art rather
  // than a bare hosted path (artwork ships inside assets.js).
  var KID_MAP = {
    "images/hero.jpg": "images/kid-synagogue-church.jpg",
    "images/app-icon.jpg": "images/kid-celebration.jpg",
    "images/celebration.jpg": "images/kid-celebration.jpg",
    "images/rainbow-hero.jpg": "images/kid-synagogue-church.jpg",
    "images/kid-rainbow-hero.jpg": "images/kid-synagogue-church.jpg",
    "images/rainbow-hills.jpg": "images/kid-synagogue-church.jpg",
    "images/synagogue-spirit.jpg": "images/kid-synagogue.jpg",
    "images/scroll-lamp.jpg": "images/kid-storybook.jpg",
    "images/withered-hand.jpg": "images/kid-withered-hand.jpg",
    "images/peters-house.jpg": "images/kid-bedside-home.jpg",
    "images/water-jars.jpg": "images/kid-banquet.jpg",
    "images/bethesda.jpg": "images/kid-bethesda.jpg",
    "images/well.jpg": "images/kid-dinner-well.jpg",
    "images/bent-woman.jpg": "images/kid-bent-woman.jpg",
    "images/dropsy-table.jpg": "images/kid-banquet.jpg",
    "images/loaves-fish.jpg": "images/kid-feast-robe.jpg",
    "images/siloam.jpg": "images/kid-siloam-steps.jpg",
    "images/olive-path.jpg": "images/kid-shepherd-fold.jpg",
    "images/garden-gate.jpg": "images/kid-father-house.jpg",
    "images/lost-coin.jpg": "images/kid-celebration.jpg",
    "images/willow.jpg": "images/kid-lake-teaching.jpg",
    "images/vineyard.jpg": "images/kid-sower-field.jpg",
    "images/vineyard-gate.jpg": "images/kid-inn-door.jpg",
    "images/mustard-seed.jpg": "images/kid-four-soils.jpg",
    "images/fig-tree.jpg": "images/kid-bent-tree.jpg"
  };
  function asset(path){
    var p = KID_MAP[path] || path;
    if (window.BE_ASSETS && window.BE_ASSETS[p]) return window.BE_ASSETS[p];
    if (/^images\//.test(p) && window.BE_ASSETS && window.BE_ASSETS["images/kid-synagogue-church.jpg"])
      return window.BE_ASSETS["images/kid-synagogue-church.jpg"];
    return p;
  }
  function sceneImg(path,alt,cls){ if(!path) return ""; return '<img class="'+(cls||"scene-img")+'" src="'+asset(path)+'" alt="'+esc(alt||"")+'" loading="lazy">'; }
  function topicImage(t){ return (t&&t.image)||"images/hero.jpg"; }
  function itemImage(t,it){ return (it&&it.image)||topicImage(t); }
  function fmtDate(d){ if(!d) return ""; var x=new Date(d+"T00:00:00"); return isNaN(x)?String(d):x.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short",year:"numeric"}); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { toastEl.hidden = true; }, 4200);
  }
  function pageHead(eyebrow,title,sub){
    return '<section class="page-head"><p class="mono eyebrow">'+esc(eyebrow)+'</p><h1 class="card-title">'+esc(title)+'</h1>'+(sub?'<p class="lede">'+esc(sub)+'</p>':"")+'</section>';
  }
  function emptyState(msg){
    return '<section class="card empty-card"><p>'+esc(msg)+'</p></section>';
  }
  function starBurst(el){
    if(!el) return;
    var s=document.createElement("span"); s.className="star-burst"; s.textContent="★ ★ ★";
    el.appendChild(s); setTimeout(function(){ s.remove(); },900);
  }
  // Parse "Mark 1:21-28; Luke 4:31-37" -> {book:"Mark",chapter:1}
  function portionRef(portion){
    var m=String(portion||"").match(/([1-3]?\s?[A-Za-z]+)\s+(\d+)/);
    return m?{book:m[1].trim(),chapter:Number(m[2])}:null;
  }
  function readPortionBtn(portion,label){
    var r=portionRef(portion); if(!r) return "";
    return '<a class="btn secondary" href="#/bible/'+encodeURIComponent(r.book)+'/'+r.chapter+'">'+esc(label||("Read "+r.book+" "+r.chapter+" in the Bible"))+'</a>';
  }
  // --- Music (single looping track) + sound effects ---
  var musicOn = localStorage.getItem("be-music") !== "off";
  var soundOn = localStorage.getItem("be-sound") !== "off";
  var audio = new Audio(asset("audio/app-music.mp3")); audio.volume = 0.16; audio.preload = "auto"; audio.loop = true;
  function startMusic(){ if(musicOn && audio.paused) audio.play().catch(function(){}); }
  var actx=null;
  // iOS: AudioContext must be created/resumed inside a user gesture, and an
  // oscillator scheduled while suspended can be lost. Unlock on every gesture.
  function unlockAudio(){
    try{
      var AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      actx = actx || new AC();
      if(actx.state !== "running" && actx.resume) actx.resume();
      if(!sfx._master){
        var comp=actx.createDynamicsCompressor();
        comp.threshold.value=-8; comp.knee.value=12; comp.ratio.value=6;
        comp.attack.value=0.003; comp.release.value=0.25;
        var master=actx.createGain(); master.gain.value=0.55;
        var lp=actx.createBiquadFilter(); lp.type="lowpass";
        lp.frequency.value=2200; lp.Q.value=0.4;
        master.connect(lp); lp.connect(comp); comp.connect(actx.destination);
        sfx._master=master;
      }
      // Silent buffer nudge helps iOS fully unlock output.
      if(!unlockAudio._done && actx.createBuffer){
        var buf=actx.createBuffer(1,1,actx.sampleRate||44100);
        var src=actx.createBufferSource(); src.buffer=buf;
        src.connect(actx.destination); src.start(0);
        unlockAudio._done=true;
      }
      return actx;
    }catch(e){ return null; }
  }
  function onGesture(){ startMusic(); unlockAudio(); }
  document.addEventListener("pointerdown", onGesture, {once:false});
  document.addEventListener("touchend", onGesture, {once:false});
  document.addEventListener("click", onGesture, {once:false});
  // Soft Apple-like haptic ticks: pure sine, tiny pitch glide,
  // low peak, fast gentle decay. No triangle buzz, nothing harsh.
  function tone(freq, delay, dur, peak, glideTo){
    var t0=actx.currentTime+0.01+delay;
    [[freq,1],[freq*2,0.12]].forEach(function(pair){
      var o=actx.createOscillator(), g=actx.createGain();
      o.type="sine"; o.frequency.setValueAtTime(pair[0], t0);
      if(glideTo) o.frequency.exponentialRampToValueAtTime(glideTo*pair[1]/pair[1]*(pair[0]/freq), t0+dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002,peak*pair[1]), t0+0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
      o.connect(g); g.connect(sfx._master);
      o.start(t0); o.stop(t0+dur+0.05);
    });
  }
  var HAPTICS={tap:8,select:8,highlight:10,try:14,good:[18,45,18],
    checkin:[20,55,20],celebrate:[35,60,35,60,90],
    topic:[45,60,45,60,45,60,130]};
  function sfx(kind){
    if(!soundOn) return;
    try{ if(navigator.vibrate && HAPTICS[kind]) navigator.vibrate(HAPTICS[kind]); }catch(e){}
    try{
      if(!unlockAudio()) return;
      var play=function(){
        if(kind==="good"){ tone(783.99,0,0.22,0.16); tone(987.77,0.09,0.30,0.15); }
        else if(kind==="try"){ tone(392,0,0.26,0.10,349.23); }
        else if(kind==="highlight"){ tone(1046.5,0,0.18,0.11); tone(1318.5,0.07,0.24,0.09); }
        else if(kind==="checkin"){ tone(659.25,0,0.20,0.13); tone(783.99,0.09,0.20,0.13); tone(987.77,0.18,0.32,0.14); }
        else if(kind==="celebrate"||kind==="topic"){
          [659.25,783.99,987.77,1318.5].forEach(function(f,i){ tone(f,i*0.11,0.42,0.15); });
          if(kind==="topic") tone(1567.98,0.48,0.55,0.13);
        }
        else { tone(620,0,0.09,0.10,540); }
      };
      if(actx.state!=="running" && actx.resume){
        var p=actx.resume();
        if(p && p.then) p.then(play).catch(play); else play();
      } else play();
    }catch(e){}
  }
  // Mini celebration: one short pastel confetti/stars burst on finish.
  function celebrateBurst(host, big){
    if(!host) return;
    var old=host.querySelector(".celebration"); if(old) old.remove();
    var wrap=document.createElement("div");
    wrap.className="celebration"; wrap.setAttribute("aria-hidden","true");
    var colors=["#f7e3a1","#f6c9a8","#f3b8c6","#d5c2e8","#aecfe8","#b5ddc0"];
    var n=big?44:28;
    for(var i=0;i<n;i++){
      var s=document.createElement("span");
      s.className="confetti-piece"+(i%4===0?" star":"");
      s.textContent=i%4===0?"\u2605":"";
      s.style.left=((i*37)%100)+"%";
      s.style.background=i%4===0?"transparent":colors[i%colors.length];
      s.style.color=colors[i%colors.length];
      s.style.animationDelay=((i*53)%450)+"ms";
      s.style.setProperty("--drift",(((i*29)%90)-45)+"px");
      wrap.appendChild(s);
    }
    host.appendChild(wrap);
    setTimeout(function(){ wrap.remove(); },2400);
  }
  function syncToggles(){
    var m=document.getElementById("music-toggle"), s=document.getElementById("sound-toggle");
    if(m){ m.textContent = musicOn?"\u266a Music on":"Music off"; m.setAttribute("aria-pressed",musicOn); }
    if(s){ s.textContent = soundOn?"Sound on":"Sound off"; s.setAttribute("aria-pressed",soundOn); }
  }
  function bindToggles(){
    var m=document.getElementById("music-toggle"), s=document.getElementById("sound-toggle");
    if(m) m.onclick=function(){ musicOn=!musicOn; localStorage.setItem("be-music",musicOn?"on":"off"); if(musicOn) startMusic(); else audio.pause(); syncToggles(); };
    if(s) s.onclick=function(){ soundOn=!soundOn; localStorage.setItem("be-sound",soundOn?"on":"off"); syncToggles(); if(soundOn) sfx("tap"); };
    syncToggles();
  }
  document.addEventListener("DOMContentLoaded", bindToggles);

  function myProgress() {
    var me = S.currentStudent(); if (!me) return [];
    return S.progress().filter(function (p) { return p.student_id === me.id; });
  }
  function itemDone(topicId, itemId) {
    return myProgress().filter(function (p) { return p.topic_id === topicId && p.item_id === itemId; })[0] || null;
  }
  function topicStats(topic) {
    var done = 0, points = 0, stars = 0;
    topic.items.forEach(function (it) {
      var p = itemDone(topic.id, it.id);
      if (p) { done++; points += p.score; stars += p.stars; }
    });
    return { done: done, total: topic.items.length, points: points, stars: stars,
      pct: topic.items.length ? Math.round(done / topic.items.length * 100) : 0 };
  }
  function totalStars() { return myProgress().reduce(function (a, p) { return a + (p.stars || 0); }, 0); }
  function totalPoints() { return myProgress().reduce(function (a, p) { return a + (p.score || 0); }, 0); }
  function checkedInToday() {
    var me = S.currentStudent(); if (!me) return false;
    return S.attendance().some(function (a) {
      return a.student_id === me.id && a.date === S.today() && a.status === "present";
    });
  }
  function publishedTopics() { return S.topics().filter(function (t) { return t.published; }); }

  // ---------- Home: full-screen cover for the current module ----------
  var VERSES=[
    ["I am the light of the world.","John 8:12","Where can you shine kindness today?"],
    ["The Sabbath was made for man, not man for the Sabbath.","Mark 2:27","Rest is a gift from God."],
    ["Be strong and courageous... for the LORD your God is with you.","Joshua 1:9","God is with you wherever you go."],
    ["Your word is a lamp to my feet, and a light for my path.","Psalm 119:105","God's word shows the next step."],
    ["I can do all things through Christ, who strengthens me.","Philippians 4:13","Jesus gives strength."],
    ["Let all that you do be done in love.","1 Corinthians 16:14","Love first, always."],
    ["Rejoice in the Lord always.","Philippians 4:4","Joy can grow every day."],
    ["Be kind to one another.","Ephesians 4:32","Kind words matter."],
    ["Trust in the LORD with all your heart.","Proverbs 3:5","Trust God, even when you cannot see."],
    ["The LORD is my shepherd; I shall lack nothing.","Psalm 23:1","God takes care of you."],
    ["Let your light shine before men.","Matthew 5:16","Shine so others see God's goodness."],
    ["God is love.","1 John 4:8","You are loved by God."],
    ["Give thanks to the LORD, for he is good.","Psalm 107:1","What can you thank God for?"],
    ["Jesus said, Let the little children come to me.","Matthew 19:14","Jesus welcomes you."]
  ];
  function viewHome() {
    var me = S.currentStudent();
    var topics = publishedTopics().slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date));});
    var current = topics[0] || null;
    var st = current ? topicStats(current) : {done:0,total:0,stars:0,pct:0};
    var day = Math.floor((Date.now()-new Date(new Date().getFullYear(),0,0))/864e5);
    var verse = VERSES[day % VERSES.length];
    var today = new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
    app.innerHTML =
      '<section class="lib-top"><p class="mono eyebrow">SUNDAY SCHOOL \u00b7 BIBLE EXPLORERS</p><p class="lib-date">'+esc(today)+'</p>'+
      '<span class="star-chip">\u2605 '+totalStars()+'</span><a class="avatar-chip" href="#/me" aria-label="My page">'+esc(me?me.name.charAt(0).toUpperCase():"?")+'</a></section>'+
      '<section class="lib-hero lib-hero-pattern" aria-label="Bible Explorers"><div class="hero-pattern" aria-hidden="true"><svg class="hero-motifs" viewBox="0 0 800 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><radialGradient id="lampGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#EFCE7B" stop-opacity=".55"/><stop offset="100%" stop-color="#EFCE7B" stop-opacity="0"/></radialGradient></defs><circle cx="690" cy="62" r="58" fill="url(#lampGlow)"/><path d="M-20 232 C150 190 250 246 410 208 S650 128 830 168" fill="none" stroke="#EFCE7B" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 18" opacity=".75"/><path d="M-20 248 C170 214 300 258 470 224 S680 158 830 190" fill="none" stroke="#D17089" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 14" opacity=".45"/><g fill="#EFCE7B"><path d="M612 34l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/><path d="M742 118l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" opacity=".85"/><path d="M520 58l2.5 8 8 2.5-8 2.5-2.5 8-2.5-8-8-2.5 8-2.5z" opacity=".7"/><path d="M70 42l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" opacity=".55"/></g><g opacity=".8"><path d="M800 6C716 18 660 52 626 112" fill="none" stroke="#849E15" stroke-width="4" stroke-linecap="round"/><g fill="#CBD183"><ellipse cx="762" cy="18" rx="24" ry="9" transform="rotate(28 762 18)"/><ellipse cx="726" cy="34" rx="24" ry="9" transform="rotate(48 726 34)"/><ellipse cx="692" cy="58" rx="23" ry="9" transform="rotate(66 692 58)"/><ellipse cx="660" cy="86" rx="21" ry="8" transform="rotate(82 660 86)"/></g><g fill="#849E15" opacity=".75"><ellipse cx="748" cy="42" rx="22" ry="8" transform="rotate(-18 748 42)"/><ellipse cx="706" cy="66" rx="22" ry="8" transform="rotate(4 706 66)"/><ellipse cx="670" cy="96" rx="20" ry="8" transform="rotate(28 670 96)"/></g><circle cx="716" cy="52" r="7" fill="#92A2A6"/><circle cx="682" cy="80" r="6" fill="#92A2A6"/></g><g opacity=".55"><path d="M-6 258C52 238 92 210 116 168" fill="none" stroke="#849E15" stroke-width="4" stroke-linecap="round"/><g fill="#CBD183"><ellipse cx="28" cy="238" rx="21" ry="8" transform="rotate(-32 28 238)"/><ellipse cx="58" cy="216" rx="21" ry="8" transform="rotate(-52 58 216)"/><ellipse cx="86" cy="192" rx="19" ry="8" transform="rotate(-72 86 192)"/></g></g><g transform="translate(618 150)" opacity=".95"><path d="M62 18C44 4 22 0 2 6v58c20-6 42-2 60 12 18-14 40-18 60-12V6c-20-6-42-2-60 12z" fill="rgba(211,194,205,.14)" stroke="#D3C2CD" stroke-width="3" stroke-linejoin="round"/><path d="M62 18v58" stroke="#D3C2CD" stroke-width="3"/><path d="M14 20c14-3 28 0 38 7M14 34c14-3 28 0 38 7M72 27c10-7 24-10 38-7M72 41c10-7 24-10 38-7" fill="none" stroke="#F8CABA" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M62-22l5 14 14 5-14 5-5 14-5-14-14-5 14-5z" fill="#EFCE7B"/></g><g transform="translate(690 42)" opacity=".95"><path d="M0-16c7 9 10 14 10 20a10 10 0 1 1-20 0c0-6 3-11 10-20z" fill="#E1903E"/><path d="M-16 24h32l-6 10h-20z" fill="#B28622"/><path d="M0 34v8M-12 46h24" stroke="#B28622" stroke-width="4" stroke-linecap="round"/></g></svg></div>'+
      '<div class="lib-hero-copy"><span class="chip mustard">\u2605 Welcome, explorer</span><h1 class="lib-title">Bible Explorers</h1>'+
      '<p class="lib-note mono">a new adventure every week</p><p class="lib-side mono">stories \u00b7 games \u00b7 stars</p>'+
      '</div></section>'+
      '<section class="verse-panel home-verse"><p class="mono eyebrow">VERSE OF THE DAY</p><blockquote>\u201c'+esc(verse[0])+'\u201d</blockquote><p class="verse-ref">'+esc(verse[1])+'</p><p class="verse-think">'+esc(verse[2])+'</p></section>'+
      (me
        ? '<section class="lib-card pastel-1 home-checkin"><h2 class="lib-h">Hi, '+esc(me.name)+'!</h2><p><span class="chip">\u2605 '+totalStars()+' stars</span> <span class="chip">'+totalPoints()+' points</span></p>'+
          (checkedInToday()?'<p class="feedback good">\u2713 You are checked in for today</p>':'<button class="btn big" id="checkin" type="button">\u270b I\'m here today!</button>')+
          '<p class="small">Not you? <a href="#/me">Switch name</a></p></section>'
        : '<section class="lib-card pastel-1 home-checkin"><h2 class="lib-h">What\'s your name, explorer?</h2><label for="name">Your name</label><input id="name" autocomplete="name" placeholder="Type your name"><button class="btn big" id="start" type="button">Start \u2192</button></section>')+
      (current?'<h2 class="home-sec">this week</h2><a class="visual-card visual-big" href="#/topic/'+current.id+'">'+sceneImg(topicImage(current),current.title,"visual-img")+'<span class="visual-copy"><span class="visual-meta">'+esc(fmtDate(current.date))+' \u00b7 '+st.done+'/'+st.total+' done \u00b7 \u2605 '+st.stars+'/'+(st.total*3)+'</span><span class="visual-title">'+esc(current.title)+'</span><span class="progress"><span style="width:'+st.pct+'%"></span></span></span></a>':"")+
      '<h2 class="home-sec">explore</h2><div class="visual-grid">'+
      topics.map(function(tp){var ts=topicStats(tp);return '<a class="visual-card" href="#/topic/'+tp.id+'">'+sceneImg(topicImage(tp),tp.title,"visual-img")+'<span class="visual-copy"><span class="visual-title small-title">'+esc(tp.title)+'</span><span class="visual-meta">'+ts.done+'/'+ts.total+' \u00b7 \u2605 '+ts.stars+'</span></span></a>';}).join("")+
      '<a class="visual-card" href="#/bible">'+sceneImg("images/kid-storybook.jpg","Read the Bible","visual-img")+'<span class="visual-copy"><span class="visual-title small-title">read the Bible</span><span class="visual-meta">every book, every chapter</span></span></a>'+
      '<a class="visual-card" href="#/lessons">'+sceneImg("images/kid-celebration.jpg","Lessons","visual-img")+'<span class="visual-copy"><span class="visual-title small-title">lessons</span><span class="visual-meta">past weeks</span></span></a></div>'+
      '<div class="float-toggles"><button type="button" id="music-toggle" class="float-toggle" aria-label="Music on or off">\u266a Music</button><button type="button" id="sound-toggle" class="float-toggle" aria-label="Sound on or off">Sound</button></div>';
    bindToggles();
    var startBtn=document.getElementById("start");
    if(startBtn){ var nameInput=document.getElementById("name");
      var begin=async function(){ var name=nameInput.value; if(!name.trim()){toast("Type your name first.");nameInput.focus();return;}
        await S.ensureStudent(name); await S.checkIn(S.currentStudent()); sfx("checkin"); toast("Welcome, "+name.trim()+"! You are checked in."); render(); };
      startBtn.onclick=begin; nameInput.onkeydown=function(e){if(e.key==="Enter")begin();};
    }
    var ci=document.getElementById("checkin");
    if(ci) ci.onclick=async function(){ await S.checkIn(me); sfx("checkin"); toast("Checked in. Welcome!"); render(); };
  }

  function urlBase64ToUint8Array(base64String) {
    var padding = "=".repeat((4 - base64String.length % 4) % 4);
    var base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    var raw = atob(base64); var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function requestNotifyPermission() {
    var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "");
    var standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      toast(isIOS && !standalone
        ? "iPhone: tap Share, Add to Home Screen, open the app from there, then tap Allow notifications."
        : "This browser cannot do phone alerts. In-app bell alerts still work.");
      return;
    }
    try {
      var perm = await Notification.requestPermission();
      if (perm !== "granted") { toast("Notifications are off. You can still see alerts with the bell."); return; }
      var reg = await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if (!sub) {
        var key = (window.BE_CONFIG || {}).VAPID_PUBLIC_KEY;
        if (!key) { toast("Push is not set up yet. In-app alerts still work."); return; }
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
      }
      var r = await S.savePushSubscription(sub);
      if (r && r.error) { toast("Almost there — push setup is not finished on the server yet. Bell alerts still work."); return; }
      try { localStorage.setItem("be:pushOn", "1"); } catch (e) {}
      toast("Phone alerts are on. You will be notified when new material opens.");
    } catch (e) {
      toast(isIOS && !standalone
        ? "iPhone: add this app to your Home Screen first, open it from there, then allow notifications."
        : "Could not turn on phone alerts here. Bell alerts still work.");
    }
  }
  function browserNotify(title, body) {
    if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
      try { new Notification(title, { body: body, icon: "icons/icon-192.png" }); } catch (e) {}
    }
  }

  // ---------- Topics (includes lesson dates) ----------
  function viewTopics() {
    var teacher = S.teacherUnlocked();
    var topics = S.topics().filter(function(t){return t.published||teacher;}).slice().sort(function(a,b){return String(a.date).localeCompare(String(b.date));});
    app.innerHTML = '<h1 class="page-title lib-h">The topic puzzle</h1><p class="lede">Every major topic is a puzzle piece. Collect them all.</p><div class="puzzle-grid">' +
      topics.map(function(tp,ti){ var st=topicStats(tp);
        return '<a class="puzzle-piece pastel-'+(ti%7)+'" href="#/topic/'+tp.id+'"><span class="puzzle-knob" aria-hidden="true"></span>'+sceneImg(topicImage(tp),tp.title,"puzzle-img")+
        '<span class="row-meta">PIECE '+(ti+1)+' \u00b7 '+esc(fmtDate(tp.date))+(tp.published?"":" \u00b7 Draft \u2014 teacher only")+'</span><span class="row-title">'+esc(tp.title)+'</span>'+
        '<span class="row-meta">'+esc(tp.subtitle||"")+' \u00b7 '+esc(tp.portion||"")+'</span><span class="progress"><span style="width:'+st.pct+'%"></span></span>'+
        '<span class="row-meta">'+(st.done===st.total&&st.total?"\u2713 Piece collected":"Play now")+' \u00b7 \u2605 '+st.stars+'/'+(st.total*3)+' \u00b7 '+st.done+'/'+st.total+' done</span></a>';
      }).join("") +
      '<div class="puzzle-piece pastel-empty"><span class="puzzle-knob" aria-hidden="true"></span><span class="row-title">The next piece is coming</span><span class="row-meta">New material will appear here.</span></div></div>';
  }

  function viewTopic(id) {
    var topic = S.topics().filter(function (t) { return t.id === id; })[0];
    if (!topic || (!topic.published && !S.teacherUnlocked())) {
      app.innerHTML = '<div class="notice warn">This topic is not open yet.</div><p><a href="#/topics">← Back to topics</a></p>'; return;
    }
    var st = topicStats(topic);
    var nextItem = topic.items.filter(function (it) { return !itemDone(topic.id, it.id); })[0];
    app.innerHTML = '<p><a class="back" href="#/topics">← Topics</a></p>' +
      '<article class="ed-head"><div class="ed-copy">' +
      '<p class="ed-folio mono">' + esc(topic.portion || "") + (topic.date ? " · " + esc(fmtDate(topic.date)) : "") + '</p>' +
      '<h1 class="ed-title">' + esc(topic.title) + '</h1><p class="ed-standfirst">' + esc(topic.subtitle || "") + '</p>' +
      (topic.verse ? '<blockquote class="ed-pullquote"><p>“' + esc(topic.verse.text) + '”</p><cite class="mono">' + esc(topic.verse.ref) + '</cite></blockquote>' : "") +
      '<div class="progress"><div style="width:' + st.pct + '%"></div></div>' +
      '<p class="mono">' + st.done + " OF " + st.total + ' STORIES DONE · ' + st.points + ' POINTS · ' + st.stars + ' STARS</p>' +
      (nextItem ? '<div class="btn-row"><a class="btn big" href="#/item/' + topic.id + '/' + nextItem.id + '">' +
        (st.done ? "Continue: " : "Start: ") + esc(nextItem.title) + ' →</a></div>'
        : '<p class="feedback good">✓ You finished this topic. Well done!</p>') +
      '</div><figure class="ed-figure">' + sceneImg(topicImage(topic), topic.title, "ed-img") +
      '<figcaption class="ed-caption">' + esc(topic.layout === "adventure-map" ? "The adventure trail: seven days, one stop at a time." : topic.title + (topic.portion ? ' · ' + topic.portion : '')) + '</figcaption></figure></article>' +
      (topic.layout === "adventure-map"
        ? '<div class="creation-trail">' + topic.items.map(function (it, i) {
            var p = itemDone(topic.id, it.id);
            return '<span class="creation-stone' + (p ? " done" : "") + '">' + (p ? "\u2605" : (i + 1)) + '</span>' + (i < 6 ? '<span class="creation-link"></span>' : '');
          }).join("") + '</div>' +
          '<div class="creation-carousel">' + topic.items.map(function (it, i) {
            var p = itemDone(topic.id, it.id);
            var short = it.title.replace(/^Day \d+ \u2014 /, "");
            return '<a class="creation-card pastel-' + (i % 7) + '" href="#/item/' + topic.id + '/' + it.id + '">' +
              sceneImg(itemImage(topic, it), it.title, "creation-big") +
              '<span class="creation-body"><span class="row-meta">DAY ' + (i + 1) + ' OF 7 \u00b7 ' + esc(it.portion).toUpperCase() + '</span>' +
              '<span class="row-title">' + esc(short) + '</span>' +
              '<span class="row-meta">' + (p ? "\u2713 Done \u00b7 " + "\u2605".repeat(p.stars) : "Read \u00b7 Quiz \u00b7 \u25b6 Play game") + '</span></span></a>';
          }).join("") + '</div>' +
          '<p class="lede trail-lede">\u2194 Swipe through the seven days. Tap a day to read, quiz and play.</p>'
        : '<h2 class="section-head">The Stories</h2>' +
      '<div class="list-card tinted-list">' + topic.items.map(function (it, i) {
        var p = itemDone(topic.id, it.id);
        return '<a class="list-row tint-' + (i % 7) + '" href="#/item/' + topic.id + '/' + it.id + '">' + sceneImg(itemImage(topic, it), it.title, "row-thumb") +
          '<span class="row-main"><span class="row-meta">Story ' + (i + 1) + ' · ' + esc(it.portion) + '</span>' +
          '<span class="row-title">' + esc(it.title) + '</span>' +
          '<span class="row-meta">' + (p ? "Done · " + p.score + "/" + p.max_score + " · " + "★".repeat(p.stars) : "Not done yet") + '</span></span>' +
          (p ? '<span class="done-dot">✓</span>' : '<span class="row-chev">›</span>') + "</a>";
      }).join("") + "</div>");
  }

  // ---------- Item: story + questions + game ----------
  function viewItem(topicId, itemId) {
    var topic = S.topics().filter(function (t) { return t.id === topicId; })[0];
    var item = topic && topic.items.filter(function (i) { return i.id === itemId; })[0];
    if (!topic || !item) { app.innerHTML = '<div class="notice warn">Story not found.</div>'; return; }
    if (!S.currentStudent()) {
      app.innerHTML = '<div class="notice">Tell us your name on the Home page first, so your stars are saved.</div>' +
        '<div class="btn-row"><a class="btn" href="#/home">Go to Home</a></div>'; return;
    }
    var state = { qScore: 0, qAnswered: 0, gameScore: null, gameMax: 0 };
    var qMax = item.questions.length * 10;

    var storyNo = topic.items.indexOf(item) + 1;
    app.innerHTML = '<p><a class="back" href="#/topic/' + topic.id + '">← ' + esc(topic.title) + '</a></p>' +
      '<article class="ed-head"><div class="ed-copy">' +
      '<p class="ed-folio mono">' + (topic.layout === "adventure-map" ? "DAY " + storyNo + " OF 7" : "STORY " + storyNo) + ' · STEP 1 · READ · ' + esc(item.portion).toUpperCase() + '</p>' +
      '<h1 class="ed-title">' + esc(item.title) + '</h1>' +
      '<p class="ed-standfirst">' + esc(topic.title) + '</p></div>' +
      '<figure class="ed-figure">' + sceneImg(itemImage(topic,item), item.title, "ed-img") +
      '<figcaption class="ed-caption">' + esc(item.imageCaption || (item.title + ' · ' + item.portion)) + '</figcaption></figure></article>' +
      '<section class="ed-story"><div class="ed-columns"><p class="story-text dropcap">' + esc(item.story) + '</p>' +
      (topic.verse ? '<blockquote class="ed-pullquote"><p>“' + esc(topic.verse.text) + '”</p><cite class="mono">' + esc(topic.verse.ref) + '</cite></blockquote>' : "") +
      '</div>' +
      (item.image2 ? '<figure class="story-figure ed-figure small-fig">' + sceneImg(item.image2, item.image2Caption || item.title, "story-img ed-img") +
        (item.image2Caption ? '<figcaption class="ed-caption">' + esc(item.image2Caption) + '</figcaption>' : "") + '</figure>' : "") +
      '<div class="btn-row">' + readPortionBtn(item.portion) + '</div></section>' +
      '<section class="card tint-3 ed-step"><p class="mono eyebrow">STEP 2</p><h2 class="card-title">Questions</h2><p class="small">Tap one answer for each question.</p><div id="questions"></div></section>' +
      '<section class="puzzle-card"><div class="puzzle-masthead"><p class="puzzle-kicker mono">STEP 3 · PLAY · THE PUZZLE PAGE</p>' +
      '<h2 class="puzzle-title">' + esc(item.game.title) + '</h2><span class="starburst" aria-hidden="true">PLAY!</span></div><div id="game"></div></section>' +
      '<section class="card tint-2 ed-step" id="finish-card"><p class="mono eyebrow">STEP 4</p><h2 class="card-title">Finish</h2>' +
      '<p id="finish-text">Answer the questions and play the game, then tap Finish.</p>' +
      '<div class="btn-row"><button class="btn big" id="finish" disabled>Finish and collect stars</button></div></section>';

    function maybeEnable() {
      var done = state.qAnswered === item.questions.length && state.gameScore !== null;
      document.getElementById("finish").disabled = !done;
      if (done) document.getElementById("finish-text").textContent =
        "Ready! Questions " + state.qScore + "/" + qMax + " · Game " + state.gameScore + "/" + state.gameMax + ".";
    }

    // Questions (instant feedback, one try each)
    var qBox = document.getElementById("questions");
    item.questions.forEach(function (q, qi) {
      var wrap = document.createElement("div");
      wrap.className = "q-block"; wrap.innerHTML = "<h3><span class=\"q-num\">" + (qi + 1) + "</span> " + esc(q.q) + "</h3>";
      var fb = document.createElement("p"); fb.className = "feedback";
      q.options.forEach(function (opt, oi) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "option"; b.textContent = opt;
        b.onclick = function () {
          if (wrap.dataset.done) return; wrap.dataset.done = "1"; state.qAnswered++;
          var right = oi === q.answer;
          if (right) state.qScore += 10;
          markOptions(wrap,q.answer,b,right);
          sfx(right?"good":"try"); if(right) starBurst(b); fb.textContent = right ? ((q.cheer||"Correct!")+" +10 points") : "Good try, explorer! The correct answer is “"+q.options[q.answer]+"” — marked green with a ✓.";
          fb.className = "feedback " + (right ? "good" : "try");
          maybeEnable();
        };
        wrap.appendChild(b);
      });
      wrap.appendChild(fb); qBox.appendChild(wrap);
    });

    renderGame(document.getElementById("game"), item.game, function (score, max) {
      state.gameScore = score; state.gameMax = max; maybeEnable();
    });

    document.getElementById("finish").onclick = async function () {
      var me = S.currentStudent();
      var score = state.qScore + state.gameScore;
      var max = qMax + state.gameMax;
      var row = await S.saveProgress(me, topic.id, item.id, score, max);
      await S.notify("teacher", me.name + " finished a story",
        me.name + " finished “" + item.title + "” (" + topic.title + ") with " + score + "/" + max +
        " points and " + row.stars + " star" + (row.stars === 1 ? "" : "s") + ".");
      var st = topicStats(topic);
      if (st.done === st.total) {
        await S.notify("teacher", me.name + " finished a whole topic!",
          me.name + " completed all of “" + topic.title + "” — " + st.points + " points, " + st.stars + " stars.");
      }
      var topicDone = st.done === st.total;
      sfx(topicDone ? "topic" : "celebrate");
      toast("Well done! " + score + "/" + max + " points · " + "★".repeat(row.stars));
      var fc=document.getElementById("finish-card");
      fc.innerHTML='<img class="scene ed-img finish-img" src="' + asset("images/celebration.jpg") + '" alt="Celebration bunting painting">' +
        '<p class="confetti" aria-hidden="true">★ ● ★ ● ★ ● ★</p><h2 class="card-title">Well done, explorer!</h2><p class="stars" style="font-size:22px">'+"★".repeat(row.stars)+'</p>' +
        '<p>'+score+'/'+max+' points. Your teacher can see your stars.</p>' +
        '<div class="btn-row"><a class="btn" href="#/topic/'+topic.id+'">Back to the topic</a></div>';
      celebrateBurst(fc, topicDone);
      fc.scrollIntoView();
    };
  }

  // ---------- Games. Each calls done(score, max) once. ----------

  // Forgiving typed answers: case, spaces, punctuation, singular/plural
  // and common verb forms never mark a child wrong (FRUITS = FRUIT).
  function typedNorm(v){return String(v||"").toLowerCase().trim().replace(/['’]/g,"").replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();}
  function typedVariants(v){
    var base=typedNorm(v), out={}, words=base.split(" ");
    function add(x){if(x)out[x]=1;}
    add(base); add(base.replace(/ /g,""));
    words.forEach(function(w,i){
      var forms=[w];
      if(/ies$/.test(w))forms.push(w.slice(0,-3)+"y");
      if(/es$/.test(w))forms.push(w.slice(0,-2));
      if(/s$/.test(w)&&!/ss$/.test(w))forms.push(w.slice(0,-1));
      if(/ied$/.test(w))forms.push(w.slice(0,-3)+"y");
      if(/ed$/.test(w)){forms.push(w.slice(0,-2));forms.push(w.slice(0,-1));}
      if(/ing$/.test(w)){forms.push(w.slice(0,-3));forms.push(w.slice(0,-3)+"e");}
      forms.slice().forEach(function(f){
        forms.push(f+"s",f+"es",f+"d",f+"ed",f+"ing");
        if(/e$/.test(f))forms.push(f.slice(0,-1)+"ing");
        if(/y$/.test(f))forms.push(f.slice(0,-1)+"ies",f.slice(0,-1)+"ied");
      });
      forms.forEach(function(f){var c=words.slice();c[i]=f;add(c.join(" "));add(c.join(""));});
    });
    return out;
  }
  function typedMatch(input,answer){
    var a=typedNorm(answer), i=typedNorm(input);
    if(!i)return false;
    if(i===a||i.replace(/ /g,"")===a.replace(/ /g,""))return true;
    var av=typedVariants(answer), iv=typedVariants(input);
    return !!(av[i]||av[i.replace(/ /g,"")]||iv[a]||iv[a.replace(/ /g,"")]);
  }
  function markOptions(wrap,correctIdx,clickedBtn,right){
    var opts=wrap.querySelectorAll(".option");
    opts.forEach(function(o,idx){
      o.disabled=true;
      if(idx===correctIdx){o.classList.add("correct");o.classList.remove("wrong");if(o.textContent.indexOf("✓")!==0)o.textContent="✓ "+o.textContent;}
      else if(o===clickedBtn&&!right){o.classList.add("wrong");if(o.textContent.indexOf("✕")!==0)o.textContent="✕ "+o.textContent;}
    });
  }

  function renderGame(box, game, done) {
    if (game.type === "quiz") return gameQuiz(box, game, done);
    if (game.type === "unscramble") return gameUnscramble(box, game, done);
    if (game.type === "wordsearch") return gameWordSearch(box, game, done);
    if (game.type === "fillblank") return gameFillBlank(box, game, done);
    if (game.type === "crossword") return gameCrossword(box, game, done);
    if (game.type === "matching") return gameMatching(box, game, done);
    if (game.type === "sequence") return gameSequence(box, game, done);
    box.innerHTML = "<p>Game coming soon.</p>"; done(0, 0);
  }

  function gameQuiz(box, game, done) {
    var score = 0, answered = 0;
    game.questions.forEach(function (q, qi) {
      var wrap = document.createElement("div");
      wrap.className = "q-block"; wrap.innerHTML = "<h3><span class=\"q-num\">" + (qi + 1) + "</span> " + esc(q.q) + "</h3>";
      var fb = document.createElement("p"); fb.className = "feedback";
      q.options.forEach(function (opt, oi) {
        var b = document.createElement("button"); b.type = "button"; b.className = "option"; b.textContent = opt;
        b.onclick = function () {
          if (wrap.dataset.done) return; wrap.dataset.done = "1"; answered++;
          if (oi === q.answer) score += 10;
          markOptions(wrap,q.answer,b,oi===q.answer);
          fb.textContent = oi === q.answer ? "Correct! +10" : "Good try! The correct answer is “"+q.options[q.answer]+"” — marked green with a ✓.";
          sfx(oi === q.answer ? "good" : "try"); if (oi === q.answer) starBurst(b);
          if (answered === game.questions.length) done(score, game.questions.length * 10);
        };
        wrap.appendChild(b);
      });
      wrap.appendChild(fb); box.appendChild(wrap);
    });
  }

  function gameUnscramble(box, game, done) {
    var score = 0, checked = 0;
    box.innerHTML = "<p>Unscramble each word. Use the clue!</p>";
    game.words.forEach(function (w) {
      var wrap = document.createElement("div");
      wrap.className = "clue-block"; wrap.innerHTML = '<h3 class="scrambled">' + esc(w.scrambled) + '</h3><p class="small">' + esc(w.hint) + "</p>";
      var input = document.createElement("input"); input.setAttribute("aria-label", "Your answer");
      input.autocapitalize = "characters";
      var fb = document.createElement("p"); fb.className = "feedback";
      var b = document.createElement("button"); b.type = "button"; b.className = "btn secondary small"; b.textContent = "Check";
      b.onclick = function () {
        if (wrap.dataset.done) return; wrap.dataset.done = "1"; checked++;
        var right = typedMatch(input.value,w.answer);
        if (right) score += 10;
        fb.textContent = right ? "Correct! +10" : "The word was " + w.answer + ".";
        fb.className = "feedback " + (right ? "good" : "try");
        if (checked === game.words.length) done(score, game.words.length * 10);
      };
      wrap.appendChild(input);
      var row = document.createElement("div"); row.className = "btn-row"; row.appendChild(b); wrap.appendChild(row);
      wrap.appendChild(fb); box.appendChild(wrap);
    });
  }

  function gameWordSearch(box, game, done) {
    // Deterministic 9x9 grid; words placed across rows, filler letters fixed.
    var size = 9, filler = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    var grid = [];
    for (var r = 0; r < size; r++) { grid.push([]); for (var c = 0; c < size; c++) grid[r].push(filler[(r * 7 + c * 11 + 3) % 26]); }
    game.words.forEach(function (w, i) {
      var row = i * 2 % size, start = (i * 2) % Math.max(1, size - w.length + 1);
      for (var k = 0; k < w.length && start + k < size; k++) grid[row][start + k] = w[k];
    });
    var found = {}, selected = [];
    box.innerHTML = "<p>Tap the letters of each word in order, then tap Check word.</p>" +
      '<p id="ws-words">' + game.words.map(function (w) { return '<span class="chip" data-w="' + w + '">' + w + "</span>"; }).join("") + "</p>" +
      '<p class="mono" id="ws-sel">Selected: —</p>';
    var g = document.createElement("div"); g.className = "ws-grid";
    g.style.gridTemplateColumns = "repeat(" + size + ",1fr)";
    grid.forEach(function (rowArr, r) {
      rowArr.forEach(function (ch, c) {
        var b = document.createElement("button"); b.type = "button"; b.className = "ws-cell"; b.textContent = ch;
        b.onclick = function () {
          if (b.classList.contains("found")) return;
          if (b.classList.contains("sel")) { b.classList.remove("sel"); selected = selected.filter(function (x) { return x !== b; }); }
          else { b.classList.add("sel"); selected.push(b); }
          document.getElementById("ws-sel").textContent = "Selected: " + (selected.map(function (x) { return x.textContent; }).join("") || "—");
        };
        g.appendChild(b);
      });
    });
    box.appendChild(g);
    var fb = document.createElement("p"); fb.className = "feedback";
    var check = document.createElement("button"); check.type = "button"; check.className = "btn secondary"; check.textContent = "Check word";
    var give = document.createElement("button"); give.type = "button"; give.className = "btn secondary"; give.textContent = "I am finished searching";
    var finished = false;
    function finish() {
      if (finished) return; finished = true;
      var n = Object.keys(found).length;
      fb.textContent = "You found " + n + " of " + game.words.length + " words.";
      done(n * 10, game.words.length * 10);
    }
    check.onclick = function () {
      var word = selected.map(function (x) { return x.textContent; }).join("");
      if (game.words.indexOf(word) !== -1 && !found[word]) {
        found[word] = true;
        selected.forEach(function (x) { x.classList.remove("sel"); x.classList.add("found"); });
        var chip = box.querySelector('[data-w="' + word + '"]'); if (chip) chip.classList.add("done");
        fb.textContent = "Found " + word + "! +10"; fb.className = "feedback good";
      } else {
        selected.forEach(function (x) { x.classList.remove("sel"); });
        fb.textContent = "Not one of the words. Try again!"; fb.className = "feedback try";
      }
      selected = []; document.getElementById("ws-sel").textContent = "Selected: —";
      if (Object.keys(found).length === game.words.length) finish();
    };
    give.onclick = finish;
    var row = document.createElement("div"); row.className = "btn-row"; row.appendChild(check); row.appendChild(give);
    box.appendChild(row); box.appendChild(fb);
  }

  function gameFillBlank(box, game, done) {
    var score = 0, answered = 0;
    box.innerHTML = '<p class="puzzle-verse">"' + esc(game.verse) + '"</p><p>Tap the right word for each blank.</p>';
    game.blanks.forEach(function (blank, bi) {
      var wrap = document.createElement("div");
      wrap.className = "clue-block"; wrap.innerHTML = "<p class=\"clue-label\"><span class=\"q-num\">" + (bi + 1) + "</span> Blank " + (bi + 1) + "</p>";
      var fb = document.createElement("p"); fb.className = "feedback";
      blank.options.forEach(function (opt, oi) {
        var b = document.createElement("button"); b.type = "button"; b.className = "option"; b.textContent = opt;
        b.onclick = function () {
          if (wrap.dataset.done) return; wrap.dataset.done = "1"; answered++;
          var right = opt === blank.answer;
          if (right) score += 10;
          markOptions(wrap,blank.options.indexOf(blank.answer),b,right);
          fb.className = "feedback " + (right ? "good" : "try");
          fb.textContent = right ? "Correct! +10" : "Good try! The correct word is “" + blank.answer + "” — marked green with a ✓.";
          if (answered === game.blanks.length) done(score, game.blanks.length * 10);
        };
        wrap.appendChild(b);
      });
      wrap.appendChild(fb); box.appendChild(wrap);
    });
  }

  function gameCrossword(box, game, done) {
    var score = 0, checked = 0;
    box.innerHTML = "<p>Read each clue and type the word. The boxes show how many letters.</p>";
    game.clues.forEach(function (clue) {
      var wrap = document.createElement("div");
      wrap.className = "clue-block"; wrap.innerHTML = "<h3>" + esc(clue.clue) + '</h3><p class="letter-boxes" aria-hidden="true">' + "<span></span>".repeat(clue.answer.length) + "</p>";
      var input = document.createElement("input"); input.autocapitalize = "characters"; input.setAttribute("aria-label", "Your answer");
      var fb = document.createElement("p"); fb.className = "feedback";
      var b = document.createElement("button"); b.type = "button"; b.className = "btn secondary small"; b.textContent = "Check";
      b.onclick = function () {
        if (wrap.dataset.done) return; wrap.dataset.done = "1"; checked++;
        var right = typedMatch(input.value,clue.answer);
        if (right) score += 10;
        fb.textContent = right ? "Correct! +10" : "The word was " + clue.answer + ".";
        fb.className = "feedback " + (right ? "good" : "try");
        if (checked === game.clues.length) done(score, game.clues.length * 10);
      };
      wrap.appendChild(input);
      var row = document.createElement("div"); row.className = "btn-row"; row.appendChild(b); wrap.appendChild(row);
      wrap.appendChild(fb); box.appendChild(wrap);
    });
  }

  function gameMatching(box, game, done) {
    var rights = game.pairs.map(function (p) { return p.right; });
    // Fixed shuffle (reverse + rotate) so it is the same every load.
    rights = rights.slice().reverse();
    var selectedLeft = null, matched = 0, tries = 0;
    box.innerHTML = "<p>Tap a word on the left, then tap what it means on the right.</p>";
    var grid = document.createElement("div"); grid.className = "match-grid";
    var leftCol = document.createElement("div"), rightCol = document.createElement("div");
    leftCol.className = "match-col"; rightCol.className = "match-col";
    var fb = document.createElement("p"); fb.className = "feedback";
    game.pairs.forEach(function (p) {
      var b = document.createElement("button"); b.type = "button"; b.className = "option"; b.textContent = p.left;
      b.onclick = function () {
        if (b.disabled) return;
        leftCol.querySelectorAll(".option").forEach(function (x) { x.classList.remove("selected"); });
        b.classList.add("selected"); selectedLeft = { pair: p, btn: b }; sfx("tap");
      };
      leftCol.appendChild(b);
    });
    rights.forEach(function (r) {
      var b = document.createElement("button"); b.type = "button"; b.className = "option"; b.textContent = r;
      b.onclick = function () {
        if (!selectedLeft || b.disabled) { fb.textContent = "Tap a left word first."; return; }
        tries++;
        if (selectedLeft.pair.right === r) {
          matched++; b.disabled = true; selectedLeft.btn.disabled = true;
          selectedLeft.btn.classList.remove("selected"); selectedLeft.btn.classList.add("correct");
          b.classList.add("correct"); sfx("good"); fb.textContent = "Matched!"; fb.className = "feedback good";
          selectedLeft = null;
          if (matched === game.pairs.length) {
            var score = Math.max(10, game.pairs.length * 10 - (tries - game.pairs.length) * 2);
            fb.textContent = "All matched! " + score + " points.";
            done(score, game.pairs.length * 10);
          }
        } else { sfx("try"); fb.textContent = "Not that one. Try again!"; fb.className = "feedback try"; }
      };
      rightCol.appendChild(b);
    });
    grid.appendChild(leftCol); grid.appendChild(rightCol);
    box.appendChild(grid); box.appendChild(fb);
  }

  function gameSequence(box, game, done) {
    // Display shuffled (fixed order), tap in correct story order.
    var order = game.steps.map(function (s, i) { return { text: s, idx: i }; });
    var shuffled = order.slice(1).concat(order.slice(0, 1)).reverse();
    var next = 0, mistakes = 0;
    box.innerHTML = "<p>Tap the story steps in the right order, 1 to " + game.steps.length + ".</p>";
    var fb = document.createElement("p"); fb.className = "feedback";
    shuffled.forEach(function (step) {
      var b = document.createElement("button"); b.type = "button"; b.className = "option seq-item";
      b.innerHTML = '<span class="seq-num">?</span><span>' + esc(step.text) + "</span>";
      b.onclick = function () {
        if (b.disabled) return;
        if (step.idx === next) {
          next++; b.disabled = true; b.classList.add("correct");
          b.querySelector(".seq-num").textContent = next;
          fb.textContent = next === game.steps.length ? "Perfect order!" : "Yes! What happens next?";
          fb.className = "feedback good";
          if (next === game.steps.length) {
            done(Math.max(10, game.steps.length * 10 - mistakes * 2), game.steps.length * 10);
          }
        } else { mistakes++; fb.textContent = "Not yet — think about what happened first."; fb.className = "feedback try"; }
      };
      box.appendChild(b);
    });
    box.appendChild(fb);
  }

  function viewLessons(){
    var teacher=S.teacherUnlocked();
    var topics=S.topics().filter(function(t){return t.published||teacher;}).slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date));});
    app.innerHTML='<h1 class="page-title lib-h">My lessons</h1><p class="lede">Your lesson history, newest first.</p>'+
      '<section class="lib-card pastel-2 spot">'+sceneImg("images/kid-celebration.jpg","Lesson history","spot-img")+'<span><span class="chip mustard">Lesson history</span></span></section>'+
      topics.map(function(tp){ var st=topicStats(tp); var d=new Date(tp.date+"T00:00:00");
        return '<a class="lib-card lesson-card" href="#/topic/'+tp.id+'"><span class="date-tile"><strong>'+(tp.date&&!isNaN(d)?d.getDate():"\u2605")+'</strong><small>'+(tp.date&&!isNaN(d)?d.toLocaleDateString("en-GB",{month:"short"})+" "+d.getFullYear():"Draft")+'</small></span><span><span class="row-meta">'+esc(fmtDate(tp.date))+'</span><span class="row-title">'+esc(tp.title)+'</span><span class="row-meta">'+esc(tp.portion||"")+'</span>'+(tp.verse?'<span class="row-meta">\u201c'+esc(tp.verse.text)+'\u201d \u2014 '+esc(tp.verse.ref)+'</span>':"")+'<span class="row-meta">'+st.done+'/'+st.total+' done \u00b7 \u2605 '+st.stars+'</span></span></a>';
      }).join("");
  }

  // ---------- Notifications ----------
  function viewNotifications() {
    var teacher = S.teacherUnlocked();
    var list = S.notifications().filter(function (n) {
      return teacher || n.audience === "students" || n.audience === "all";
    });
    app.innerHTML = pageHead("ALERTS", "Alerts", "New material and finished stories land here.") +
      (list.length ? list.map(function (n) {
        return '<section class="card"><p class="mono eyebrow">' + esc(new Date(n.created_at).toLocaleString()) +
          ' · FOR ' + esc(String(n.audience).toUpperCase()) + '</p><h3>' + esc(n.title) + '</h3><p>' + esc(n.body) + "</p></section>";
      }).join("") : emptyState("No alerts yet. New material will appear here.")) +
      '<div class="btn-row"><button class="btn secondary" id="mark-read">Mark all as read</button>' +
      '<button class="btn secondary" id="notify-perm2">Allow notifications</button></div>';
    document.getElementById("mark-read").onclick = function () {
      S.markNotificationsRead(teacher ? "teacher" : ((S.currentStudent() || {}).id || "student"));
      updateBell(); toast("All caught up.");
    };
    document.getElementById("notify-perm2").onclick = requestNotifyPermission;
  }

  function updateBell() {
    var who = S.teacherUnlocked() ? "teacher" : ((S.currentStudent() || {}).id || "student");
    var n = S.unreadCount(who);
    var el = document.getElementById("bell-count");
    el.hidden = n === 0; el.textContent = n > 9 ? "9+" : n;
  }
  document.getElementById("bell").onclick = function () { location.hash = "#/notifications"; };

  // ---------- Teacher ----------
  function viewTeacher() {
    if (!S.teacherUnlocked()) {
      app.innerHTML = pageHead("TEACHER", "Teacher", "Welcome back, teacher.") +
        (S.mode === "supabase"
          ? '<section class="card"><p>Sign in with your teacher account.</p>' +
            '<label for="t-email">Email</label><input id="t-email" type="email" autocomplete="username">' +
            '<label for="t-pass">Password</label><input id="t-pass" type="password" autocomplete="current-password">' +
            '<div class="btn-row"><button class="btn" id="t-login">Sign in</button></div>' +
            '<p class="small" id="t-err"></p></section>'
          : '<section class="card"><p class="mono">DEMO MODE — SYNC NOT CONNECTED YET</p>' +
            '<p>Enter the teacher PIN from config.js. Connect Supabase (see README) for real sync across phones.</p>' +
            '<label for="t-pin">Teacher PIN</label><input id="t-pin" type="password" inputmode="numeric">' +
            '<div class="btn-row"><button class="btn" id="t-unlock">Unlock teacher view</button></div></section>');
      var unlock = document.getElementById("t-unlock");
      if (unlock) unlock.onclick = function () {
        if (S.unlockTeacherDemo(document.getElementById("t-pin").value)) render();
        else toast("That PIN is not right.");
      };
      var login = document.getElementById("t-login");
      if (login) login.onclick = async function () {
        var r = await S.teacherSignIn(document.getElementById("t-email").value, document.getElementById("t-pass").value);
        if (r.error) document.getElementById("t-err").textContent = r.error.message;
        else render();
      };
      return;
    }

    var date = viewTeacher._date || S.today();
    var students = S.students().slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    var att = S.attendance().filter(function (a) { return a.date === date; });
    var presentIds = {};
    att.forEach(function (a) { if (a.status === "present") presentIds[a.student_id] = true; });
    var topics = S.topics();
    var progress = S.progress();
    var recent = S.notifications().filter(function (n) { return n.audience === "teacher"; }).slice(0, 15);

    function studentTotals(sid) {
      var rows = progress.filter(function (p) { return p.student_id === sid; });
      return { items: rows.length,
        points: rows.reduce(function (a, p) { return a + p.score; }, 0),
        stars: rows.reduce(function (a, p) { return a + p.stars; }, 0) };
    }

    app.innerHTML = pageHead("TEACHER", "Teacher Dashboard", "") +
      '<p class="mono">' + (S.mode === "supabase" ? "SYNCED WITH SUPABASE · LIVE" : "DEMO MODE · THIS DEVICE ONLY") + '</p>' +
      '<div class="btn-row"><button class="btn secondary small" id="t-refresh">Refresh data</button>' +
      '<button class="btn secondary small" id="t-lock">Lock teacher view</button></div>' +

      '<section class="card"><h2 class="card-title">Finished stories</h2>' +
      (recent.length ? recent.map(function (n) {
        return '<p><strong>' + esc(n.title) + '</strong><br><span class="small">' + esc(n.body) + " · " +
          esc(new Date(n.created_at).toLocaleString()) + "</span></p>";
      }).join("") : "<p>No completions yet. When a student finishes, it appears here (live, when sync is connected).</p>") + "</section>" +

      '<section class="card"><h2 class="card-title">Attendance</h2>' +
      '<label for="att-date">Date</label><input id="att-date" type="date" value="' + esc(date) + '">' +
      '<p class="mono">' + Object.keys(presentIds).length + " HERE · " +
      students.filter(function (s) { return !presentIds[s.id]; }).length + " NOT HERE</p>" +
      '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Status</th><th>Mark</th></tr></thead><tbody>' +
      students.map(function (s) {
        var here = !!presentIds[s.id];
        return "<tr><td>" + esc(s.name) + "</td><td>" + (here ? "Here" : "Not here") + '</td>' +
          '<td><button class="btn secondary small" data-att="' + s.id + '" data-status="' + (here ? "absent" : "present") + '">' +
          (here ? "Mark away" : "Mark here") + "</button></td></tr>";
      }).join("") + "</tbody></table></div>" +
      (students.length ? "" : "<p>No students yet. Add your class below, or students appear when they type their name.</p>") +
      '<label for="new-student">Add a student to the roster</label><input id="new-student" placeholder="Student name">' +
      '<div class="btn-row"><button class="btn secondary" id="add-student">Add student</button></div></section>' +

      '<section class="card"><h2 class="card-title">Scores</h2><div class="table-wrap"><table>' +
      '<thead><tr><th>Student</th><th>Stories</th><th>Points</th><th>Stars</th><th>Per topic</th></tr></thead><tbody>' +
      students.map(function (s) {
        var t = studentTotals(s.id);
        var per = topics.map(function (topic) {
          var rows = progress.filter(function (p) { return p.student_id === s.id && p.topic_id === topic.id; });
          return rows.length ? esc(topic.title.split(" of ")[0]) + ": " + rows.length + "/" + topic.items.length +
            " (" + rows.reduce(function (a, p) { return a + p.score; }, 0) + " pts)" : "";
        }).filter(Boolean).join("<br>");
        return "<tr><td>" + esc(s.name) + "</td><td>" + t.items + "</td><td>" + t.points + "</td><td>" + t.stars +
          "</td><td>" + (per || "—") + "</td></tr>";
      }).join("") + "</tbody></table></div></section>" +

      '<section class="card"><h2 class="card-title">Topics &amp; publishing</h2>' +
      '<p>Publishing a topic alerts every student that new material is ready.</p>' +
      topics.map(function (t) {
        return '<div class="card teacher-topic" style="margin:8px 0">' + sceneImg(topicImage(t), t.title, "thumb-img") + '<h3>' + esc(t.title) + "</h3>" +
          '<p class="mono">' + t.items.length + " STORIES · " + (t.published ? "PUBLISHED" : "DRAFT") +
          (t.date ? " · " + esc(fmtDate(t.date)) : "") + "</p>" +
          '<div class="btn-row"><button class="btn ' + (t.published ? "secondary" : "") + ' small" data-publish="' + t.id + '">' +
          (t.published ? "Unpublish" : "Publish & alert students") + "</button>" +
          '<a class="btn secondary small" href="#/topic/' + t.id + '">Preview</a></div></div>';
      }).join("") + "</section>" +

      '<section class="card"><h2 class="card-title">Add next week\'s topic</h2>' +
      '<p>Quick add: one story to start. For a full week (more stories/games), add the topic in data.js and redeploy — see README.</p>' +
      '<label for="nt-title">Topic title</label><input id="nt-title" placeholder="e.g. Parables of Jesus">' +
      '<label for="nt-date">Lesson date</label><input id="nt-date" type="date">' +
      '<label for="nt-portion">Bible portion</label><input id="nt-portion" placeholder="e.g. Luke 15">' +
      '<label for="nt-story-title">First story title</label><input id="nt-story-title" placeholder="e.g. The Lost Sheep">' +
      '<label for="nt-story">Story (simple words, ages 8–12)</label><textarea id="nt-story"></textarea>' +
      '<label for="nt-q">Question</label><input id="nt-q" placeholder="e.g. How many sheep were there?">' +
      '<label for="nt-a">Correct answer</label><input id="nt-a">' +
      '<label for="nt-w1">Wrong answer 1</label><input id="nt-w1">' +
      '<label for="nt-w2">Wrong answer 2</label><input id="nt-w2">' +
      '<label><input type="checkbox" id="nt-publish" style="width:auto;min-height:auto"> Publish now and alert students</label>' +
      '<div class="btn-row"><button class="btn" id="nt-add">Add topic</button></div></section>';

    document.getElementById("t-refresh").onclick = async function () { await S.refresh(); render(); };
    document.getElementById("t-lock").onclick = function () { S.lockTeacher(); render(); };
    document.getElementById("att-date").onchange = function (e) { viewTeacher._date = e.target.value; render(); };
    app.querySelectorAll("[data-att]").forEach(function (b) {
      b.onclick = async function () {
        var s = students.filter(function (x) { return x.id === b.dataset.att; })[0];
        await S.markAttendance(s, date, b.dataset.status); render();
      };
    });
    document.getElementById("add-student").onclick = async function () {
      var name = document.getElementById("new-student").value.trim();
      if (!name) return;
      var keep = S.currentStudent();
      await S.addStudentByTeacher(name);
      if (keep) S.setCurrentStudent(keep);
      render();
    };
    app.querySelectorAll("[data-publish]").forEach(function (b) {
      b.onclick = async function () {
        var t = topics.filter(function (x) { return x.id === b.dataset.publish; })[0];
        await S.setTopicPublished(t, !t.published, t.date || S.today());
        toast(t.published ? "Unpublished." : "Published! Students have been alerted.");
        render();
      };
    });
    document.getElementById("nt-add").onclick = async function () {
      var title = document.getElementById("nt-title").value.trim();
      if (!title) { toast("Give the topic a title."); return; }
      var id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
      var quickQuestion = function () {
        var opts = [document.getElementById("nt-a").value.trim() || "God loves us",
                    document.getElementById("nt-w1").value.trim() || "Nothing",
                    document.getElementById("nt-w2").value.trim() || "Not sure"];
        var order = [0,1,2].sort(function(){ return Math.random()-0.5; });
        return { q: document.getElementById("nt-q").value.trim() || "What did you learn?",
          options: order.map(function(i){ return opts[i]; }), answer: order.indexOf(0) };
      };
      var topic = {
        id: id, title: title, subtitle: "", date: document.getElementById("nt-date").value,
        portion: document.getElementById("nt-portion").value.trim(), scene: "hills", image: "images/kid-storybook.jpg",
        verse: null, published: document.getElementById("nt-publish").checked,
        items: [{
          id: id + "-1", title: document.getElementById("nt-story-title").value.trim() || title,
          scene: "hills", image: "images/kid-storybook.jpg", portion: document.getElementById("nt-portion").value.trim(),
          story: document.getElementById("nt-story").value.trim(),
          questions: [quickQuestion()],
          game: { type: "quiz", title: "Quick Quiz", questions: [{ q: "Did you enjoy this story?",
            options: ["Yes!", "A little", "Not yet"], answer: 0 }] }
        }]
      };
      await S.addTopic(topic);
      toast(topic.published ? "Topic added and students alerted!" : "Topic saved as draft.");
      render();
    };
  }


  // ---------- Me: profile, stars, settings, teacher entry ----------
  function viewMe() {
    var me = S.currentStudent();
    app.innerHTML =
      '<section class="profile-head"><span class="avatar">' + esc(me ? me.name.trim().charAt(0).toUpperCase() : "?") + '</span>' +
      '<span><h1 class="profile-name">' + esc(me ? me.name : "Explorer") + '</h1>' +
      '<p class="row-meta">' + (me ? totalPoints() + " points · " + totalStars() + " stars" : "Tell us your name on Home") + '</p></span></section>' +
      (me && !checkedInToday()
        ? '<div class="btn-row"><button class="btn big" id="checkin">I\'m here today</button></div>'
        : me ? '<p class="feedback good">✓ Checked in for today</p>' : '<div class="btn-row"><a class="btn big" href="#/home">Go to Home</a></div>') +
      '<div class="list-card settings">' +
      '<div class="list-row static"><span class="row-main"><span class="row-title">Music</span><span class="row-meta">Calm background music</span></span>' +
      '<button class="pill-toggle" id="music-toggle" type="button">On</button></div>' +
      '<div class="list-row static"><span class="row-main"><span class="row-title">Sound effects</span><span class="row-meta">Sounds for answers and games</span></span>' +
      '<button class="pill-toggle" id="sound-toggle" type="button">On</button></div>' +
      '<button class="list-row as-btn" id="notify-perm" type="button"><span class="row-main"><span class="row-title">Alerts</span>' +
      '<span class="row-meta">Phone alerts: allow notifications to know when new material is ready, even when the app is closed. iPhone: install to Home Screen first, open from there, then tap here.</span></span><span class="row-chev">›</span></button>' +
      '<button class="list-row as-btn" id="install" type="button" ' + (deferredInstall ? "" : "disabled") + '><span class="row-main">' +
      '<span class="row-title">Install app</span><span class="row-meta">iPhone: Share → Add to Home Screen · Android: ⋮ → Install app</span></span><span class="row-chev">›</span></button>' +
      '<a class="list-row" href="#/notifications"><span class="row-main"><span class="row-title">Notifications</span></span><span class="row-chev">›</span></a>' +
      '<a class="list-row" href="#/teacher"><span class="row-main"><span class="row-title">Teacher</span>' +
      '<span class="row-meta">Attendance, scores and new topics</span></span><span class="row-chev">›</span></a></div>' +
      '<p class="small">' + (S.mode === "supabase" ? "Your progress syncs to your teacher." : "Demo mode: progress is saved on this phone only.") + '</p>';
    bindToggles();
    var ci = document.getElementById("checkin");
    if (ci) ci.onclick = async function () { await S.checkIn(me); sfx("checkin"); toast("Checked in for today!"); render(); };
    var inst = document.getElementById("install");
    if (inst) inst.onclick = function () { if (deferredInstall) deferredInstall.prompt(); };
    document.getElementById("notify-perm").onclick = requestNotifyPermission;
  }

  // ---------- Bible reader (World English Bible via bible-api.com) ----------
  var BOOKS = [
    ["Genesis",50],["Exodus",40],["Leviticus",27],["Numbers",36],["Deuteronomy",34],["Joshua",24],["Judges",21],["Ruth",4],
    ["1 Samuel",31],["2 Samuel",24],["1 Kings",22],["2 Kings",25],["1 Chronicles",29],["2 Chronicles",36],["Ezra",10],
    ["Nehemiah",13],["Esther",10],["Job",42],["Psalms",150],["Proverbs",31],["Ecclesiastes",12],["Song of Solomon",8],
    ["Isaiah",66],["Jeremiah",52],["Lamentations",5],["Ezekiel",48],["Daniel",12],["Hosea",14],["Joel",3],["Amos",9],
    ["Obadiah",1],["Jonah",4],["Micah",7],["Nahum",3],["Habakkuk",3],["Zephaniah",3],["Haggai",2],["Zechariah",14],["Malachi",4],
    ["Matthew",28],["Mark",16],["Luke",24],["John",21],["Acts",28],["Romans",16],["1 Corinthians",16],["2 Corinthians",13],
    ["Galatians",6],["Ephesians",6],["Philippians",4],["Colossians",4],["1 Thessalonians",5],["2 Thessalonians",3],
    ["1 Timothy",6],["2 Timothy",4],["Titus",3],["Philemon",1],["Hebrews",13],["James",5],["1 Peter",5],["2 Peter",3],
    ["1 John",5],["2 John",1],["3 John",1],["Jude",1],["Revelation",22]
  ];
  function bookChapters(name) {
    var b = BOOKS.filter(function (x) { return x[0].toLowerCase() === String(name).toLowerCase(); })[0];
    return b ? b[1] : 0;
  }
  function canonicalBook(name) {
    var n = String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (n === "psalm") n = "psalms";
    var b = BOOKS.filter(function (x) { return x[0].toLowerCase() === n; })[0];
    return b ? b[0] : null;
  }

  function viewBible(bookParam, chapterParam) {
    var last = null;
    try { last = JSON.parse(localStorage.getItem("be:lastRead") || "null"); } catch (e) {}
    var book = canonicalBook(bookParam ? decodeURIComponent(bookParam) : (last && last.book)) || "John";
    var maxCh = bookChapters(book);
    var chapter = Math.min(Math.max(1, Number(chapterParam) || (last && last.book === book ? last.chapter : 1) || 1), maxCh || 1);
    var fontStep = Number(localStorage.getItem("be:bibleFont") || 0);

    var GROUPS = [["Start Here",["Genesis","Psalms","Matthew","Mark","Luke","John","Acts"]],
      ["Old Testament",BOOKS.slice(0,39).map(function(b){return b[0];})],
      ["New Testament",BOOKS.slice(39).map(function(b){return b[0];})]];
    var bookIdx = BOOKS.map(function(b){return b[0];}).indexOf(book);
    var prevRef = chapter > 1 ? [book, chapter-1] : (bookIdx > 0 ? [BOOKS[bookIdx-1][0], BOOKS[bookIdx-1][1]] : null);
    var nextRef = chapter < maxCh ? [book, chapter+1] : (bookIdx < BOOKS.length-1 ? [BOOKS[bookIdx+1][0], 1] : null);
    function refHref(r){ return "#/bible/" + encodeURIComponent(r[0]) + "/" + r[1]; }
    var bibleTheme = localStorage.getItem("be:bibleTheme") || "terracotta";
    document.body.dataset.bibleTheme = bibleTheme;
    var bookmarked = false;
    try { bookmarked = localStorage.getItem("be:bookmark") === book + ":" + chapter; } catch (e) {}
    app.innerHTML =
      '<div class="bible-page standard">' +
      '<header class="reader-bar-standard">' +
      (prevRef ? '<a class="pill-arrow reader-nav-arrow" href="' + refHref(prevRef) + '" aria-label="Previous chapter, ' + esc(prevRef[0]) + ' ' + prevRef[1] + '">\u2039</a>' : '<span class="off pill-arrow reader-nav-arrow" aria-hidden="true">\u2039</span>') +
      '<button type="button" class="chapter-pill-label reader-nav-label" id="pill-books" aria-haspopup="dialog">' + esc(book) + ' ' + chapter + ' <span aria-hidden="true">\u25be</span></button>' +
      '<button type="button" class="bookmark-btn reader-nav-bookmark' + (bookmarked ? " saved" : "") + '" id="bookmark-btn" aria-pressed="' + bookmarked + '" aria-label="Bookmark this chapter">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4h10v16l-5-3.6L7 20z" fill="' + (bookmarked ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>' +
      (nextRef ? '<a class="pill-arrow reader-nav-arrow" href="' + refHref(nextRef) + '" aria-label="Next chapter, ' + esc(nextRef[0]) + ' ' + nextRef[1] + '">\u203a</a>' : '<span class="off pill-arrow reader-nav-arrow" aria-hidden="true">\u203a</span>') +
      '<span class="seg-pill" role="group" aria-label="Reading mode">' +
      '<button type="button" class="seg-btn" id="seg-audio">Audio</button>' +
      '<button type="button" class="seg-btn on" id="seg-text" aria-pressed="true">Text</button></span>' +
      '<button type="button" class="reader-pill aa-pill" id="font-up" aria-label="Reading settings" aria-expanded="false">Aa</button>' +
      '</header>' +
      '<section class="reader-settings" id="reader-settings" hidden>' +
      '<p class="settings-label">Page colour</p><div class="swatch-row">' +
      ["terracotta","cocoa","cream"].map(function(t){
        return '<button type="button" class="swatch swatch-' + t + (t===bibleTheme?" on":"") + '" data-theme="' + t + '" aria-label="' + t + ' page" aria-pressed="' + (t===bibleTheme) + '"></button>';
      }).join("") + '</div>' +
      '<p class="settings-label">Text size</p><div class="font-row">' +
      '<button type="button" class="font-btn" id="font-down" aria-label="Smaller text">\u2212</button>' +
      '<span class="font-size-num" id="font-size-num">' + (18 + fontStep * 2) + '</span>' +
      '<button type="button" class="font-btn" id="font-plus" aria-label="Bigger text">+</button></div>' +
      '<p class="settings-note">World English Bible (WEB)</p></section>' +
      '<section class="reader standard-reader">' +
      '<p class="reader-eyebrow-book">' + esc(book) + '</p>' +
      '<h1 class="reader-title">Chapter ' + chapter + '</h1>' +
      '<div id="bible-text" class="bible-text" style="font-size:' + (18 + fontStep * 2) + 'px"><p class="small">Loading ' +
      esc(book) + ' ' + chapter + '\u2026</p></div></section>' +
      '</div>' +
      '<div class="sheet-backdrop" id="sheet-backdrop" hidden></div>' +
      '<div class="sheet" id="bible-sheet" role="dialog" aria-modal="true" aria-label="Choose a book and chapter" hidden>' +
      '<div class="sheet-handle" aria-hidden="true"></div>' +
      '<div class="sheet-head"><button type="button" class="sheet-back" id="sheet-back" hidden>‹ Books</button>' +
      '<h2 class="sheet-title" id="sheet-title">Choose a book</h2>' +
      '<button type="button" class="sheet-close" id="sheet-close" aria-label="Close">✕</button></div>' +
      '<div class="sheet-search" id="sheet-search-wrap"><input id="sheet-search" type="search" placeholder="Search books…" autocomplete="off" aria-label="Search books"></div>' +
      '<div class="sheet-body" id="sheet-body"></div></div>';

    // ----- Bottom-sheet book/chapter picker -----
    var sheet = document.getElementById("bible-sheet");
    var backdrop = document.getElementById("sheet-backdrop");
    var sheetBody = document.getElementById("sheet-body");
    var sheetTitle = document.getElementById("sheet-title");
    var sheetBack = document.getElementById("sheet-back");
    var searchWrap = document.getElementById("sheet-search-wrap");
    var searchInput = document.getElementById("sheet-search");
    var lastFocus = null;
    function renderBooks(filter) {
      sheetTitle.textContent = "Choose a book";
      sheetBack.hidden = true; searchWrap.hidden = false;
      var q = String(filter || "").trim().toLowerCase();
      var html = (q ? GROUPS.slice(1) : GROUPS).map(function (g) {
        var rows = g[1].filter(function (b) { return !q || b.toLowerCase().indexOf(q) !== -1; });
        if (!rows.length) return "";
        return '<p class="group-label">' + g[0].toUpperCase() + '</p><div class="sheet-book-list">' +
          rows.map(function (b) {
            return '<button type="button" class="sheet-book' + (b === book ? " current" : "") + '" data-book="' + esc(b) + '">' +
              '<span>' + esc(b) + '</span><span class="sheet-book-meta">' + bookChapters(b) + ' ch ›</span></button>';
          }).join("") + '</div>';
      }).join("");
      sheetBody.innerHTML = html || '<p class="small sheet-empty">No book matches “' + esc(filter) + '”. Try another name.</p>';
      sheetBody.querySelectorAll(".sheet-book").forEach(function (btn) {
        btn.onclick = function () { renderChapters(btn.dataset.book); };
      });
      sheetBody.scrollTop = 0;
    }
    function renderChapters(bk) {
      sheetTitle.textContent = bk + " — chapter";
      sheetBack.hidden = false; searchWrap.hidden = true;
      var n = bookChapters(bk);
      sheetBody.innerHTML = '<div class="chapter-grid sheet-chapters">' +
        Array.from({ length: n }, function (_, i) {
          var cur = bk === book && i + 1 === chapter;
          return '<button type="button" class="chapter-btn' + (cur ? " current" : "") + '" data-ch="' + (i + 1) + '"' +
            (cur ? ' aria-current="true"' : "") + '>' + (i + 1) + '</button>';
        }).join("") + '</div>';
      sheetBody.querySelectorAll(".chapter-btn").forEach(function (btn) {
        btn.onclick = function () {
          closeSheet();
          location.hash = "#/bible/" + encodeURIComponent(bk) + "/" + btn.dataset.ch;
        };
      });
      sheetBody.scrollTop = 0;
    }
    function openSheet(mode) {
      lastFocus = document.activeElement;
      backdrop.hidden = false; sheet.hidden = false;
      document.body.classList.add("sheet-open");
      requestAnimationFrame(function () { backdrop.classList.add("show"); sheet.classList.add("show"); });
      if (mode === "chapters") renderChapters(book);
      else { searchInput.value = ""; renderBooks(""); }
      document.getElementById("sheet-close").focus();
    }
    function closeSheet() {
      backdrop.classList.remove("show"); sheet.classList.remove("show");
      document.body.classList.remove("sheet-open");
      setTimeout(function () { backdrop.hidden = true; sheet.hidden = true; }, 220);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    document.getElementById("pill-books").onclick = function () { openSheet("books"); };
    document.getElementById("sheet-close").onclick = closeSheet;
    backdrop.onclick = closeSheet;
    sheetBack.onclick = function () { renderBooks(searchInput.value); };
    searchInput.oninput = function () { renderBooks(searchInput.value); };
    document.onkeydown = function (e) { if (e.key === "Escape" && !sheet.hidden) closeSheet(); };

    var settingsPanel = document.getElementById("reader-settings");
    document.getElementById("font-up").onclick = function () {
      settingsPanel.hidden = !settingsPanel.hidden;
      this.setAttribute("aria-expanded", String(!settingsPanel.hidden));
    };
    function applyFont() {
      fontStep = Math.max(-1, Math.min(3, fontStep));
      localStorage.setItem("be:bibleFont", String(fontStep));
      document.getElementById("bible-text").style.fontSize = (18 + fontStep * 2) + "px";
      document.getElementById("font-size-num").textContent = 18 + fontStep * 2;
    }
    document.getElementById("font-down").onclick = function () { fontStep--; applyFont(); };
    document.getElementById("font-plus").onclick = function () { fontStep++; applyFont(); };
    settingsPanel.querySelectorAll(".swatch").forEach(function (btn) {
      btn.onclick = function () {
        bibleTheme = btn.dataset.theme;
        localStorage.setItem("be:bibleTheme", bibleTheme);
        document.body.dataset.bibleTheme = bibleTheme;
        settingsPanel.querySelectorAll(".swatch").forEach(function (b) {
          b.classList.toggle("on", b === btn);
          b.setAttribute("aria-pressed", String(b === btn));
        });
      };
    });
    document.getElementById("seg-audio").onclick = function () {
      musicOn = true; localStorage.setItem("be-music", "on"); startMusic(); syncToggles();
      this.classList.add("on"); this.setAttribute("aria-pressed", "true");
      var tx = document.getElementById("seg-text");
      tx.classList.remove("on"); tx.setAttribute("aria-pressed", "false");
      toast("Music on — read along.");
    };
    document.getElementById("seg-text").onclick = function () {
      this.classList.add("on"); this.setAttribute("aria-pressed", "true");
      var au = document.getElementById("seg-audio");
      au.classList.remove("on"); au.setAttribute("aria-pressed", "false");
    };

    document.getElementById("bookmark-btn").onclick = function () {
      var btn = this, now = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(now));
      btn.classList.toggle("saved", now);
      btn.querySelector("path").setAttribute("fill", now ? "currentColor" : "none");
      try { if (now) localStorage.setItem("be:bookmark", book + ":" + chapter); else localStorage.removeItem("be:bookmark"); } catch (e) {}
      toast(now ? "Bookmarked " + book + " " + chapter + "." : "Bookmark removed.");
    };
    var box = document.getElementById("bible-text");
    var cacheKey = "be:bible:" + book + ":" + chapter;
    var HL_COLORS=[["butter","#f7e3a1"],["peach","#f6c9a8"],["rose","#f3b8c6"],["lilac","#d5c2e8"],["sky","#aecfe8"],["mint","#b5ddc0"]];
    function loadHighlights(){ try{return JSON.parse(localStorage.getItem("be:highlights")||"{}");}catch(e){return {};} }
    function saveHighlights(h){ try{localStorage.setItem("be:highlights",JSON.stringify(h));}catch(e){} }
    function showVerses(verses, note) {
      var highlights=loadHighlights();
      box.innerHTML = (note ? '<p class="small offline-note">' + esc(note) + '</p>' : "") +
        '<p class="small highlight-hint">Tap a verse to highlight it in pastel.</p>' +
        verses.map(function (v, i) {
          var key=book+":"+chapter+":"+v.verse; var color=highlights[key];
          return '<p class="verse-line' + (i === 0 ? " first-verse" : "") + (color?" highlighted":"") + '" data-verse="'+v.verse+'" tabindex="0" role="button" aria-label="Verse '+v.verse+', tap to highlight"'+(color?' style="background:'+color+'"':"")+'><sup class="verse-num">' + v.verse + '</sup> ' + esc(String(v.text).trim()) + '</p>';
        }).join("") +
        '<div class="highlight-bar" id="highlight-bar" hidden>'+
        '<div class="hl-head"><span class="highlight-label" id="highlight-label">Highlight</span>'+
        '<button type="button" class="hl-close" id="hl-close" aria-label="Close highlight options">\u2715</button></div>'+
        '<div class="hl-swatches">'+HL_COLORS.map(function(c){return '<button type="button" class="hl-swatch" data-color="'+c[1]+'" style="background:'+c[1]+'" aria-label="Highlight '+c[0]+'"></button>';}).join("")+'</div>'+
        '<button type="button" class="hl-remove" id="hl-remove">Remove highlight</button></div>';
      var bar=document.getElementById("highlight-bar"); var selected=null;
      function selectVerse(el){ selected=el; box.querySelectorAll(".verse-line").forEach(function(x){x.classList.toggle("verse-selected",x===el);});
        document.getElementById("highlight-label").textContent=book+" "+chapter+":"+el.dataset.verse; bar.hidden=false; }
      box.querySelectorAll(".verse-line").forEach(function(el){
        el.onclick=function(){ selectVerse(el); };
        el.onkeydown=function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); selectVerse(el);} };
      });
      bar.querySelectorAll(".hl-swatch").forEach(function(btn){ btn.onclick=function(){ if(!selected)return;
        var h=loadHighlights(); h[book+":"+chapter+":"+selected.dataset.verse]=btn.dataset.color; saveHighlights(h);
        selected.style.background=btn.dataset.color; selected.classList.add("highlighted"); sfx("highlight"); toast("Verse highlighted."); }; });
      document.getElementById("hl-remove").onclick=function(){ if(!selected)return;
        var h=loadHighlights(); delete h[book+":"+chapter+":"+selected.dataset.verse]; saveHighlights(h);
        selected.style.background=""; selected.classList.remove("highlighted"); sfx("tap"); toast("Highlight removed."); };
      document.getElementById("hl-close").onclick=function(){ bar.hidden=true; box.querySelectorAll(".verse-selected").forEach(function(x){x.classList.remove("verse-selected");}); };
    }
    fetch("https://bible-api.com/" + encodeURIComponent(book) + "+" + chapter + "?translation=web")
      .then(function (r) { if (!r.ok) throw new Error("bad response"); return r.json(); })
      .then(function (data) {
        if (!data.verses || !data.verses.length) throw new Error("empty");
        try {
          localStorage.setItem(cacheKey, JSON.stringify(data.verses));
          localStorage.setItem("be:lastRead", JSON.stringify({ book: book, chapter: chapter }));
        } catch (e) {}
        if (document.getElementById("bible-text") === box) showVerses(data.verses);
      })
      .catch(function () {
        var cached = null;
        try { cached = JSON.parse(localStorage.getItem(cacheKey) || "null"); } catch (e) {}
        if (document.getElementById("bible-text") !== box) return;
        if (cached) showVerses(cached, "You are offline. This is the copy saved on this phone.");
        else box.innerHTML = '<p><strong>We could not load this chapter.</strong></p>' +
          '<p>Check your internet, then tap the chapter number again. Chapters you have read before can open offline.</p>';
      });
  }

  // ---------- Router / boot ----------
  function render() {
    var hash = location.hash || "#/home";
    var parts = hash.replace(/^#\//, "").split("/");
    var tab = parts[0] || "home";
    document.body.classList.toggle("bible-mode", tab === "bible");
    document.body.classList.toggle("compact-creation", (tab === "topic" || tab === "item") && parts[1] === "seven-days-of-creation");
    document.body.classList.toggle("creation-topic", tab === "topic" && parts[1] === "seven-days-of-creation");
    document.body.classList.toggle("home-mode", ["topics","topic","item","lessons","bible","me","teacher","notifications"].indexOf(tab) === -1);
    document.querySelectorAll(".tabbar a").forEach(function (a) {
      a.classList.toggle("active", a.dataset.tab === tab || ((tab === "topic" || tab === "item") && a.dataset.tab === "topics") || ((tab === "notifications") && a.dataset.tab === "teacher") || (tab === "me" && a.dataset.tab === "home"));
    });
    if (tab === "topics") viewTopics();
    else if (tab === "topic") viewTopic(parts[1]);
    else if (tab === "item") viewItem(parts[1], parts[2]);
    else if (tab === "lessons") viewLessons();
    else if (tab === "bible") viewBible(parts[1], parts[2]);
    else if (tab === "me") viewMe();
    else if (tab === "teacher") viewTeacher();
    else if (tab === "notifications") viewNotifications();
    else viewHome();
    updateBell();
    window.scrollTo(0, 0);
    app.scrollTop = 0;
  }

  window.addEventListener("hashchange", render);
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredInstall = e; });

  S.on(function (type, payload) {
    updateBell();
    if (type === "notification" && payload) {
      var mine = S.teacherUnlocked() ? payload.audience === "teacher" : payload.audience === "students";
      if (mine) { toast(payload.title); browserNotify(payload.title, payload.body); }
    }
    if (type === "progress" && S.teacherUnlocked() && payload && payload.student_name) {
      toast(payload.student_name + " finished · " + payload.score + "/" + payload.max_score + " points");
      browserNotify("Story finished", payload.student_name + " scored " + payload.score + "/" + payload.max_score + ".");
    }
    // Live refresh of teacher/topics screens when remote data changes.
    if ((type === "refresh" || type === "topics") && /#\/(teacher|topics|home)/.test(location.hash || "#/home")) {
      if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      render();
    }
  });


  // Homemade Apple: lowercase for readability, preserving capital G in God.
  var HA_SELECTOR = ".hero-title,.page-title,.page-head h1,.section-head,.home-cover-title,.lib-title,.lib-h,body.compact-creation .ed-title,body.compact-creation .creation-body .row-title,body.compact-creation .subtitle,body.compact-creation .panel-subtitle";
  var haBusy=false;
  function normalizeHomemade(){
    if(haBusy) return; haBusy=true;
    try{
      document.querySelectorAll(HA_SELECTOR).forEach(function(el){
        var walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        var nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function(n){
          var t=n.nodeValue.toLowerCase().replace(/\bgod(?='s\b|\b)/g,"God");
          if(t!==n.nodeValue) n.nodeValue=t;
        });
      });
    }finally{ haBusy=false; }
  }
  if(window.MutationObserver){
    var haTimer=null;
    new MutationObserver(function(){ clearTimeout(haTimer); haTimer=setTimeout(normalizeHomemade,0); })
      .observe(document.body,{childList:true,subtree:true});
  }
  normalizeHomemade();

  var badge = document.getElementById("sync-badge");
  badge.textContent = S.mode === "supabase" ? "synced" : "demo";
  badge.classList.toggle("live", S.mode === "supabase");

  S.init().then(render);
  render();

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    navigator.serviceWorker.register("sw.js?v=59").catch(function () {});
  }
})();
