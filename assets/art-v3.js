(function(){
  const root=document.documentElement;
  root.classList.add('art-motion');
  const $$=(s,c=document)=>Array.from(c.querySelectorAll(s));
  const path=(location.pathname.split('/').pop()||'index.html').toLowerCase();

  // 1) 入场揭示：同屏依次浮起
  const sel='.cmd-hero,.cmd-chain,.cmd-card,.cmd-quad,.b1-head,.b1-summary,.b1-now-card,.b1-story,.b1-delta,.b1-pipeline,.entry,.decision,.rail-card,.rest,.s1-head,.s1-steps,.hero,.grid';
  const items=[...new Set($$(sel))];
  items.forEach((el,i)=>{
    // 最外层大区块负责入场，内部卡片不重复隐藏，避免嵌套闪烁
    if(el.matches('.cmd-quad')&&el.closest('.cmd-card')) return;
    if(el.matches('.b1-now-card')&&el.closest('.b1-now')) return;
    if(el.matches('.rail-card')&&el.closest('.rail')) return;
    el.classList.add('art-reveal');
    el.style.setProperty('--art-delay', Math.min(i*55,440)+'ms');
  });
  const io=new IntersectionObserver(es=>{
    es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('is-in'); io.unobserve(e.target); }});
  },{threshold:.06,rootMargin:'0px 0px -4% 0px'});
  items.forEach(el=>{ if(el.classList.contains('art-reveal')) io.observe(el); });

  // 2) 卡片鼠标追光
  const glowSel='.cmd-card,.cmd-quad,.b1-story,.b1-now-card,.b1-summary,.entry,.decision,.rail-card,.cmd-call';
  [...new Set($$(glowSel))].forEach(el=>{
    if(getComputedStyle(el).position==='static') el.style.position='relative';
    if(!el.querySelector(':scope > .art-glow')){
      const g=document.createElement('span'); g.className='art-glow'; el.insertBefore(g,el.firstChild);
    }
    el.addEventListener('pointermove',ev=>{
      const r=el.getBoundingClientRect();
      el.style.setProperty('--mx',(ev.clientX-r.left)+'px');
      el.style.setProperty('--my',(ev.clientY-r.top)+'px');
    },{passive:true});
  });

  // 2.5) 00 手机主标题自然断行
  const cmdTitle=document.getElementById('cmdTitle');
  if(cmdTitle && !cmdTitle.querySelector('.art-m-br')){
    cmdTitle.innerHTML=cmdTitle.innerHTML.replace('件事，','件事，<br class="art-m-br">');
  }

  // 3) 手机端底部玻璃 Dock
  if(!document.getElementById('artDock')){
    const dock=document.createElement('nav');
    dock.id='artDock'; dock.setAttribute('aria-label','手机底部导航');
    const links=[
      ['index.html','指挥','<path d="M3 10.7 12 3.2l9 7.5V20a1 1 0 0 1-1 1h-5v-6.8H9V21H4a1 1 0 0 1-1-1z"/>'],
      ['brief.html','晨报','<rect x="4" y="4.5" width="16" height="15" rx="2.2"/><path d="M8 9h8M8 12.6h8M8 16.2h4.6"/>'],
      ['yanpan.html','研判','<path d="M4 20V10M10 20V4M16 20v-7M3 20h18"/>'],
      ['decision.html','拍板','<path d="M12 21.5s7.8-4 7.8-9.7V5L12 2.2 4.2 5v6.8c0 5.7 7.8 9.7 7.8 9.7z"/><path d="m8.7 12 2.2 2.2 4.4-4.5"/>'],
      ['profile.html','我的','<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c.8-3.7 3.7-5.7 7.5-5.7s6.7 2 7.5 5.7"/>']
    ];
    let idx=links.findIndex(l=>l[0]===path); if(idx<0 && (path===''||path==='index.html')) idx=0;
    dock.innerHTML='<span class="dock-glider"></span>'+links.map((l,i)=>`<a href="${l[0]}" class="${i===idx?'active':''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${l[2]}</svg><span>${l[1]}</span></a>`).join('');
    document.body.appendChild(dock);
    if(window.innerWidth<=760) dock.style.setProperty('display','flex','important');
    const gl=dock.querySelector('.dock-glider');
    if(idx<0) gl.style.display='none';
    const move=()=>{ if(idx>=0) gl.style.transform=`translateX(${idx*100}%)`; };
    move();
    dock.querySelectorAll('a').forEach((a,i)=>{
      a.addEventListener('pointerdown',()=>{ idx=i; gl.style.transform=`translateX(${i*100}%)`; });
    });
  }
})();
