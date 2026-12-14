import {run} from './engine.mjs';
import {btn} from './store.mjs';
const el=id=>document.getElementById(id),local=chrome.storage.local;
let data=[],drag=-1,templates=(await local.get('templates')).templates||[];
const types={ai:'AI Agent',format:'Ghép văn bản',extract:'Đọc trường JSON',check:'Kiểm tra nội dung',delay:'Chờ (giây)'};
const defaults={ai:'',format:'{{input}}',extract:'title',check:'',delay:'2'};
export const nodes=()=>structuredClone(data);
export function draw(list){
 if(!Array.isArray(list)||!list.length||list.length>100)throw Error('Cần 1–100 bước.');
 const next=list.map(n=>typeof n==='string'?{type:'ai',text:n}:n);
 if(next.some(n=>!n||!Object.hasOwn(types,n.type)||typeof n.text!=='string'))throw Error('Định dạng bước không hợp lệ.');
 data=next.map(({type,text})=>({type,text}));
 const box=el('steps');box.replaceChildren();
 const save=()=>{local.set({steps:data});el('promptsArea').oninput?.()};
 function move(a,b){if(a<0||b<0||b>=data.length||a===b)return;data.splice(b,0,data.splice(a,1)[0]);draw(data)}
 data.forEach((n,i)=>{
  const row=document.createElement('article'),handle=document.createElement('b'),sel=document.createElement('select'),field=document.createElement('textarea');
  handle.textContent='⠿  '+(i+1);handle.style.cssText='cursor:grab;touch-action:none';
  row.dataset.idx=i;
  handle.onpointerdown=e=>{
   e.preventDefault();handle.setPointerCapture(e.pointerId);box.classList.add('dragging');
   handle.onpointermove=ev=>{if(ev.clientY<90)window.scrollBy(0,-28);if(ev.clientY>innerHeight-40)window.scrollBy(0,28)};
   handle.onpointerup=ev=>{
    handle.onpointermove=null;box.classList.remove('dragging');
    const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-idx]');
    if(target)move(i,Number(target.dataset.idx))
   };
   handle.onpointercancel=()=>{handle.onpointermove=null;box.classList.remove('dragging')}
  };  for(const [k,v] of Object.entries(types))sel.add(new Option(v,k));sel.value=n.type;
  sel.onchange=()=>{n.type=sel.value;n.text=defaults[n.type];draw(data)};
  field.rows=n.type==='ai'?4:2;field.value=n.text;field.oninput=()=>{n.text=field.value;save()};
  field.placeholder=n.type==='check'?'Chuỗi bắt buộc có trong kết quả':'Nội dung bước';
  row.append(handle,sel,field,btn('↑',()=>move(i,i-1)),btn('↓',()=>move(i,i+1)),btn('Nhân đôi',()=>draw([...data.slice(0,i),n,...data.slice(i)])),btn('Xóa',()=>{if(data.length>1)draw(data.filter((_,j)=>i!==j))}));box.append(row)
 });save();
}
el('add').onclick=()=>draw([...data,'']);
const samples=[{name:'Viết kịch bản 3 cảnh',steps:['Viết kịch bản 15 giây về {{input}}','Chia thành 3 cảnh kèm prompt tạo ảnh: {{input}}']},{name:'Từ ý tưởng đến ảnh',steps:['Chỉ trả lại một prompt tạo ảnh sản phẩm cho {{input}}',{type:'format',text:'Studio lighting, {{input}}'}]},{name:'Trích tiêu đề',steps:['Chỉ trả về JSON không Markdown với duy nhất trường title cho {{input}}',{type:'extract',text:'title'}]}];
function apply(t){if(confirm('Thay workflow đang mở?')){draw(t.steps);document.querySelector('[data-tab="tab-workflow"]').click()}}
el('example').onclick=()=>apply(samples[0]);
function render(){
 const box=el('templates');box.replaceChildren();
 for(const t of [...samples,...templates]){
  const row=document.createElement('article');row.append(btn(t.name,()=>apply(t)));
  if(templates.includes(t))row.append(btn('Xóa',async()=>{templates=templates.filter(x=>x!==t);await local.set({templates});render()}));box.append(row)
 }
}
render();
el('saveTpl').onclick=async()=>{const name=prompt('Tên mẫu')?.trim();if(name){templates.push({name,steps:nodes()});await local.set({templates});render();document.querySelector('[data-tab="tab-templates"]').click()}};
el('exportFlow').onclick=()=>WorkflowExportHelper.downloadJson({steps:data},'workflow.json');
el('loadFlow').onclick=()=>el('flowFile').click();
el('flowFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>1048576)throw Error('Tệp quá lớn');apply(JSON.parse(await f.text()))}catch(err){alert(err.message)}finally{e.target.value=''}};
export function agent(settings){
 el('plan').onclick=async()=>{
  const p=el('planStatus'),b=el('proposal'),goal=el('goal').value.trim();if(!goal){el('goal').focus();return}
  b.replaceChildren();p.textContent='Đang tạo đề xuất…';el('plan').disabled=true;
  try{
   const cfg=await settings();if(!cfg)throw Error('Lưu khóa và model trong Cài đặt trước.');
   const text=await run({...cfg,input:goal,steps:[el('role').value+'\nLập workflow 1 đến 8 bước xử lý văn bản. Trả về duy nhất mảng JSON các chuỗi hướng dẫn cho AI. Dùng {{'+'input}} làm vị trí nhận dữ liệu bước trước. Yêu cầu:'].map(t=>t.replace('{{input}}','hai dấu ngoặc nhọn bao quanh chữ input')),signal:AbortSignal.timeout(120000),progress(){}});
   const plan=JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi,''));
   if(!Array.isArray(plan)||!plan.length||plan.length>8||plan.some(x=>typeof x!=='string'||!x.trim()))throw Error('AI không trả về danh sách bước hợp lệ.');
   p.textContent='Duyệt đề xuất trước khi áp dụng';b.append(plan.map((s,i)=>i+1+'. '+s).join('\n\n'),btn('Dùng quy trình này',()=>apply({steps:plan})))
  }catch(err){p.textContent=err.message}finally{el('plan').disabled=false}
 }
}
export async function execute(data,opts,retry){
 let input=opts.input;
 for(const [i,n] of data.entries()){
  opts.signal.throwIfAborted();opts.progress(i+1);
  if(n.type==='ai')input=await retry(()=>run({...opts,input,steps:[n.text],progress:()=>{}}));
  else if(n.type==='format')input=n.text.includes('{{input}}')?n.text.replaceAll('{{input}}',()=>input):n.text+'\n'+input;
  else if(n.type==='check'&&!input.includes(n.text))throw Error('Thiếu nội dung bắt buộc ở bước '+(i+1));
  else if(n.type==='extract'){
   const value=n.text.split('.').reduce((x,k)=>x!=null&&Object.hasOwn(x,k)?x[k]:undefined,JSON.parse(input.replace(/^```(?:json)?\s*|\s*```$/gi,'')));
   if(value===undefined)throw Error('Thiếu trường '+n.text);
   input=typeof value==='string'?value:JSON.stringify(value)
  }else if(n.type==='delay'){
   if(!Number.isFinite(+n.text)||+n.text<0||+n.text>300)throw Error('Thời gian chờ từ 0 đến 300 giây');
   await RetryHelper._interruptibleDelay(+n.text*1000,()=>opts.signal.aborted)
  }
 }
 opts.signal.throwIfAborted();return input
}


