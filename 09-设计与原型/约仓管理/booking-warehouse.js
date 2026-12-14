const bookingBeforeWarehouse=booking;
booking=function(id){
 bookingBeforeWarehouse(id);
 const form=document.querySelector('#book');
 if(!form)return;
 const r=rows.find(row=>row.id===id);
 const field=document.createElement('label');
 field.textContent='预约仓库';
 const select=document.createElement('select');
 select.name='bookingWarehouse';
 select.innerHTML=bookingWarehouseOptions(r?(r.warehouse||'east'):(mode==='mobile'?selectedBookingWarehouse:''));
 field.append(select);
 form.elements.type.closest('label').after(field);
 const sync=()=>{
  const transfer=form.elements.type.value==='物资调拨';
  field.hidden=transfer;
  select.disabled=transfer;
  select.required=!transfer;
 };
 form.elements.type.addEventListener('change',sync);
 sync();
};
