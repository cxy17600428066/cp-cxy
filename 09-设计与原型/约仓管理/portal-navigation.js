// 原型角色切换：所有独立页面均保留返回入口。
(function(){
const current=location.pathname.split('/').pop(),internal=current==='internal.html',guard=current==='guard.html';
if(!internal&&!guard){if(new URLSearchParams(location.search).get('portal')==='driver'){mode='mobile';role='司机';render()}return}
const nav=document.createElement('nav');nav.className='prototype-portals';nav.setAttribute('aria-label','原型端口切换');nav.innerHTML='<span>原型入口</span>'+[['index.html','PC 管理端',false],['index.html?portal=driver','司机端',false],['internal.html','内部预约',internal],['guard.html','门卫核验',guard]].map(([href,label,active])=>'<a href="'+href+'"'+(active?' aria-current="page"':'')+'>'+label+'</a>').join('');document.body.prepend(nav);
})();
