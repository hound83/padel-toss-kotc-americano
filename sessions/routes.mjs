import {api} from './api.mjs';

export const publicFiles = [
  'index.html','kijken.html','aanmelden.html','poll.js','my-polls.js','poll-common.js','poll-player-cards.js','organizer-hub.js','poll.css','round-planner.js','court-clock.js','court-clock.css','vendor/howler.core.min.js','ranking.js','session-admin.js','name-hint.js',
  'schedule-document.js','share-v3.js','sw.js','manifest.webmanifest','visual-theme.css',
  'icon.svg','icon-192.png','icon-512.png','vendor/ui.js','vendor/inter.woff2','planner-ui.js','team-ui.js','tournament.js','assets/mode-team.svg','assets/mode-toss.svg','assets/mode-koc.svg',
  'assets/mode-americano.svg','assets/mode-split.svg','assets/mode-split-en.svg'
];
export async function serve(request,env){
  const url=new URL(request.url),path=url.pathname;
  if(path.startsWith('/api/')){
    const response=await api(request,env.DB,Date.now(),env.PADEL_ADMIN_PASSWORD);
    if(path.startsWith('/api/manage') || path.startsWith('/api/s/') || path==='/api/sessions')
      response.headers.set('X-Planner-Time',String(Date.now()));
    return response;
  }
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  const guest=path.startsWith('/s/'),owner=path.startsWith('/b/') || /^\/beheer\/sessie\/[a-f0-9-]{36}\/?$/.test(path);
  const poll=/^\/(?:aanmaken\/?|mijn-polls\/?|beheer\/?|(?:aanmelden|beheer)\/[0-9a-f]{14}\/?)$/.test(path);
  const file=poll?'aanmelden.html':guest?'kijken.html':owner || path==='/'?'index.html':path.slice(1);
  if(!publicFiles.includes(file))return new Response(null,{status:404});
  const resource=new URL('/'+file,url);
  const asset=await env.ASSETS.fetch(new Request(resource,{method:request.method}));
  if(!file.endsWith('.html') || !asset.ok)return asset;
  const headers=new Headers(asset.headers);
  headers.delete('content-length');headers.delete('content-encoding');headers.delete('etag');
  headers.set('Cache-Control',guest || owner || poll?'private, no-store':'no-cache');
  headers.set('Referrer-Policy','no-referrer');headers.set('X-Robots-Tag','noindex, nofollow');
  headers.set('Content-Type','text/html; charset=utf-8');
  let body=request.method==='HEAD'?null:(await asset.text()).replace('<head>','<head><base href="/"><meta name="koriander-sessions" content="1"><meta name="referrer" content="no-referrer">');
  // Count public planner visits only; never inject analytics into private session routes.
  if(body!==null && !guest && !owner && !poll && (path==='/' || path==='/index.html') && !url.search && url.hostname==="padel.hound83.workers.dev"){
    const analytics="<!-- Cloudflare Web Analytics --><script type=\"module\">(function loadPublicAnalytics(location,document,hostname,token){\n  if(!location||location.protocol!==\"https:\"||location.hostname!==hostname||![\"/\",\"/index.html\"].includes(location.pathname)||location.search||location.hash||!document?.head)return;\n  if(document.querySelector('script[data-cf-beacon]'))return;\n  const script=document.createElement(\"script\");\n  script.type=\"module\";\n  script.src=\"https://static.cloudflareinsights.com/beacon.min.js\";\n  script.setAttribute(\"data-cf-beacon\",JSON.stringify({token}));\n  document.head.appendChild(script);\n})(typeof window!==\"undefined\"?window.location:null,typeof document!==\"undefined\"?document:null,\"padel.hound83.workers.dev\",\"21e097ce818d415597a13aa97a7ae68b\");</script><!-- End Cloudflare Web Analytics -->";
    body=body.replace('</body>',analytics+'\n</body>');
  }
  return new Response(body,{status:200,headers});
}
