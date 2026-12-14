const el=id=>document.getElementById(id);
export const refs=[];
export function updateCounts(){
 const raw=el('promptsArea').value;
 el('promptCharCount').textContent=raw.length+' characters';
 el('promptCount').textContent=(el('multiPromptCheck').checked?raw.split('\n').filter(s=>s.trim()).length:+!!raw.trim())+' prompt(s)'
}
function preview(){
 const box=el('refImagesPreview');box.replaceChildren();
 refs.forEach((r,i)=>{
 const img=new Image();img.src='data:'+r.mime_type+';base64,'+r.data;img.title='Nhấp để bỏ ảnh';img.onclick=()=>{refs.splice(i,1);preview()};box.append(img)
 })
}
async function images(files){
 for(const f of files){
 if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>5*1024**2||refs.length>=3){alert('Tối đa 3 ảnh JPG, PNG hoặc WebP, mỗi ảnh dưới 5 MB.');break}
 const data=await new Promise((ok,bad)=>{const rd=new FileReader();rd.onload=()=>ok(rd.result.split(',')[1]);rd.onerror=bad;rd.readAsDataURL(f)});
 refs.push({type:'image',mime_type:f.type,data})
 }
 preview()
}
export function wire(show){
 el('fullUI').hidden=chrome.runtime.getManifest().background.service_worker!=='background.js';const keys=['gen','workflow','tasks','tools','templates','photos','history','studio'];
 const tabs=keys.map((k,i)=>{
 const b=document.querySelector('nav.tobyflow-tabs [data-tab="tab-'+k+'"]:not(#tabStoreBtn)');
 b.onclick=()=>show(i);return b
 });
 const on=(id,fn)=>{if(el(id))el(id).onclick=fn};
 const go=(n,...ids)=>ids.forEach(id=>on(id,()=>show(n)));
 go(3,'settingsDropdownBtn','genApiSettingBtn','openSettingsBtn','apiConnectionsManage','genMoreSettingsBtn','genRunModeBtn');
 go(7,'chatAIBtn');go(4,'tabStoreBtn');go(2,'genBatchListBtn');
 on('genBatchAddBtn',()=>{el('multiPromptCheck').checked=true;el('promptsArea').value+='\n';el('promptsArea').focus();updateCounts()});
 on('promptSaveBtn',async()=>{await chrome.storage.local.set({directPrompt:el('promptsArea').value});el('promptSaveBtn').title='Đã lưu';alert('Đã lưu prompt trên máy. Bấm nút tìm để nạp lại.')});
 on('promptSearchBtn',async()=>{const v=(await chrome.storage.local.get('directPrompt')).directPrompt;if(v&&(!el('promptsArea').value||confirm('Nạp lại prompt đã lưu?'))){el('promptsArea').value=v;updateCounts()}else if(!v)alert('Chưa có prompt đã lưu.')});
 on('openSidebarGenerateBtn',()=>chrome.tabs.create({url:chrome.runtime.getURL('api.html')}));
 on('genQtyMinus',()=>el('quantitySelect').stepDown());on('genQtyPlus',()=>el('quantitySelect').stepUp());
 el('multiPromptCheck').onchange=updateCounts;
 on('genMcpSettingBtn',()=>alert('MCP sử dụng kết nối của bản TobyFlow gốc. Chế độ API riêng không cung cấp MCP.'));
 const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.multiple=true;input.onchange=()=>{images(input.files);input.value=''};
 on('openImagePickerBtn',()=>input.click());on('clearAllGenRefsBtn',()=>{refs.length=0;preview()});
 const area=el('refImagesSection');area.ondragover=e=>e.preventDefault();area.ondrop=e=>{e.preventDefault();images(e.dataTransfer.files)};
 const models=el('imageModel');
 models.replaceChildren(...[['text','Text API'],['image','Gemini Image'],['video','Gemini Video'],['web','Web']].map(([k,v])=>new Option(v,k)));
 const kind=el('kind');
 const sync=()=>{
 models.value=kind.value;
 const v=kind.value==='video'?'Video':'Image';
 el('genType').value=v;el('genCompactBar').dataset.genMode=v.toLowerCase();
 document.querySelectorAll('#genTypeToggle button').forEach(b=>b.classList.toggle('active',b.dataset.value===v&&kind.value!=='text'));
 };
 kind.addEventListener('change',sync);
 const setMode=k=>{kind.value=k;kind.dispatchEvent(new Event('change'))};
 models.onchange=()=>setMode(models.value);
 document.querySelectorAll('#genTypeToggle button').forEach(b=>b.onclick=()=>setMode(b.dataset.value.toLowerCase()));
 const providerButtons=document.querySelectorAll('#genProviderTabs button[data-provider]');
 function choose(p){
 el('genProvider').value=p;
 providerButtons.forEach(b=>{b.classList.toggle('provider-tab--active',b.dataset.provider===p);b.setAttribute('aria-selected',String(b.dataset.provider===p))})
 }
 providerButtons.forEach(b=>b.onclick=()=>{
 const p=b.dataset.provider;choose(p);
 if(p==='flow'||p==='muse'){setMode('web');return}
 el('provider').value={chatgpt:'OpenAI',gemini:'Gemini',grok:'Grok'}[p];el('provider').onchange();setMode('text')
 });
 el('provider').addEventListener('change',()=>choose(({OpenAI:'chatgpt',Gemini:'gemini',Grok:'grok'})[el('provider').value]));
 queueMicrotask(()=>{sync();choose(({OpenAI:'chatgpt',Gemini:'gemini',Grok:'grok'})[el('provider').value]||'flow')});
 return tabs
}
