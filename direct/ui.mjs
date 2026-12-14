const src=document.getElementById('original').content;
const pick=q=>src.querySelector(q);
const first=document.querySelector('main'),header=pick('header.tobyflow-header'),nav=pick('nav.tobyflow-tabs');
const gear=pick('#settingsDropdownBtn'),brand=pick('.tobyflow-header-brand');
brand.querySelector('.tobyflow-header-title').textContent='FlowDesk';
brand.querySelector('.tobyflow-header-logo')?.remove();
header.replaceChildren(brand,gear);gear.title='Cài đặt API';
const keys=['gen','workflow','tasks','tools','templates','photos','history','studio'];
const names=['Tạo','Workflow','Tác vụ','Cài đặt','Mẫu','Album','Lịch sử','AI Agent'];
const tabs=keys.map((k,i)=>{
 const btn=nav.querySelector('[data-tab="tab-'+k+'"]:not(#tabStoreBtn)');
 btn.className='tobyflow-tab tab-btn';btn.disabled=false;btn.title=names[i];
 const svg=btn.querySelector('svg');btn.replaceChildren(...(svg?[svg]:[]),names[i]);return btn
});
nav.replaceChildren(...tabs);first.before(header,nav);
for(const place of document.querySelectorAll('[data-original]')){
 const x=pick('#'+place.dataset.original);
 x.disabled=false;
 if(x.id==='promptsArea'){x.placeholder='Mỗi dòng một yêu cầu…';x.rows=6}
 else if(x.id==='startBtn'){x.querySelector('span').textContent='Chạy hàng đợi'}
 else x.replaceChildren('Nhập TXT');
 place.replaceWith(x)
}
gear.onclick=()=>tabs[3].click();
const panes=[...first.querySelectorAll('section')];
for(const [i,section] of panes.entries()){
 const old=pick('#tab-'+keys[i]);old.className='desk-pane';old.replaceChildren(...section.childNodes);section.replaceChildren(old);
}
document.getElementById('original').remove();

