const open=new Promise((ok,bad)=>{
 const r=indexedDB.open('FlowDeskHistory',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('jobs',{keyPath:'id'});
 r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);
});
export async function history(op,...args){
 const db=await open;
 return new Promise((ok,bad)=>{
 const tx=db.transaction('jobs',op.startsWith('get')?'readonly':'readwrite');
 const r=tx.objectStore('jobs')[op](...args);
 tx.oncomplete=()=>ok(r.result);tx.onabort=()=>bad(tx.error)
 })
}
export const btn=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.onclick=fn;return b};
const el=id=>document.getElementById(id);
const links=[];
export function fileView(box,blob,id,urls=links){
 const url=URL.createObjectURL(blob);urls.push(url);
 const view=document.createElement(blob.type.startsWith('video')?'video':'img');
 view.src=url;view.controls=true;
 const a=document.createElement('a');a.href=url;a.download='FlowDesk-'+id+'.'+blob.type.split('/')[1];a.textContent='↓ Tải tệp';
 box.append(view,a)
}
export async function library(albumMode=false,filter=null){
 links.splice(0).forEach(u=>URL.revokeObjectURL(u));
 const albums=await AlbumStore.getAlbums(),box=el(albumMode?'albums':'records');
 box.replaceChildren();
 if(albumMode&&!filter){
  if(!albums.length)box.textContent='Tạo album rồi thêm kết quả từ Lịch sử.';
  for(const a of albums){
   const row=document.createElement('article');
   row.append(btn(a.name+' ('+a.image_ids.length+')',()=>library(true,a)),btn('Đổi tên',async()=>{const name=prompt('Tên album',a.name)?.trim();if(name){await AlbumStore.updateAlbum(a.id,{name});library(true)}}),btn('Xóa',async()=>{if(confirm('Xóa album? Tệp vẫn còn trong lịch sử.')){await AlbumStore.deleteAlbum(a.id);library(true)}}));box.append(row)
  }
  return
 }
 if(filter)box.append(btn('← '+filter.name,()=>library(true)));
 const ids=(await history('getAllKeys')).reverse().filter(id=>!filter||filter.image_ids.includes(id));
 if(!ids.length)box.append(' Chưa có kết quả.');
 let pos=0;
 const more=btn('Xem thêm',async()=>{
  more.remove();
  for(const id of ids.slice(pos,pos+12)){
   const r=await history('get',id);if(!r)continue;
   const row=document.createElement('article');
   row.append(new Date(r.time).toLocaleString('vi-VN')+' · '+r.mode+'\n'+r.input+'\n'+(r.error||r.output)+'\n');
   if(r.file)fileView(row,r.file,id);
   row.append(btn('Dùng lại',()=>{el('promptsArea').value=r.input;el('promptsArea').oninput();document.querySelector('nav button').click()}));
   if(filter)row.append(btn('Gỡ khỏi album',async()=>{await AlbumStore.removeImageFromAlbum(filter.id,id);library(true,await AlbumStore.getAlbum(filter.id))}));
   else{
    const list=new Option('Thêm vào album…',''),select=document.createElement('select');select.add(list);
    for(const a of albums)if(!a.image_ids.includes(id))select.add(new Option(a.name,a.id));
    if(select.length>1)row.append(select);
    select.onchange=async()=>{if(select.value){await AlbumStore.addImageToAlbum(select.value,id);select.remove(select.selectedIndex);select.value=''}};
    row.append(btn('Xóa',async()=>{if(!confirm('Xóa kết quả này?'))return;for(const a of await AlbumStore.findAlbumsContaining(id))await AlbumStore.removeImageFromAlbum(a.id,id);await history('delete',id);row.remove()}))
   }
   box.append(row)
  }
  pos+=12;if(pos<ids.length)box.append(more)
 });more.click()
}
el('newAlbum').onclick=async()=>{const n=prompt('Tên album')?.trim();if(n){await AlbumStore.createAlbum(n);library(true)}};
el('clearAll').onclick=async()=>{if(confirm('Xóa toàn bộ lịch sử và tệp đã lưu trong các album?')){for(const a of await AlbumStore.getAlbums())await AlbumStore.updateAlbum(a.id,{image_ids:[]});await history('clear');library()}};

