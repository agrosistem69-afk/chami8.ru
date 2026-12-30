/* Fu library: static HTML remains readable without JavaScript. */
(function () {
  'use strict';
  const root = '/wisdoms/';
  const parse = id => {
    const el = document.getElementById(id);
    return el ? JSON.parse(el.textContent) : null;
  };
  const path = (lang, tag) => root + (lang === 'ru' ? '' : lang + '/') + (tag ? tag + '/' : '');
  const topic = i => i.tag === 'both' ? 'tea' : i.tag;
  const permalink = (lang, i) => path(lang, topic(i)) + '#w-' + i.id;
  const track = (goal, params) => {
    try { if (typeof window.ym === 'function') window.ym(114134559, 'reachGoal', goal, params || {}); } catch (_) {}
  };
  const home = parse('fl-home-state');
  if (home) {
    const renderHome = () => {
      const lang = home.labels[document.documentElement.lang] ? document.documentElement.lang : 'ru';
      const labels = home.labels[lang];
      document.querySelectorAll('[data-fl-label]').forEach(el => { el.textContent = labels[el.dataset.flLabel]; });
      document.querySelectorAll('[data-fl-library]').forEach(el => { el.href = path(lang); });
      document.querySelectorAll('[data-fl-random]').forEach(el => { el.href = path(lang) + '?random=1'; });
      const text = document.querySelector('[data-fl-daily-text]');
      const source = document.querySelector('[data-fl-daily-source]');
      if (text) text.textContent = home.daily.t[lang];
      if (source) source.textContent = home.daily.s[lang];
    };
    renderHome();
    new MutationObserver(renderHome).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
    document.addEventListener('click', e => {
      if (e.target.closest('[data-fl-library]')) track('fu_library_open');
    });
  }

  const state = parse('fl-state');
  if (!state) return;
  const {lang, tag, labels} = state;
  const grid = document.getElementById('fl-entries');
  const query = document.getElementById('fl-query');
  const status = document.getElementById('fl-search-status');
  const toast = document.getElementById('fl-toast');
  const original = Array.from(grid.children);
  let loadPromise;
  let toastTimer;
  const all = () => {
    if (!loadPromise) loadPromise = fetch('/wisdoms.json', {cache:'no-cache'})
      .then(r => { if (!r.ok) throw Error('load'); return r.json(); })
      .then(d => {
        if (!Array.isArray(d.items) || !d.items.length) throw Error('empty');
        return d.items.slice().sort((a,b) => b.id-a.id);
      }).catch(err => { loadPromise = null; throw err; });
    return loadPromise;
  };
  const matches = i => !tag || tag === i.tag || i.tag === 'both' && ['tea','dream'].includes(tag);
  const make = (name, text, cls) => {
    const el = document.createElement(name);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const safeSource = s => {
    try { const u = new URL(s); return u.protocol === 'https:' ? u.href : null; } catch (_) { return null; }
  };
  function card(i) {
    const el = make('article', null, 'fl-card');
    el.id = 'w-' + i.id; el.dataset.wid = i.id; el.dataset.tag = topic(i);
    const h = make('h2',null,'fl-small-title');
    const a = make('a',labels.wisdom + ' №' + i.id + ' · ' + labels[topic(i)],'fl-permalink');
    a.href = permalink(lang,i);
    h.append(a);
    const acts = make('div',null,'fl-actions');
    const src = safeSource(i.source);
    if (src) {
      const a = make('a',labels.source+' ↗','fl-source');
      a.href=src; a.target='_blank'; a.rel='noopener noreferrer'; acts.append(a);
    }
    ['share','card'].forEach(k => { const b=make('button',labels[k]); b.type='button'; b.dataset.action=k; acts.append(b); });
    el.append(h,make('p',i.t[lang],'fl-quote'),make('p',i.s[lang],'fl-attribution'),acts);
    return el;
  }
  function notify(message, link) {
    toast.replaceChildren(document.createTextNode(message));
    if (link) { const a=make('a',link); a.href=link; toast.append(document.createElement('br'),a); }
    toast.hidden=false; clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>{toast.hidden=true;},link?13000:4000);
  }
  function cardData(el) {
    const link=el.querySelector('.fl-permalink');
    return {
      id:el.dataset.wid, tag:el.dataset.tag, text:el.querySelector('.fl-quote').textContent,
      attribution:el.querySelector('.fl-attribution').textContent, url:new URL(link.getAttribute('href'),location.origin).href
    };
  }
  async function share(i) {
    try {
      if (navigator.share) {
        await navigator.share({title:labels.library, text:i.text+'\n'+i.attribution, url:i.url});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(i.url);
        notify(labels.copied);
      } else {
        notify(labels.sharefail,i.url); return;
      }
      track('fu_share',{id:i.id,topic:i.tag});
    } catch(e) {
      if (e.name !== 'AbortError') {
        try { await navigator.clipboard.writeText(i.url); notify(labels.copied); track('fu_share',{id:i.id,topic:i.tag}); }
        catch (_) { notify(labels.sharefail,i.url); }
      }
    }
  }
  const disclaimer = {ru:'Авторство рубаи спорно',en:'Attribution disputed',es:'Autoría discutida',ky:'Авторлугу талаштуу',uz:'Muallifligi bahsli'};
  function wrap(ctx, s, max) {
    let lines=[], line='';
    for (const word of s.trim().split(/\s+/)) {
      let next=line ? line+' '+word : word;
      if (ctx.measureText(next).width<=max) { line=next; continue; }
      if (line) { lines.push(line); line=''; }
      for (const ch of word) {
        if (line && ctx.measureText(line+ch).width>max) { lines.push(line); line=''; }
        line+=ch;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  async function postcard(i) {
    try {
      const c=document.createElement('canvas'); c.width=1080; c.height=1080;
      const ctx=c.getContext('2d'); if (!ctx) throw Error('canvas');
      const gradient=ctx.createLinearGradient(0,0,1080,1080); gradient.addColorStop(0,'#fff9e9');gradient.addColorStop(1,'#e8d6b1');
      ctx.fillStyle=gradient; ctx.fillRect(0,0,1080,1080);
      ctx.fillStyle='#27463c'; ctx.fillRect(0,0,1080,20); ctx.fillRect(0,1060,1080,20);
      ctx.strokeStyle='#a27b38';ctx.lineWidth=2;ctx.strokeRect(42,42,996,996);ctx.strokeRect(53,53,974,974);
      ctx.textAlign='center';ctx.fillStyle='#27463c';ctx.font='bold 31px Georgia,serif';
      ctx.fillText(labels.library.toUpperCase(),540,116,900);
      ctx.fillStyle='#87572a';ctx.font='25px Georgia,serif';ctx.fillText(labels[i.tag]+'  ·  №'+i.id,540,162,900);
      const img=new Image();img.src=root+'fu.svg';
      await new Promise((resolve,reject)=>{if(img.complete && img.naturalWidth)resolve();else{img.onload=resolve;img.onerror=reject;}});
      ctx.drawImage(img,472,185,136,163);
      let fs=52,lines;
      do {ctx.font=fs+'px Georgia,serif';lines=wrap(ctx,i.text,858);if(lines.length*fs*1.22<=430)break;fs-=2;} while(fs>18);
      const lh=fs*1.22;
      ctx.fillStyle='#242c27';let y=590-(lines.length-1)*lh/2;
      lines.forEach(line=>{ctx.fillText(line,540,y,858);y+=lh;});
      ctx.strokeStyle='#a27b38';ctx.beginPath();ctx.moveTo(430,836);ctx.lineTo(650,836);ctx.stroke();
      ctx.font='25px Georgia,serif';ctx.fillStyle='#625748';
      const attr=wrap(ctx,i.attribution,875);
      attr.forEach((line,n)=>ctx.fillText(line,540,876+n*30,875));
      ctx.font='20px Georgia,serif';ctx.fillText(disclaimer[lang],540,973,875);
      ctx.fillStyle='#27463c';ctx.font='bold 25px Georgia,serif';ctx.fillText('chami8.ru',540,1010);
      const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
      if(!blob)throw Error('image');
      const obj=URL.createObjectURL(blob),a=make('a');
      a.href=obj;a.download='fu-'+i.id+'-'+lang+'.png';document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(obj),30000);
      track('fu_postcard',{id:i.id,topic:i.tag});
    } catch (_) { notify(labels.cardfail); }
  }
  async function random(e) {
    if(e)e.preventDefault();
    try {
      const pool=(await all()).filter(matches);
      if (!pool.length) throw Error('empty');
      const href=permalink(lang,pool[Math.floor(Math.random()*pool.length)]);
      track('fu_random',{topic:tag||'all'});
      location.assign(href);
    } catch(_){notify(labels.loadfail);}
  }

  document.querySelectorAll('[data-action]').forEach(b=>b.hidden=false);
  document.querySelector('.fl-search').hidden=false;
  document.querySelector('[data-random]').addEventListener('click',random);
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]');
    if(!b)return;
    const i=cardData(b.closest('[data-wid]'));
    if(b.dataset.action==='share')share(i);else if(b.dataset.action==='card')postcard(i);
  });
  let seq=0, searchTracked=false;
  query.addEventListener('input',async()=>{
    const current=++seq,q=query.value.trim().toLocaleLowerCase(lang);
    if(!q){ grid.replaceChildren(...original);status.textContent='';searchTracked=false;return; }
    try{
      const result=(await all()).filter(matches).filter(i=>
        [i.t[lang],i.s[lang],labels[topic(i)],String(i.id)].some(s=>String(s).toLocaleLowerCase(lang).includes(q)));
      if(current!==seq)return;
      grid.replaceChildren(...result.map(card));
      status.textContent=result.length?labels.found+' · '+result.length:labels.empty;
      if(!searchTracked){searchTracked=true;track('fu_search',{topic:tag||'all'});}
    }catch(_){if(current===seq)status.textContent=labels.loadfail;}
  });
  track('fu_library_view',{lang,topic:tag||'all'});
  if(new URLSearchParams(location.search).get('random')==='1'){
    history.replaceState(null,'',location.pathname+location.hash); random();
  }
})();
