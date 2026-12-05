(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cfg = window.FONT_CONFIG || {};
  const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey);
  let currentUser = null, docs = [];
  const msg = (s, bad=false) => { const el=$('#app').classList.contains('hidden') ? $('#login-message') : $('#app-message'); if(el){el.textContent=s;el.className=bad?'notice error':'notice';el.classList.remove('hidden');} };
  const date = s => s ? new Date(s).toLocaleString('ko-KR') : '-';
  async function checkAdmin(user){
    const {data,error}=await client.from('font_admins').select('display_name,active').eq('user_id',user.id).maybeSingle();
    if(error) throw error; if(!data || data.active!==true) throw new Error('이 계정에는 FONT 관리자 권한이 없습니다.'); return data;
  }
  async function showApp(){
    $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
    $('#who').textContent=currentUser.email||currentUser.id;
    await refresh();
  }
  async function refresh(){
    msg('데이터를 불러오는 중…');
    const [d,s,l]=await Promise.all([
      client.from('font_documents').select('id,title,owner_id,updated_at,created_at').order('updated_at',{ascending:false}).limit(200),
      client.from('font_site_settings').select('key,value,is_public,updated_at').order('key'),
      client.from('font_activity_logs').select('id,actor_id,action,target_type,target_id,details,created_at').order('created_at',{ascending:false}).limit(100)
    ]);
    if(d.error) throw d.error; if(s.error) throw s.error; if(l.error) throw l.error;
    docs=d.data||[]; $('#doc-count').textContent=docs.length; $('#setting-count').textContent=(s.data||[]).length; $('#log-count').textContent=(l.data||[]).length;
    renderDocs(); renderSettings(s.data||[]); renderLogs(l.data||[]); $('#message').classList.add('hidden');
  }
  function renderDocs(){
    $('#docs-body').innerHTML=docs.map(d=>`<tr><td><b>${esc(d.title||'제목 없는 문서')}</b><div class="muted">${esc(d.id)}</div></td><td>${esc(d.owner_id)}</td><td>${date(d.updated_at)}</td><td><div class="actions"><button class="btn" data-view="${esc(d.id)}">내용 보기</button><button class="btn danger" data-delete="${esc(d.id)}">삭제</button></div></td></tr>`).join('')||'<tr><td colspan="4" class="muted">저장된 문서가 없습니다.</td></tr>';
  }
  function renderSettings(items){
    $('#settings-list').innerHTML=items.map(x=>`<div class="setting"><div><b>${esc(x.key)}</b><div class="muted">공개: ${x.is_public?'예':'아니오'}</div></div><div><textarea rows="2" data-setting="${esc(x.key)}">${esc(typeof x.value==='string'?x.value:JSON.stringify(x.value,null,2))}</textarea><button class="btn primary" data-save-setting="${esc(x.key)}">저장</button></div></div>`).join('')||'<p class="muted">설정이 없습니다.</p>';
  }
  function renderLogs(items){$('#logs-body').innerHTML=items.map(x=>`<tr><td>${date(x.created_at)}</td><td>${esc(x.action)}</td><td>${esc(x.target_type||'-')} / ${esc(x.target_id||'-')}</td><td>${esc(x.actor_id||'-')}</td></tr>`).join('')||'<tr><td colspan="4">기록이 없습니다.</td></tr>';}
  async function log(action,type,id,details={}){await client.from('font_activity_logs').insert({actor_id:currentUser.id,action,target_type:type,target_id:id,details});}
  $('#login-form').addEventListener('submit',async e=>{e.preventDefault();$('#login-btn').disabled=true;try{const email=$('#email').value.trim(),password=$('#password').value;const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;currentUser=data.user;await checkAdmin(currentUser);await showApp();}catch(err){await client.auth.signOut();msg(err.message||'로그인에 실패했습니다.',true);}finally{$('#login-btn').disabled=false;}});
  $('#logout').addEventListener('click',async()=>{await client.auth.signOut();location.reload();});
  $('#refresh').addEventListener('click',()=>refresh().catch(e=>msg(e.message,true)));
  document.addEventListener('click',async e=>{
    const v=e.target.closest('[data-view]'); if(v){const {data,error}=await client.from('font_documents').select('title,content,updated_at').eq('id',v.dataset.view).maybeSingle();if(error||!data){msg(error?.message||'문서를 찾을 수 없습니다.',true);return;}$('#preview-title').textContent=data.title||'제목 없는 문서';$('#preview-content').textContent=data.content||'';$('#preview').classList.remove('hidden');return;}
    const del=e.target.closest('[data-delete]');if(del){if(!confirm('이 문서를 서버에서 영구 삭제할까요?'))return;const {error}=await client.from('font_documents').delete().eq('id',del.dataset.delete);if(error){msg(error.message,true);return;}await log('document.delete','document',del.dataset.delete);await refresh();msg('문서를 삭제했습니다.');return;}
    const save=e.target.closest('[data-save-setting]');if(save){const key=save.dataset.saveSetting,area=document.querySelector(`[data-setting="${CSS.escape(key)}"]`);let value=area.value;try{value=JSON.parse(value);}catch{}const {error}=await client.from('font_site_settings').update({value,updated_by:currentUser.id,updated_at:new Date().toISOString()}).eq('key',key);if(error){msg(error.message,true);return;}await log('setting.update','setting',key);msg(`${key} 설정을 저장했습니다.`);}
  });
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-panel]').forEach(p=>p.classList.add('hidden'));document.querySelector(`[data-panel="${b.dataset.tab}"]`).classList.remove('hidden');}));
  client.auth.getSession().then(async({data,error})=>{if(error)throw error;if(data.session){currentUser=data.session.user;await checkAdmin(currentUser);await showApp();}}).catch(async e=>{await client.auth.signOut();msg(e.message||'세션 확인 실패',true);});
})();
