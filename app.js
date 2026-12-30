'use strict'

const $ = s => document.querySelector(s)
const make = (tag, cls, label) => {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (label != null) node.textContent = label
  return node
}
const icons = {
  play: '<path d="M6 4.9a1.4 1.4 0 0 1 2.1-1.2l12 7.1a1.4 1.4 0 0 1 0 2.4l-12 7.1A1.4 1.4 0 0 1 6 19.1Z" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.35" stroke-width="2.3"/>',
  like: '<path d="M20.85 5.55a5.6 5.6 0 0 0-7.86 0l-1 1-1-1a5.59 5.59 0 0 0-7.9 7.9L12 22l8.85-8.55a5.58 5.58 0 0 0 0-7.9Z" transform="translate(0 -.8)"/>',
  share:'<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/>',
  film:'<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 9h5m10 0h5M2 15h5m10 0h5M7 12h10"/>',
  prev:'<path d="m14.8 5-7 7 7 7"/>', next:'<path d="m9.2 5 7 7-7 7"/>',
  close:'<path d="M5 5l14 14M19 5 5 19"/>',
  photo:'<rect width="20" height="16" x="2" y="4" rx="2"/><circle cx="8" cy="10" r="2"/><path d="m3 19 6-5 3 2 5-5 5 5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  portrait:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  wide:'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M9 21h6"/>'
}
function icon(name) {
  const node = make('span','icon')
  node.setAttribute('aria-hidden','true')
  node.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'
  return node
}
function btn(cls,label,symbol,action,iconOnly=false) {
  const el = make('button',cls)
  el.type = 'button'
  if (symbol) el.append(icon(symbol))
  if (!iconOnly) el.append(label)
  else { el.setAttribute('aria-label',label); el.title = label }
  el.onclick = action
  return el
}
const time = s => [Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
const art = (w,hero=false) => 'covers/'+(hero && w.wideCover?'hero-':'')+w.id+'.webp'
const portrait = w => w.height > w.width
let catalog, works, feature = 0, filter = '全部', onlyLikes = false, current = null
let timer, lastScroll = 0, lastFocus, photoIndex = 0
const likedKey = 'films.favorites.v1'
let likes = new Set()
try { likes = new Set(JSON.parse(localStorage.getItem(likedKey)||'[]')) } catch {}
function toast(msg) {
  $('#toast').textContent = msg
  $('#toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(()=>$('#toast').hidden = true,2600)
}
async function share() {
  const local = ['127.0.0.1','localhost'].includes(location.hostname)
  const url = location.origin+location.pathname+(current?'#/work/'+current.id:'')
  if (!local && navigator.share && matchMedia('(pointer:coarse)').matches) {
    try { await navigator.share({title:document.title,url}); return }
    catch (e) { if (e.name === 'AbortError') return }
  }
  try {
    await navigator.clipboard.writeText(url)
    toast(local?'已复制本机预览地址，仅限本机打开':(current?'作品链接已复制':'作品集链接已复制'))
  } catch { window.prompt('复制链接',url) }
}
function favorite(w,compact=false) {
  const b = btn(compact?'circle save':'glass action save','','like',()=>{
    if (likes.has(w.id)) likes.delete(w.id)
    else likes.add(w.id)
    try { localStorage.setItem(likedKey, JSON.stringify([...likes])) }
    catch { toast('浏览器未允许保存，收藏仅在本页有效') }
    update()
    if (!current && onlyLikes) renderLibrary()
    if (current) renderLibrary()
  },true)
  function update(){
    const active = likes.has(w.id)
    b.setAttribute('aria-pressed',String(active))
    const label = active?'取消收藏':'收藏'
    b.setAttribute('aria-label', label+'《'+w.title+'》')
    b.title = label
    b.replaceChildren(icon('like'))
    if (!compact) b.append(active?'已收藏':'收藏')
  }
  update()
  return b
}

function switchFeature(idx) {
  const slides = works.slice(0,3)
  feature = (idx+slides.length)%slides.length
  const work = slides[feature]
  const image = make('img',work.id)
  image.fetchPriority='high'
  image.alt = ''
  image.src = art(work,true)
  if (portrait(work) && !work.wideCover) {
    const background = image.cloneNode()
    background.className = 'soft'
    image.classList.add('tall')
    $('#art').replaceChildren(background,image)
  } else {
    $('#art').replaceChildren(image)
  }
  const info = make('div','kicker')
  const label = make('strong')
  label.append(icon('film'),'精选作品')
  info.append(label, make('span','kind',work.category),make('span','length',time(work.duration)))
  const title = make('h1',work.title.length > 7?'long':work.title.length===7?'mid':'',work.title)
  const actions = make('div','buttons')
  actions.append(btn('action primary','立即播放','play',()=>openWork(work,true)),
    btn('action glass','作品详情','info',()=>openWork(work,false)))
  $('#feature').replaceChildren(info,title,make('p','synopsis',work.description),actions)
  const nav = $('#carousel')
  if (!nav.children.length) {
    const dots = make('div','dots')
    slides.forEach((w,i)=>dots.append(btn('dot',w.title,null,()=>switchFeature(i),true)))
    nav.append(dots,btn('circle','上一部精选','prev',()=>switchFeature(feature-1),true),
      btn('circle','下一部精选','next',()=>switchFeature(feature+1),true))
  }
  nav.querySelectorAll('.dot').forEach((d,i)=>d.setAttribute('aria-pressed',String(i===feature)))
}
function card(w) {
  const section = make('article','card')
  const cover = make('div','cover')
  const poster = make('a','poster')
  poster.href = '#/work/'+w.id
  poster.setAttribute('aria-label','播放《'+w.title+'》')
  poster.onclick = e => {
    if(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    e.preventDefault()
    openWork(w,true)
  }
  const img = make('img',w.id)
  img.src = art(w)
  img.alt = ''
  img.loading='lazy'
  const play=make('span','play')
  play.append(icon('play'))
  poster.append(img,play,make('span','duration',time(w.duration)))
  cover.append(poster,favorite(w,true))
  const text = make('a','copy')
  text.href = poster.href
  text.onclick = e => {
    if(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    e.preventDefault()
    openWork(w,false)
  }
  const meta = make('div','meta')
  meta.append(make('span','',w.category),make('span','',w.language))
  if(w.process.length) {
    const count = make('span','nshots')
    count.append(icon('photo'),String(w.process.length))
    meta.append(count)
  }
  text.append(make('h3','',w.title),meta,make('p','',w.description))
  section.append(cover,text)
  return section
}
function renderLibrary() {
  const arr = works.filter(w=>(!onlyLikes || likes.has(w.id)) && (filter==='全部'||filter===w.category))
  $('#count').textContent=arr.length
  $('#liked').setAttribute('aria-pressed',String(onlyLikes))
  $('#libTitle').firstChild.textContent = onlyLikes?'我的收藏':'作品库'
  $('#hero').hidden=onlyLikes
  $('#home').classList.toggle('saved',onlyLikes)
  if (!$('#filters').children.length) {
    for(const name of ['全部', ...new Set(works.map(w=>w.category))]) {
      $('#filters').append(btn('',name,null,()=>{ filter=name;renderLibrary() }))
    }
  }
  for (const b of $('#filters').children) b.setAttribute('aria-pressed',String(filter===b.textContent))
  $('#grid').replaceChildren(...arr.map(card))
  $('#empty').hidden=arr.length!==0
  if (!arr.length) {
    $('#empty').replaceChildren(icon('like'),make('h3','',filter==='全部'?'还没有收藏作品':'该分类下还没有收藏'),
      make('p','','点击封面上的爱心，就能把作品收藏到这台设备。'),
      btn('primary action','浏览全部作品',null,()=>{ onlyLikes=false;filter='全部';renderLibrary();scrollTo(0,0) }))
  }
}

function showPhoto(i) {
  const shots=current.process
  photoIndex = (i+shots.length)%shots.length
  const shot=shots[photoIndex]
  const img=make('img')
  img.src=shot.src
  img.alt=shot.caption||current.title+' 制作过程 '+(photoIndex+1)
  $('#photo').replaceChildren(img,make('p','',shot.caption))
  const controls = $('#photoTools')
  controls.replaceChildren()
  if(shots.length>1) controls.append(
    btn('circle','上一张','prev',()=>showPhoto(photoIndex-1),true),
    make('span','', (photoIndex+1)+' / '+shots.length),
    btn('circle','下一张','next',()=>showPhoto(photoIndex+1),true))
  controls.append(btn('circle exit','关闭大图','close',()=>$('#viewer').close(),true))
  if(!$('#viewer').open) $('#viewer').showModal()
}
function processGallery(w){
  const section = make('section','process')
  section.append(make('h2','','制作过程'))
  if(!w.process.length) {
    const msg=make('p','noShots')
    msg.append(icon('photo'),'制作截图待补充')
    section.append(msg)
  } else {
    const grid = make('div','shots')
    w.process.forEach((shot,i)=>{
      const b=btn('shot','查看截图 '+(i+1),null,()=>showPhoto(i),true)
      const img=make('img')
      img.src=shot.src
      img.alt=shot.caption||w.title+' 制作截图 '+(i+1)
      img.loading='lazy'
      b.append(img)
      if(shot.caption)b.append(make('span','',shot.caption))
      grid.append(b)
    })
    section.append(grid)
  }
  return section
}
function renderDetail(w, play) {
  const detail=$('#detail')
  const back=btn('back',onlyLikes?'返回收藏':'返回作品库','prev',goBack)
  const bar=make('div','detailBar')
  bar.append(back,$('#library .rights').cloneNode(true))
  const video=make('video')
  video.controls=true
  video.playsInline=true
  video.poster=art(w)
  video.preload='metadata'
  video.setAttribute('aria-label',w.title)
  video.src='media/'+w.id+'.mp4'
  const media=make('div','screen')
  const error=make('div','mediaError')
  error.hidden=true
  error.append(make('p','','当前网络未能加载视频。'),btn('action primary','重新播放',null,()=>{
    error.hidden=true
    video.load()
    video.play().catch(()=>{})
  }))
  const direct=make('a','direct','直接打开视频')
  direct.href=video.src
  error.append(direct)
  video.addEventListener('error',()=>{ error.hidden=false })
  media.append(video,error)
  const layout=make('div','layout'+(portrait(w)?' vertical':''))
  const info=make('div','details')
  const title=make('div','detailTitle')
  title.append(make('h1','',w.title), favorite(w,true))
  const meta=make('div','meta')
  const format=make('span')
  format.append(icon(portrait(w)?'portrait':'wide'),portrait(w)?'竖屏':'横屏')
  const duration=make('span')
  duration.append(icon('clock'),time(w.duration))
  meta.append(make('span','',w.category),make('span','',w.language),format,duration)
  info.append(title,meta,make('p','description',w.description),processGallery(w))
  layout.append(media,info)
  detail.replaceChildren(bar,layout)
  if (play) video.play().catch(()=>{})
}
function openWork(w,play) {
  lastScroll=window.scrollY
  lastFocus=document.activeElement
  history.pushState({fromLibrary:true},'', '#/work/'+w.id)
  route(play)
}
function goBack() {
  if(history.state?.fromLibrary) history.back()
  else {history.replaceState(null,'',location.pathname+location.search);route()}
}
function home() {
  onlyLikes=false
  filter='全部'
  lastScroll=0
  lastFocus=null
  history.replaceState(null,'',location.pathname+location.search)
  route()
  renderLibrary()
}
function route(play=false) {
  if ($('#viewer').open) $('#viewer').close()
  const id=location.hash.match(/^#\/work\/([a-z0-9_-]+)$/i)?.[1]
  const w=works.find(x=>x.id===id)
  const prev=$('video')
  if (prev) {prev.pause();prev.removeAttribute('src');prev.load()}
  current=w
  $('#home').hidden=!!w
  $('#detail').hidden=!w
  $('#liked').hidden=!!w
  $('#share').replaceChildren(icon('share'),make('span','',w?'分享作品':'分享作品集'))
  $('#share').setAttribute('aria-label',w?'分享作品':'分享作品集')
  document.title=w?w.title+' · '+catalog.title:catalog.title
  if(w){
    renderDetail(w,play)
    window.scrollTo(0,0)
    if(history.state?.fromLibrary) $('#detail .back').focus({preventScroll:true})
  } else {
    $('#detail').replaceChildren()
    if(lastFocus?.isConnected) lastFocus.focus({preventScroll:true})
    window.scrollTo(0,lastScroll)
    if(id) toast('这部作品暂时不可用')
  }
}
function bind() {
  $('.brand span').textContent = catalog.title
  $('.brand').onclick = e => {
    if(e.ctrlKey||e.metaKey||e.shiftKey)return
    e.preventDefault()
    home()
  }
  $('#liked').append(icon('like'),make('span','','我的收藏'))
  $('#liked').onclick=()=>{
    onlyLikes=!onlyLikes
    filter='全部'
    renderLibrary()
    window.scrollTo(0,0)
  }
  $('#share').onclick=share
  $('#viewer').addEventListener('click',e=>{
    if(e.target===$('#viewer')||e.target===$('#photo'))$('#viewer').close()
  })
  document.addEventListener('keydown',e=>{
    if($('#viewer').open) {
      if(e.key==='ArrowLeft')showPhoto(photoIndex-1)
      if(e.key==='ArrowRight')showPhoto(photoIndex+1)
    } else if(e.key==='Escape'&&current&&!document.fullscreenElement)goBack()
  })
  let from
  $('#hero').addEventListener('touchstart', e=>{from=e.touches[0]},{passive:true})
  $('#hero').addEventListener('touchend', e=>{
    const end=e.changedTouches[0]
    if(!from||!end)return
    const dx=end.clientX-from.clientX
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(end.clientY-from.clientY)*1.5)
      switchFeature(feature+(dx>0?-1:1))
    from=null
  },{passive:true})
  history.scrollRestoration='manual'
  window.addEventListener('popstate',()=>route())
}
async function start() {
  try {
    const res=await fetch('catalog.json',{cache:'no-cache'})
    if(!res.ok)throw new Error('catalog')
    catalog=await res.json()
    works=catalog.works
    bind()
    switchFeature(0)
    renderLibrary()
    route()
  } catch(e) {
    console.error(e)
    $('#status').replaceChildren(make('p','','作品列表加载失败，请检查网络后重试。'),
      btn('action primary','重新加载',null,()=>location.reload()))
  }
}
start()
