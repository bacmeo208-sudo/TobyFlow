export async function sendWeb(input,send){
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab?.id)throw Error('Mở tab AI trước.');
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},args:[input,send],func:async(text,send)=>{
  const hosts={
   'chatgpt.com':['#prompt-textarea','[data-testid="send-button"]'],
   'gemini.google.com':['rich-textarea [contenteditable="true"]','button.send-button'],
   'grok.com':['textarea, .ProseMirror[contenteditable="true"]','button[aria-label="Submit"],button[aria-label="Send"]'],
   'muse.ai':['textarea,[contenteditable="true"]','button[type="submit"]'],
   'flow.google.com':['[data-slate-editor="true"],textarea,.ProseMirror','button[aria-label="Generate"]']
  };
  const host=location.hostname,site=host==='labs.google'&&location.pathname.includes('/flow')?'flow.google.com':host.endsWith('.muse.ai')?'muse.ai':host;
  if(location.protocol!=='https:'||!Object.hasOwn(hosts,site))return {error:'Chọn đúng tab Google Flow, ChatGPT, Gemini, Grok hoặc Muse.'};
  const visible=(root,q)=>Array.from(root.querySelectorAll(q)).filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden'&&!x.disabled);
  const candidates=visible(document,hosts[site][0]);
  if(candidates.length!==1)return {error:'Không xác định được duy nhất một ô nhập. Hãy mở trình soạn prompt.'};
  const editor=candidates[0],value=()=>String(editor.value??editor.innerText).trim();
  if(value())return {error:'Ô nhập đang có nội dung. Giữ nguyên bản nháp.'};
  editor.focus();
  if(editor.tagName==='TEXTAREA'){
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(editor,text);
   editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}))
  }else document.execCommand('insertText',false,text);
  await new Promise(r=>setTimeout(r,500));
  if(value()!==text.trim())return {error:'Trang chưa nhận đủ nội dung. Hãy kiểm tra ô nhập.'};
  if(!send)return {text:'Đã điền vào '+host};
  let buttons=visible(editor.closest('form')||document,hosts[site][1]);
  if(!buttons.length&&site==='flow.google.com')buttons=visible(document,'button').filter(b=>/^(arrow_forward|Generate|Tạo)$/.test(b.innerText.trim()));
  if(buttons.length!==1||buttons[0].getAttribute('aria-disabled')==='true')return {error:'Đã điền. Hãy bấm gửi trực tiếp trên trang.'};
  buttons[0].click();return {text:'Đã bấm gửi tại '+host+'. Kiểm tra kết quả trên trang.'}
 }});
 if(!result||result.error)throw Error(result?.error||'Trang không phản hồi.');
 return result.text
}
