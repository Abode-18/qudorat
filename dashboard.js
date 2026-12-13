(() => {
  'use strict';
  const STORAGE_KEY = 'arabicQuizAdminDraft_v1';
  const FIXED_ODD_TITLE = 'اختر المفردة الشاذة';
  const base = {
    sections: [...(window.QUIZ_SECTIONS || [])],
    questions: structuredClone(window.QUESTION_BANK || []),
    passages: structuredClone(window.QUIZ_PASSAGES || {})
  };
  let data = loadDraft();
  let selectedId = null;
  let selectedPassageId = '';
  let isNew = false;
  const $ = id => document.getElementById(id);
  const els = {
    list: $('question-list'), search: $('search'), filter: $('filter-section'),
    form: $('question-form'), empty: $('empty-state'), section: $('q-section'),
    type: $('q-type'), text: $('q-text'), highlight: $('q-highlight'), answer: $('q-answer'),
    page: $('q-page'), passage: $('q-passage'), note: $('q-note'), options: $('options-editor'),
    passageSelect: $('passage-select'), passageTitle: $('passage-title'), passageText: $('passage-text'), passagePage: $('passage-page')
  };

  function clone(value){ return JSON.parse(JSON.stringify(value)); }
  function loadDraft(){
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return clone(base);
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.sections) && Array.isArray(parsed.questions) && parsed.passages && typeof parsed.passages === 'object') return parsed;
    } catch (error) { console.warn('Could not load local draft', error); }
    return clone(base);
  }
  function persist(){
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); $('save-state').textContent = 'التعديلات محفوظة محليًا'; }
    catch (error) { $('save-state').textContent = 'تعذر الحفظ المحلي؛ صدّر نسخة احتياطية'; }
    renderStats();
  }
  function renderStats(){
    $('total-questions').textContent = data.questions.length;
    $('total-sections').textContent = data.sections.length;
    $('total-passages').textContent = Object.keys(data.passages).length;
    $('total-ungraded').textContent = data.questions.filter(q => q.highlight === 'blue' || q.highlight === 'none' || q.answer == null || q.ungraded).length;
  }
  function escapeText(value){ return String(value ?? ''); }
  function fillSelect(select, values, firstLabel){
    const current = select.value;
    select.innerHTML = '';
    if (firstLabel !== null) { const first = document.createElement('option'); first.value = ''; first.textContent = firstLabel; select.append(first); }
    values.forEach(value => { const opt = document.createElement('option'); opt.value = value; opt.textContent = value; select.append(opt); });
    if ([...select.options].some(o => o.value === current)) select.value = current;
  }
  function refreshSelects(){
    const previousFilter = els.filter.value;
    fillSelect(els.filter, data.sections, 'كل الأقسام');
    els.filter.value = data.sections.includes(previousFilter) ? previousFilter : '';
    fillSelect(els.section, data.sections, null);
    const pids = Object.keys(data.passages);
    const oldPassage = els.passage.value;
    els.passage.innerHTML = '<option value="">لا توجد قطعة</option>';
    pids.forEach(id => { const o=document.createElement('option'); o.value=id; o.textContent=data.passages[id].title || id; els.passage.append(o); });
    els.passage.value = pids.includes(oldPassage) ? oldPassage : '';
    const managerCurrent = els.passageSelect.value;
    els.passageSelect.innerHTML = '<option value="">اختر قطعة...</option>';
    pids.forEach(id => { const o=document.createElement('option'); o.value=id; o.textContent=data.passages[id].title || id; els.passageSelect.append(o); });
    els.passageSelect.value = pids.includes(managerCurrent) ? managerCurrent : '';
  }
  function questionLabel(q){
    if (q.title === FIXED_ODD_TITLE || q.type === 'odd-one-out') return FIXED_ODD_TITLE;
    return q.question || 'سؤال بلا نص';
  }
  function renderList(){
    const term = els.search.value.trim().toLowerCase();
    const section = els.filter.value;
    const filtered = data.questions.filter(q => (!section || q.section === section) && (!term || `${q.question||''} ${(q.options||[]).join(' ')} ${q.section||''}`.toLowerCase().includes(term)));
    els.list.innerHTML = '';
    filtered.forEach(q => {
      const btn = document.createElement('button'); btn.type='button'; btn.className='q-item' + (q.id === selectedId ? ' active' : '');
      const strong=document.createElement('strong'); strong.textContent=questionLabel(q);
      const meta=document.createElement('span'); meta.textContent=`${q.section || 'بلا قسم'} · ${q.options?.length || 0} خيارات · ${q.highlight === 'blue' ? 'أزرق' : q.highlight === 'yellow' ? 'أصفر' : 'غير محدد'}`;
      btn.append(strong,meta); btn.addEventListener('click',()=>openQuestion(q.id)); els.list.append(btn);
    });
    $('list-count').textContent = `${filtered.length} سؤال`;
  }
  function openQuestion(id){
    const q = data.questions.find(item => item.id === id); if (!q) return;
    selectedId=id; isNew=false; els.empty.hidden=true; els.form.hidden=false;
    $('editor-mode').textContent='تحرير السؤال'; $('editor-title').textContent=`تعديل السؤال #${q.id}`;
    refreshSelects(); els.section.value=q.section || data.sections[0] || '';
    const isOdd = q.type === 'odd-one-out' || q.title === FIXED_ODD_TITLE;
    els.type.value=isOdd?'odd':'standard'; els.text.value=isOdd ? (q.prompt || '') : (q.question || '');
    els.highlight.value=q.highlight || 'none'; els.page.value=q.sourcePage ?? '';
    els.passage.value=q.passageId || ''; els.note.value=q.note || '';
    renderOptions(q.options || [], q.answer);
    renderList();
  }
  function startNew(){
    selectedId=null; isNew=true; els.empty.hidden=true; els.form.hidden=false;
    $('editor-mode').textContent='إضافة سؤال'; $('editor-title').textContent='سؤال جديد';
    refreshSelects(); els.section.value=els.filter.value || data.sections[0] || '';
    els.type.value='standard'; els.text.value=''; els.highlight.value='yellow'; els.page.value=''; els.passage.value=''; els.note.value='';
    renderOptions(['','','',''], null); renderList(); els.text.focus();
  }
  function renderOptions(options, answer){
    els.options.innerHTML='';
    options.forEach((value,index)=>{
      const row=document.createElement('div'); row.className='option-edit';
      const radio=document.createElement('input'); radio.type='radio'; radio.name='correct-answer'; radio.title='تحديد الإجابة الصحيحة'; radio.checked=answer === index; radio.addEventListener('change',()=>{ els.answer.value=String(index); });
      const input=document.createElement('input'); input.type='text'; input.value=value ?? ''; input.placeholder=`الخيار ${index+1}`; input.dataset.optionIndex=index; input.setAttribute('aria-label',`نص الخيار ${index+1}`);
      const remove=document.createElement('button'); remove.type='button'; remove.textContent='حذف'; remove.disabled=options.length<=2; remove.addEventListener('click',()=>{
        const next=readOptions().filter((_,i)=>i!==index); let nextAnswer=Number(els.answer.value); if (!Number.isInteger(nextAnswer)) nextAnswer=null; else if(nextAnswer===index) nextAnswer=null; else if(nextAnswer>index) nextAnswer--;
        renderOptions(next,nextAnswer);
      });
      row.append(radio,input,remove); els.options.append(row);
    });
    updateAnswerSelect(answer);
    $('option-hint').textContent = els.type.value==='odd' ? 'يجب أن يحتوي سؤال المفردة الشاذة على أربعة خيارات بالضبط.' : 'حدد زر الدائرة بجانب الخيار الصحيح، أو اترك الإجابة غير محددة.';
  }
  function readOptions(){ return [...els.options.querySelectorAll('input[type="text"]')].map(input=>input.value.trim()); }
  function updateAnswerSelect(answer){
    els.answer.innerHTML='<option value="">غير محددة / لا تُحسب</option>';
    [...els.options.querySelectorAll('input[type="text"]')].forEach((input,index)=>{ const o=document.createElement('option'); o.value=index; o.textContent=`${index+1}. ${input.value.trim() || `الخيار ${index+1}`}`; els.answer.append(o); });
    els.answer.value=answer == null ? '' : String(answer);
  }
  function saveQuestion(event){
    event.preventDefault();
    const type=els.type.value; const options=readOptions();
    if (type==='odd' && options.length!==4){ alert('سؤال المفردة الشاذة يجب أن يحتوي على أربعة خيارات بالضبط.'); return; }
    if (options.length<2 || options.some(v=>!v)){ alert('أدخل خيارين على الأقل، ولا تترك أي خيار فارغًا.'); return; }
    const section=els.section.value; if(!section){ alert('اختر القسم.'); return; }
    const answer=els.answer.value===''?null:Number(els.answer.value);
    if(answer!==null && (!Number.isInteger(answer)||answer<0||answer>=options.length)){ alert('الإجابة المحددة غير صالحة.'); return; }
    const isOdd=type==='odd';
    const old = !isNew ? data.questions.find(q=>q.id===selectedId) : null;
    const q={...(old||{}),id:old?.id ?? nextId(),section,question:isOdd?FIXED_ODD_TITLE:els.text.value.trim(),options,answer,highlight:els.highlight.value,sourcePage:els.page.value?Number(els.page.value):undefined,passageId:els.passage.value||undefined,note:els.note.value.trim()||undefined,type:isOdd?'odd-one-out':undefined,title:isOdd?FIXED_ODD_TITLE:undefined,prompt:isOdd?(els.text.value.trim()||undefined):undefined};
    if(q.highlight==='none') q.ungraded=true; else if(old?.ungraded && old.answer!==null) delete q.ungraded;
    Object.keys(q).forEach(k=>q[k]===undefined && delete q[k]);
    if(old){ const index=data.questions.findIndex(item=>item.id===old.id); data.questions[index]=q; }
    else { q.sortOrder = data.questions.filter(item=>item.section===section).length+1; data.questions.push(q); selectedId=q.id; isNew=false; }
    persist(); renderList(); openQuestion(q.id); toast('تم حفظ السؤال. صدّر questions.js لتحديث الاختبار.');
  }
  function nextId(){ return Math.max(0,...data.questions.map(q=>Number(q.id)||0))+1; }
  function deleteQuestion(){
    if(selectedId==null) return; if(!confirm('هل تريد حذف هذا السؤال نهائيًا من المسودة؟')) return;
    data.questions=data.questions.filter(q=>q.id!==selectedId); selectedId=null; persist(); renderList(); els.form.hidden=true; els.empty.hidden=false; toast('تم حذف السؤال من المسودة.');
  }
  function duplicateQuestion(){
    if(selectedId==null)return; const q=data.questions.find(item=>item.id===selectedId); if(!q)return;
    const copy=clone(q); copy.id=nextId(); copy.question=(q.question||'')+' (نسخة)'; copy.title=q.title; copy.sortOrder=data.questions.filter(item=>item.section===q.section).length+1; data.questions.push(copy); persist(); openQuestion(copy.id); toast('تم إنشاء نسخة من السؤال.');
  }
  function createPassageId(title){
    let baseId=(title||'passage').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'_').replace(/^_|_$/g,'') || 'passage'; let id=baseId,n=2; while(data.passages[id]) id=`${baseId}_${n++}`; return id;
  }
  function loadPassage(){
    selectedPassageId=els.passageSelect.value; const p=data.passages[selectedPassageId];
    els.passageTitle.value=p?.title||''; els.passageText.value=p?.text||''; els.passagePage.value=p?.sourcePage??'';
  }
  function savePassage(){
    let id=selectedPassageId;
    if(!id){ id=createPassageId(els.passageTitle.value.trim()); selectedPassageId=id; }
    const title=els.passageTitle.value.trim(), text=els.passageText.value.trim();
    if(!title||!text){ alert('أدخل عنوان القطعة ونصها.'); return; }
    data.passages[id]={...(data.passages[id]||{}),title,text,sourcePage:els.passagePage.value?Number(els.passagePage.value):undefined};
    if(data.passages[id].sourcePage===undefined) delete data.passages[id].sourcePage;
    persist(); refreshSelects(); els.passageSelect.value=id; selectedPassageId=id; toast('تم حفظ القطعة. يمكنك الآن ربطها بالأسئلة من محرر السؤال.');
  }
  function addPassage(){ selectedPassageId=''; els.passageSelect.value=''; els.passageTitle.value=''; els.passageText.value=''; els.passagePage.value=''; els.passageTitle.focus(); $('passage-manager').scrollIntoView({behavior:'smooth',block:'start'}); }
  function deletePassage(){
    const id=els.passageSelect.value; if(!id)return; if(!confirm('سيتم حذف القطعة وفصل الأسئلة المرتبطة بها عنها. هل تريد المتابعة؟'))return;
    delete data.passages[id]; data.questions.forEach(q=>{if(q.passageId===id) delete q.passageId;}); selectedPassageId=''; persist(); refreshSelects(); loadPassage(); toast('تم حذف القطعة وفصل الأسئلة المرتبطة بها.');
  }
  function exportData(){
    const clean=clone(data);
    const js=`window.QUIZ_SECTIONS = ${JSON.stringify(clean.sections,null,2)};\nwindow.QUIZ_PASSAGES = ${JSON.stringify(clean.passages,null,2)};\nwindow.QUESTION_BANK = ${JSON.stringify(clean.questions,null,2)};\n`;
    download(js,'questions.js','text/javascript;charset=utf-8'); toast('تم تصدير questions.js. استبدل الملف القديم به.');
  }
  function exportJson(){ download(JSON.stringify(data,null,2),'quiz-backup.json','application/json;charset=utf-8'); toast('تم تنزيل النسخة الاحتياطية.'); }
  function download(content,name,type){ const blob=new Blob([content],{type}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url); }
  function importJson(file){
    const reader=new FileReader(); reader.onload=()=>{ try{
      const parsed=JSON.parse(reader.result); if(!Array.isArray(parsed.sections)||!Array.isArray(parsed.questions)||!parsed.passages||typeof parsed.passages!=='object') throw new Error('صيغة الملف غير صحيحة.');
      if(!confirm(`سيتم استبدال المسودة الحالية بـ ${parsed.questions.length} سؤالًا و${parsed.sections.length} قسمًا. هل تريد المتابعة؟`))return;
      data=parsed; selectedId=null; selectedPassageId=''; persist(); refreshSelects(); renderList(); els.form.hidden=true; els.empty.hidden=false; loadPassage(); toast('تم استيراد النسخة الاحتياطية.');
    }catch(error){alert('تعذر استيراد الملف: '+error.message);} }; reader.readAsText(file,'utf-8');
  }
  function toast(message){ const node=document.createElement('div'); node.className='toast'; node.textContent=message; document.body.append(node); setTimeout(()=>node.remove(),3200); }

  $('add-question').addEventListener('click',startNew);
  $('question-form').addEventListener('submit',saveQuestion);
  $('cancel-edit').addEventListener('click',()=>{els.form.hidden=true;els.empty.hidden=false;selectedId=null;renderList();});
  $('delete-question').addEventListener('click',deleteQuestion);
  $('duplicate-question').addEventListener('click',duplicateQuestion);
  $('add-option').addEventListener('click',()=>{const opts=readOptions();if(els.type.value==='odd'&&opts.length>=4){alert('سؤال المفردة الشاذة يجب أن يحتوي على أربعة خيارات فقط.');return;}opts.push('');const answer=els.answer.value===''?null:Number(els.answer.value);renderOptions(opts,answer);});
  els.type.addEventListener('change',()=>{
    if(els.type.value==='odd'){
      const opts=readOptions().slice(0,4); while(opts.length<4)opts.push(''); renderOptions(opts,els.answer.value===''?null:Number(els.answer.value));
      $('editor-title').textContent=FIXED_ODD_TITLE;
    } else { $('editor-title').textContent=isNew?'سؤال جديد':'تحرير السؤال'; }
  });
  els.options.addEventListener('input',e=>{if(e.target.matches('input[type="text"]')){const answer=els.answer.value===''?null:Number(els.answer.value);updateAnswerSelect(answer);}});
  els.answer.addEventListener('change',()=>{const n=els.answer.value===''?null:Number(els.answer.value);els.options.querySelectorAll('input[type="radio"]').forEach((r,i)=>r.checked=i===n);});
  els.search.addEventListener('input',renderList); els.filter.addEventListener('change',renderList);
  $('clear-filter').addEventListener('click',()=>{els.filter.value='';els.search.value='';renderList();});
  $('export-js').addEventListener('click',exportData); $('export-json').addEventListener('click',exportJson);
  $('import-json').addEventListener('change',e=>{if(e.target.files[0])importJson(e.target.files[0]);e.target.value='';});
  els.passageSelect.addEventListener('change',loadPassage); $('add-passage').addEventListener('click',addPassage); $('save-passage').addEventListener('click',savePassage); $('delete-passage').addEventListener('click',deletePassage);
  refreshSelects(); renderStats(); renderList();
})();
