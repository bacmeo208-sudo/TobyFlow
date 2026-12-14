import {wire,refs,updateCounts} from './ui.mjs';
import {nodes,draw,agent} from './workflow.mjs';
import {library} from './store.mjs';
import {start} from './queue.mjs';
import {providers,run,mediaRequest} from './engine.mjs';
const el=id=>document.getElementById(id);
const tabs=wire(show);
const dialog=el('apiDialog');
function show(n){
 if(n===5||n===6)library(n===5);
 for(const area of dialog.querySelectorAll('section'))area.hidden=area.id!=='direct-'+n;
 if(!n){dialog.close();return}
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
el('closeApi').onclick=()=>show(0);
const local=chrome.storage.local,session=chrome.storage.session;
const vault='directProviderCredentials';
const {steps=['Trả lời yêu cầu sau: {{input}}'],provider='Gemini',models={}}=await local.get(['steps','provider','models']);
const select=el('provider'),model=el('model'),secret=el('secret');
for(const name of Object.keys(providers)) select.add(new Option(name,name));
select.value=provider;
const slot=name=>vault+':'+name;
const names=Object.keys(providers).map(slot);
for(const store of [local,session]){
 const old=(await store.get(vault))[vault];
 if(old?.key&&Object.hasOwn(providers,old.provider)){
  const id=slot(old.provider);
  if(!(await store.get(id))[id])await store.set({[id]:old});
  await store.remove(vault);
 }
}
const remembered=await local.get(names),temporary=await session.get(names);
let auth;
const kind=el('kind'),urls=[];
function refreshMode(){
 el('web').hidden=kind.value!=='web';el('media').hidden=['web','text'].includes(kind.value);
 el('mediaModel').value=kind.value==='image'?'gemini-nano-banana-3':'gemini-omni-1.2-flash';
 summary();
}
kind.onchange=refreshMode;el('chain').onchange=summary;
function summary(){updateCounts();
 const count=el('promptsArea').value.split('\n').filter(x=>x.trim()).length;
 el('summary').textContent=(kind.value==='web'?'Tab web':select.value)+' · '+(kind.value==='web'?1:kind.value==='text'?nodes().length:1+(el('chain').checked?nodes().length:0))+' bước · '+count+' tác vụ';
}
el('promptsArea').oninput=summary;draw(steps);refreshMode();
function config(){
 const id=slot(select.value);
 auth=temporary[id]||remembered[id];
 el('remember').checked=!!remembered[id];
 el('forget').textContent='Xóa khóa '+select.value;

 secret.value='';model.value=models[select.value]||providers[select.value][1];
 el('notice').textContent=auth?.provider===select.value?'Đã có khóa cho kết nối này.':'Chưa lưu khóa cho nhà cung cấp này.';
 summary();
}
select.onchange=config;config();select.dispatchEvent(new Event("change"));show(location.hash==='#settings'?3:0);
el('connect').onclick=async()=>{
 const name=select.value,key=secret.value.trim()||(auth?.provider===name?auth.key:'');
 if(!key||!model.value.trim()){el('notice').textContent='Nhập API key và model.';return}
 auth={provider:name,key};models[name]=model.value.trim();
 const id=slot(name),persist=el('remember').checked;
 const dest=persist?local:session,other=persist?session:local;
 await dest.set({[id]:auth});await other.remove(id);
 delete remembered[id];delete temporary[id];
 (persist?remembered:temporary)[id]=auth;
 await local.set({provider:name,models});config();show(0);
};
el('forget').onclick=async()=>{
 const id=slot(select.value);
 await Promise.all([local.remove(id),session.remove(id)]);
 delete remembered[id];delete temporary[id];config();
};
el('importTxtBtn').onclick=()=>el('txt').click();
el('txt').onchange=async()=>{
 const file=el('txt').files[0];if(!file)return;
 if(file.size>1048576){alert('Chọn tệp dưới 1 MB.');return}
 el('promptsArea').value=await file.text();el('txt').value='';summary();
};
let controller,results=[];
el('stop').onclick=()=>controller?.abort();
el('save').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(results,null,2)],{type:'application/json'}));a.download='FlowDesk.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
};
async function settings(){
 const id=slot(select.value);auth=(await session.get(id))[id]||(await local.get(id))[id];
 if(!auth||auth.provider!==select.value||secret.value||model.value.trim()!==models[select.value]){show(3);el('notice').textContent='Lưu cấu hình trước khi chạy.';return null}
 return {...auth,model:model.value.trim()}
}
agent(settings);
el('startBtn').onclick=async()=>{
 const raw=el('promptsArea').value.trim();
 const prompts=(el('multiPromptCheck').checked?raw.split('\n'):[raw]).map(x=>x.trim()).filter(Boolean);
 const qty=Math.min(4,Math.max(1,Math.floor(+el('quantitySelect').value||1)));
 const inputs=prompts.flatMap(x=>Array(qty).fill(x));
 if(!inputs.length){el('promptsArea').focus();return}
 const mode=kind.value,mediaModel=el('mediaModel').value.trim(),media=['image','video'].includes(mode);
 const steps=mode==='text'||(media&&el('chain').checked)?nodes():[];
 if(steps.some(n=>!n.text.trim())){show(1);alert('Điền đủ nội dung các bước.');return}
 if(mode==='web'&&inputs.length!==1){alert('Chế độ web cần đúng một dòng.');return}
 if(media&&select.value!=='Gemini'){show(3);el('notice').textContent='Chọn Gemini để tạo ảnh hoặc video.';return}
 if(media&&!mediaModel){el('mediaModel').focus();return}
 const needsKey=media||steps.some(n=>n.type==='ai'),cfg=needsKey?await settings():{};
 if(!cfg)return;
 if(refs.length&&!media){alert('Ảnh tham chiếu trong chế độ API cần đầu ra ảnh hoặc video Gemini.');return}
 cfg.refs=[...refs];cfg.ratio=el('aspectRatio').value;cfg.autoDownload=el('genTabAutoDownload').checked;
 const send=el('autoSend').checked,retries=+el('retry').value;
 if((media||retries&&needsKey)&&!confirm('Chạy '+inputs.length+' tác vụ. Thử lại tối đa '+retries+' lần mỗi yêu cầu khi lỗi tạm thời. Có thể phát sinh phí kể cả khi dừng.'))return;
 const parallel=mode==='web'?1:+el('parallel').value;
 urls.splice(0).forEach(u=>URL.revokeObjectURL(u));
 controller=new AbortController();results=[];show(2);
 el('startBtn').disabled=el('save').disabled=tabs[3].disabled=true;el('stop').disabled=false;
 try{results=await start({inputs,mode,steps,cfg,mediaModel,send,parallel,retries,signal:controller.signal,urls})}
 catch(e){el('status').textContent=e.message}
 finally{el('stop').disabled=true;el('startBtn').disabled=tabs[3].disabled=false;el('save').disabled=!results.length}
};
