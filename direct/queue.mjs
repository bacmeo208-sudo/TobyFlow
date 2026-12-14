import {mediaRequest} from './engine.mjs';
import {execute} from './workflow.mjs';
import {history,fileView} from './store.mjs';
import {sendWeb} from './web.mjs';
export async function start({inputs,mode,steps,cfg,mediaModel,send,parallel,retries,signal,urls}){
 const el=id=>document.getElementById(id),bar=el('bar'),status=el('status'),queue=window.batchQueue,results=[];
 bar.value=0;bar.max=inputs.length;el('jobs').replaceChildren();queue.clear();
 let done=0,halt=false;
 inputs.forEach((input,index)=>queue.add({name:'Job '+(index+1),type:'prompt',data:{input,index}}));
 async function process({input,index}){
  if(halt||signal.aborted)return;
  const box=document.createElement('article');el('jobs').append(box);
  const time=Date.now(),id=time+'-'+crypto.randomUUID();
  const record={time,id,input,mode};
  const update=s=>box.textContent='#'+(index+1)+' · '+s+'\n'+input;
  update('Đang chạy');
  const retry=fn=>RetryHelper.execute(async()=>{try{return await fn()}catch(e){e.noRetry=!/^HTTP (429|502|503|504)\b/.test(e.message);throw e}},
   {maxRetries:retries,retryDelay:3000,shouldStop:()=>signal.aborted,onRetry:n=>update('Thử lại '+n)});
  try{
   const output=steps.length?await execute(steps,{...cfg,input,signal,progress:i=>update('Bước '+i+'/'+steps.length)},retry):input;
   signal.throwIfAborted();
   if(mode==='image'||mode==='video'){
    update('Đang tạo tệp');record.file=await retry(()=>mediaRequest({...cfg,input:output,model:mediaModel,kind:mode,signal}))
   }
   record.output=mode==='web'?await sendWeb(output,send):output;
   update('Hoàn tất');box.append('\n'+record.output);
   if(record.file){fileView(box,record.file,id,urls);if(cfg.autoDownload)box.querySelector("a[download]").click()}
  }catch(e){
   record.error=signal.aborted?'Đã dừng':e.message;
   if(/^HTTP (401|403|404|429)/.test(e.message))halt=true;
   update(record.error)
  }
  try{await history('put',record)}catch{box.append('\nKhông lưu được lịch sử. Tải tệp ngay.')}
  const {file,...info}=record;results[index]=info;bar.value=++done;
  status.textContent=done+'/'+inputs.length+' đã xử lý';
  if(halt||signal.aborted)queue.stop();
  if(record.error)throw Error(record.error)
 }
 window.runAutoPrompt=process;
 try{
  if(parallel===1)await queue.start();
  else{
   let pos=0;
   await Promise.all(Array.from({length:parallel},async()=>{
    while(pos<queue.queue.length&&!signal.aborted&&!halt){
     const item=queue.queue[pos++];item.status='running';
     try{await process(item.data);item.status='completed'}catch(e){item.status='failed';item.error=e.message}
    }
   }))
  }
 }finally{delete window.runAutoPrompt;queue.clear()}
 status.textContent=results.filter(r=>r&&!r.error).length+'/'+inputs.length+' thành công · '+(inputs.length-done)+' chưa chạy';
 return results.filter(Boolean)
}
