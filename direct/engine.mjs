export const providers={
 OpenAI:['https://api.openai.com/v1','gpt-4o-mini'],
 Gemini:['https://generativelanguage.googleapis.com/v1beta/openai','gemini-2.5-flash'],
 Grok:['https://api.x.ai/v1','grok-3-mini']
};
export async function mediaRequest({provider,key,kind,model,input,signal,refs=[],ratio,request=fetch}){
 if(provider!=='Gemini'||!key||!model||!['image','video'].includes(kind))throw Error('Cần kết nối Gemini và model phù hợp.');
 const res=await request('https://generativelanguage.googleapis.com/v1beta/interactions',{
  method:'POST',redirect:'error',credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(600000)]),
  headers:{'x-goog-api-key':key,'Api-Revision':'2026-05-20','Content-Type':'application/json'},
  body:JSON.stringify({model,input:[{type:'text',text:ratio?input+'\nAspect ratio: '+ratio:input},...refs]})
 });
 if(!res.ok)throw Error('HTTP '+res.status+' · Kiểm tra khóa, model và hạn mức Gemini.');
 const data=await res.json();
 const file=(data.steps||[]).filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).find(c=>c.type===kind&&c.data);
 if(!file||!(kind==='video'?['video/mp4','video/webm']:['image/png','image/jpeg','image/webp']).includes(file.mime_type))throw Error('Chưa nhận được tệp hợp lệ. Kiểm tra lịch sử API trước khi chạy lại.');
 return new Blob([Uint8Array.from(atob(file.data),c=>c.charCodeAt(0))],{type:file.mime_type});
}
export async function run({provider,key,model,input,steps,signal,progress,request=fetch}){
 if(!Object.hasOwn(providers,provider)||!key||!model||!input||!steps.length)throw Error('Thiếu cấu hình hoặc nội dung.');
 let result=input;
 for(const [i,step] of steps.entries()){
  signal.throwIfAborted();
  progress(i+1);
  const text=step.includes('{{input}}')?step.replaceAll('{{input}}',()=>result):step+'\n\n'+result;
  const res=await request(providers[provider][0]+'/chat/completions',{
   method:'POST',redirect:'error',credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(120000)]),
   headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({model,messages:[{role:'user',content:text}]})
  });
  if(!res.ok)throw Error('HTTP '+res.status+' · '+({401:'Kiểm tra API key',403:'Kiểm tra quyền truy cập',404:'Kiểm tra tên model',429:'Kiểm tra hạn mức hoặc thử lại sau'}[res.status]||'Yêu cầu bị từ chối'));
  result=(await res.json()).choices?.[0]?.message?.content;
  if(typeof result!=='string'||!result.trim())throw Error('Không nhận được văn bản.');
 }
 return result;
}
