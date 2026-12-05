/* FONT cloud bridge: local IndexedDB remains the offline-first source; signed-in admins sync to Supabase. */
(() => {
  const cfg=window.FONT_CONFIG;
  if(!cfg||!window.supabase){console.warn('FONT Cloud: Supabase client/config missing');return;}
  const sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey);
  let user=null, syncing=false;
  const $=s=>document.querySelector(s);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mount(){
    if($('#font-cloud-control'))return;
    const el=document.createElement('div');el.id='font-cloud-control';el.style.cssText='position:fixed;right:16px;bottom:16px;z-index:99999;font:14px Pretendard,system-ui,sans-serif';
    el.innerHTML=`<button id="font-cloud-open" style="border:0;border-radius:999px;padding:11px 16px;background:#2563eb;color:white;font-weight:700;box-shadow:0 5px 22px #0004;cursor:pointer">☁ FONT 클라우드 로그인</button><div id="font-cloud-box" style="display:none;width:min(340px,calc(100vw - 32px));margin-top:8px;padding:16px;background:#101a2d;color:#eef4ff;border:1px solid #34425c;border-radius:14px;box-shadow:0 12px 35px #0006"><b>FONT 클라우드</b><p id="font-cloud-status" style="color:#aebbd1;font-size:12px">로그인하면 이 기기의 문서를 클라우드에 동기화합니다.</p><div id="font-cloud-form"><input id="font-cloud-email" type="email" placeholder="관리자 이메일" style="width:100%;padding:10px;margin:5px 0;background:#0b1220;color:white;border:1px solid #43516a;border-radius:8px"><input id="font-cloud-pass" type="password" placeholder="비밀번호" style="width:100%;padding:10px;margin:5px 0;background:#0b1220;color:white;border:1px solid #43516a;border-radius:8px"><button id="font-cloud-login" style="width:100%;padding:10px;border:0;border-radius:8px;background:#3b82f6;color:white;font-weight:700">로그인 및 동기화</button></div><button id="font-cloud-logout" style="display:none;width:100%;padding:9px;margin-top:8px;border:1px solid #43516a;border-radius:8px;background:#1b2942;color:white">로그아웃</button><a href="./admin/" style="display:block;color:#93c5fd;margin-top:10px;font-size:12px">FONT ADMIN 열기 ↗</a></div>`;
    document.body.appendChild(el);
    $('#font-cloud-open').onclick=()=>{$('#font-cloud-box').style.display=$('#font-cloud-box').style.display==='block'?'none':'block';};
    $('#font-cloud-login').onclick=login;
    $('#font-cloud-logout').onclick=async()=>{await sb.auth.signOut();user=null;renderState();};
  }
  function status(t){const e=$('#font-cloud-status');if(e)e.textContent=t;}
  function renderState(){if(!$('#font-cloud-status'))return;$('#font-cloud-form').style.display=user?'none':'block';$('#font-cloud-logout').style.display=user?'block':'none';$('#font-cloud-open').textContent=user?'☁ 클라우드 연결됨':'☁ FONT 클라우드 로그인';status(user?`로그인: ${user.email||user.id}`:'로그인하면 이 기기의 문서를 클라우드에 동기화합니다.');}
  async function adminCheck(){const {data,error}=await sb.from('font_admins').select('active').eq('user_id',user.id).maybeSingle();if(error)throw error;if(!data||data.active!==true)throw new Error('이 계정은 FONT 관리자로 등록되어 있지 않습니다.');}
  async function syncDocs(){if(!user||syncing)return;syncing=true;try{
    if(typeof loadAllDocs==='function')await loadAllDocs();
    const {data:remote,error}=await sb.from('font_documents').select('id,title,content,updated_at,created_at').eq('owner_id',user.id);if(error)throw error;
    const local=(typeof docsCache!=='undefined' && Array.isArray(docsCache))?docsCache:[];const byId=new Map((remote||[]).map(d=>[d.id,d]));
    // Keep newer local copies; upload local-only or newer documents, and import remote-only documents.
    for(const d of local){const r=byId.get(d.id);const lu=Date.parse(d.updatedAt||0)||0,ru=Date.parse(r?.updated_at||0)||0;if(!r||lu>ru){const {error:e}=await sb.from('font_documents').upsert({id:d.id,owner_id:user.id,title:d.title||'제목 없는 문서',content:d.content||'',updated_at:d.updatedAt||new Date().toISOString()},{onConflict:'id'});if(e)throw e;}}
    for(const r of (remote||[])){const l=local.find(x=>x.id===r.id);const ru=Date.parse(r.updated_at||r.created_at||0)||0;const lu=Date.parse(l?.updatedAt||0)||0;if(!l||ru>lu){const d={id:r.id,title:r.title,content:r.content,updatedAt:r.updated_at||r.created_at||new Date().toISOString()};if(typeof dbRun==='function')await dbRun('readwrite',store=>store.put(d));}}
    if(typeof loadAllDocs==='function')await loadAllDocs();if(typeof renderRecentDocs==='function')renderRecentDocs();status(`동기화 완료 · ${local.length+(remote||[]).filter(r=>!local.some(l=>l.id===r.id)).length}개 문서`);
  }finally{syncing=false;}}
  async function login(){const email=$('#font-cloud-email').value.trim(),password=$('#font-cloud-pass').value;$('#font-cloud-login').disabled=true;try{const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;user=data.user;await adminCheck();renderState();await syncDocs();}catch(e){await sb.auth.signOut();user=null;renderState();status(e.message||'로그인에 실패했습니다.');}finally{$('#font-cloud-login').disabled=false;}}
  function installWriteHook(){if(typeof window.writeDoc!=='function'||window.writeDoc.__fontCloudWrapped)return;const original=window.writeDoc;const wrapped=async function(doc){await original.apply(this,arguments);if(user){const {error}=await sb.from('font_documents').upsert({id:doc.id,owner_id:user.id,title:doc.title||'제목 없는 문서',content:doc.content||'',updated_at:doc.updatedAt||new Date().toISOString()},{onConflict:'id'});if(error){status('로컬 저장은 완료했지만 클라우드 저장 실패: '+error.message);}else status('클라우드에 저장됨');}};wrapped.__fontCloudWrapped=true;window.writeDoc=wrapped;}
  function installDeleteHook(){if(typeof window.deleteDocumentFromStorage!=='function'||window.deleteDocumentFromStorage.__fontCloudWrapped)return;const original=window.deleteDocumentFromStorage;const wrapped=async function(id){await original.apply(this,arguments);if(user){const {error}=await sb.from('font_documents').delete().eq('id',id).eq('owner_id',user.id);if(error)status('클라우드 삭제 실패: '+error.message);}};wrapped.__fontCloudWrapped=true;window.deleteDocumentFromStorage=wrapped;}
  document.addEventListener('DOMContentLoaded',async()=>{mount();installWriteHook();installDeleteHook();const {data}=await sb.auth.getSession();if(data.session){user=data.session.user;try{await adminCheck();renderState();await syncDocs();}catch(e){await sb.auth.signOut();user=null;renderState();status(e.message);}}else renderState();});
})();
