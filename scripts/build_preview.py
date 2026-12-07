#!/usr/bin/env python3
"""Builds a self-contained static preview (one HTML file) from pages captured off a running server.
Usage: BASE=http://localhost:3100 python3 scripts/build_preview.py <out.html>   (server must be running, built output present)"""
import re, base64, os, sys, subprocess, json, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get('BASE', 'http://localhost:3100'); OUT = sys.argv[1]
MEDIA = os.path.join(ROOT, 'apps/web/.next/static/media/')
PAGES = json.loads(os.environ['PAGES_JSON']) if os.environ.get('PAGES_JSON') else [('home', '/'), ('features', '/features'), ('how', '/how-it-works'), ('report', '/report'), ('signup', '/sign-up'), ('forgot', '/forgot-password'), ('trust', '/trust'), ('pricing', '/pricing'), ('contact', '/contact')]
COOKIE = os.environ.get('PP_COOKIE', '')
def get(path, lang='en'): return subprocess.check_output(['curl', '-s', '-H', f'Cookie: pp_locale={lang}' + (f'; {COOKIE}' if COOKIE else ''), BASE + path]).decode()
home = get('/'); css_path = re.search(r'/_next/static/css/[^"]+\.css', home).group(0); css = get(css_path)
keep = re.compile(r'(inter-latin-wght-normal|cairo-(arabic|latin)-wght-normal|b612-mono-latin-700-normal)')
def face(m):
    blk = m.group(0); w = re.search(r'url\(/_next/static/media/([^)]+\.woff2)\)', blk)
    if not w or not keep.search(w.group(1)): return ''
    data = base64.b64encode(open(MEDIA + w.group(1), 'rb').read()).decode()
    return re.sub(r'src:[^;]*;', f'src:url(data:font/woff2;base64,{data}) format("woff2");', blk, count=1)
css = re.sub(r'@font-face\{[^}]*\}', face, css)
def body(h):
    b = re.search(r'<body[^>]*>(.*)</body>', h, re.S).group(1)
    b = re.sub(r'<script\b.*?</script>', '', b, flags=re.S); b = re.sub(r'<link[^>]*>', '', b)
    return b
tpl = ''; route = {}
for name, path in PAGES:
    route[path] = name
    for lang in ('en', 'ar'): tpl += f'<template id="t-{name}-{lang}">{body(get(path, lang))}</template>'
js = r'''
const ROUTE=__ROUTE__; let lang='en', page='home'; const root=document.getElementById('view');
function show(p,l){page=p;lang=l;root.innerHTML=document.getElementById('t-'+p+'-'+l).innerHTML;document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';window.scrollTo(0,0);wire();reveal();}
function reveal(){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target);}}),{threshold:.15,rootMargin:'0px 0px -8% 0px'});
 root.querySelectorAll('.pp-reveal, h1:has(.pp-word), h2:has(.pp-word), h3:has(.pp-word)').forEach(el=>io.observe(el));
 const h=root.querySelector('#site-header');}
window.addEventListener('scroll',()=>{const h=document.getElementById('site-header');if(h)h.classList.toggle('is-scrolled',scrollY>12);},{passive:true});
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.style.opacity=1;clearTimeout(window._t);window._t=setTimeout(()=>t.style.opacity=0,3200);}
function wire(){
 root.querySelectorAll('a[href]').forEach(a=>{const h=a.getAttribute('href');if(!h.startsWith('/'))return;a.addEventListener('click',e=>{e.preventDefault();const k=ROUTE[h.split('#')[0].split('?')[0]];
  if(h.includes('#demo')){show('home',lang);return;}
  if(k)show(k,lang);else toast(lang==='ar'?'هذه الصفحة غير مضمّنة في المعاينة الثابتة':'Not included in this static preview. Run the app to see it.');});});
 root.querySelectorAll('button[lang]').forEach(b=>b.addEventListener('click',()=>show(page,lang==='en'?'ar':'en')));
 root.querySelectorAll('form').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();if(f.closest('#demo'))return runDemo(f.closest('#demo'));toast(lang==='ar'?'معاينة ثابتة: لا يُرسل شيء':'Static preview: nothing is submitted. Run the app for the working flow.');}));}
function runDemo(box){const lis=[...box.querySelectorAll('ol li')],btn=box.querySelector('form button[type=submit]');
 box.querySelectorAll('.demo-card').forEach(x=>x.remove());
 const card=document.createElement('div');card.className='demo-card mt-4 rounded-2xl bg-white p-4 text-midnight shadow-lg';card.style.display='none';
 card.innerHTML='<p class="text-[0.8125rem] font-semibold">PlatePing — '+(lang==='ar'?'تنبيه بشأن مركبتك':'Vehicle alert')+'</p><p class="mt-1 text-sm text-slate-700">'+(lang==='ar'?'أبلغ شخص أن مركبتك قد تعيق سيارة أخرى. افتح PlatePing لمراجعة الطلب والرد عليه.':'Someone has reported that your vehicle may be blocking another car. Open PlatePing to review the request and respond.')+'</p>';
 box.querySelector('ol').after(card);lis.forEach(l=>{l.style.opacity=.35;l.style.borderColor='';});if(btn)btn.disabled=true;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 lis.forEach((l,i)=>setTimeout(()=>{l.style.opacity=1;l.style.borderColor=i===lis.length-1?'#22C55E':'#8EA2F8';if(i>=2)card.style.display='block';if(i===lis.length-1&&btn)btn.disabled=false;},reduce?0:i*1000));}
function bar(){document.documentElement.style.setProperty('--barh',document.getElementById('bar').offsetHeight+'px');}
addEventListener('resize',bar);bar();
show('home','en');
document.querySelectorAll('#bar button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.l)show(page,lang==='en'?'ar':'en');else show(b.dataset.p,lang);}));
'''.replace('__ROUTE__', json.dumps(route))
TITLE = os.environ.get('PREVIEW_TITLE', 'Static preview of the running site')
labels = json.loads(os.environ['LABELS_JSON']) if os.environ.get('LABELS_JSON') else {'home': 'Home', 'features': 'Features', 'how': 'How it works', 'report': 'Report a vehicle', 'signup': 'Sign up', 'forgot': 'Forgot password', 'trust': 'Trust &amp; safety', 'pricing': 'Pricing', 'contact': 'Contact'}
bar = ''.join(f'<button data-p="{n}">{labels[n]}</button>' for n, _ in PAGES)
html = f'''<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>PlatePing — {TITLE}</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23101828'/%3E%3Cpath d='M16 14h20a13 13 0 0 1 0 26h-8v10h-12z' fill='%236D83F2'/%3E%3C/svg%3E">
<style>{css}
:root{{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}}
#view{{position:relative;padding-top:var(--barh,0px)}}
.skip-link{{display:none!important}} aside.fixed{{top:var(--barh,0px)!important}} .sticky.top-0{{top:var(--barh,0px)!important}}
#bar{{position:fixed;inset-inline:0;top:0;z-index:80;background:#fff;border-bottom:1px solid #e2e8f0;padding:6px 12px;font:13px system-ui,sans-serif;display:flex;gap:6px;flex-wrap:wrap;align-items:center;color:#334155}}
#bar button{{border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:6px 10px;cursor:pointer;font:inherit;min-height:32px}} #bar button:hover{{background:#eef2ff}} #bar b{{margin-inline-end:6px}}
#toast{{position:fixed;inset-inline:16px;bottom:16px;z-index:70;background:#101828;color:#fff;border-radius:10px;padding:12px 16px;opacity:0;transition:opacity .2s;font:14px system-ui,sans-serif;pointer-events:none}}
</style></head><body class="min-h-screen font-sans antialiased">
<div id="bar" dir="ltr"><b>{TITLE}</b>{bar}<button data-l="1">EN / عربي</button></div>
<div id="view"></div><div id="toast" role="status"></div>{tpl}<script>{js}</script></body></html>'''
open(OUT, 'w').write(html); print(f'{len(html)/1e6:.2f} MB')
