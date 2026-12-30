/* Servidor local do app + nuvem (Supabase) simulada em memória, para os testes. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const d=path.join(__dirname,'..');
exports.mk=async()=>{
 const st={delay:0,status:200,sb:200,bytes:0,rows:new Map(),files:new Map(),dir:d,t:Date.now(),patchBytes:0,docHits:0};
 const s=http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');let p=path.join(st.dir,u.pathname);if(p.endsWith('/'))p+='index.html';const html=p.endsWith('.html');
  if(html){st.docHits++;if(st.delay)await new Promise(k=>setTimeout(k,st.delay));if(st.status!=200){r.statusCode=st.status;r.setHeader('content-type','text/html');return r.end('<h1>pagina de erro</h1>')}}
  try{const b=fs.readFileSync(p);r.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.png':'image/png'}[path.extname(p)]||'application/json');r.end(b)}catch(e){r.statusCode=404;r.end()}});
 await new Promise(k=>s.listen(0,k));const url='http://localhost:'+s.address().port+'/';
 const b=await chromium.launch({args:['--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost']});
 const dev=async(o={})=>{const c=await b.newContext({viewport:{width:390,height:844},...o});
  await c.route(u=>!u.href.startsWith('http://localhost'),async rt=>{const q=rt.request(),u=new URL(q.url());
   if(!u.hostname.endsWith('supabase.co'))return rt.abort();
   const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
   if(q.method()=='OPTIONS')return rt.fulfill({status:200,headers:h});
   const J=(o,s=200)=>rt.fulfill({status:s,headers:h,contentType:'application/json',body:JSON.stringify(o)});
   if(u.pathname.includes('/auth/'))return J({access_token:'x',refresh_token:'y',expires_in:360000,user:{id:'u1',email:'teste@example.com',user_metadata:{name:'Teste'}}});
   if(st.sb!=200)return J({message:'erro simulado'},st.sb);
   if(u.pathname.includes('/storage/')){if(st.semPasta)return J({message:'Bucket not found'},404);const k=decodeURIComponent(u.pathname.split('/documentos/')[1]);
     if(q.method()=='POST'){st.files.set(k,q.postDataBuffer());return J({Key:k})}
     if(q.method()=='DELETE'){st.files.delete(k);return J({})}
     return st.files.has(k)?rt.fulfill({status:200,headers:h,contentType:q.headers()['x-t']||'application/pdf',body:st.files.get(k)}):J({message:'not found'},404)}
   if(!u.pathname.includes('cv_docs'))return J({message:'Bucket not found'},404);
   const g=k=>u.searchParams.get(k),now=()=>new Date(st.t=Math.max(st.t+1,Date.now())).toISOString();
   if(q.method()=='GET'){let R=[...st.rows.values()];if(g('path')){const m=/^(not\.)?(eq|like)\.(.*)$/.exec(g('path'));const f=x=>m[2]=='eq'?x.path==m[3]:x.path.startsWith(m[3].replace(/\*$/,''));R=R.filter(x=>m[1]?!f(x):f(x));}if(g('updated_at'))R=R.filter(x=>'gte.'+x.updated_at>=g('updated_at'));
     R.sort((a,b)=>a.updated_at<b.updated_at?-1:1);const o=+g('offset')||0;R=R.slice(o,o+(+g('limit')||1e9));st.bytes+=JSON.stringify(R).length;return J(R)}
   const body=q.postDataJSON();st.patchBytes+=q.postData().length;
   if(q.method()=='POST'){if(st.rows.has(body.path))return J({},409);const x={...body,updated_at:now()};st.rows.set(x.path,x);return J([x],201)}
   const x=st.rows.get(g('path').slice(3));if(!x||'eq.'+x.updated_at!=g('updated_at'))return J([]);Object.assign(x,body,{updated_at:now()});return J([x]);});
  return c};
 const login=async p=>{await p.goto(url);await p.fill('[name=email]','teste@example.com');await p.fill('[name=password]','abcdefgh1');await p.click('#authform button[type=submit]');};
 return {st,url,b,dev,login,close:async()=>{await b.close();s.close()}}};
let falhas=0;
exports.confere=(nome,ok,extra)=>{if(!ok)falhas++;console.log((ok?'ok    ':'FALHOU ')+nome+(ok||extra===undefined?'':' → '+JSON.stringify(extra)))};
exports.fim=()=>{console.log(falhas?falhas+' falha(s)':'tudo certo');process.exit(falhas?1:0)};
exports.W=ms=>new Promise(r=>setTimeout(r,ms));
