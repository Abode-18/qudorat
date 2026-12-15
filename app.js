const bank = window.QUESTION_BANK || [];
const sectionNames = window.QUIZ_SECTIONS || [...new Set(bank.map(q => q.section))];
const passages = window.QUIZ_PASSAGES || {};
const sectionSelect = document.getElementById('section-select');
const container = document.getElementById('questions-container');
const form = document.getElementById('quiz-form');
const result = document.getElementById('result');
const answers = {};
let currentSection = sectionNames[0] || '';

sectionNames.forEach(name => {
  const option = document.createElement('option');
  option.value = name; option.textContent = name;
  sectionSelect.appendChild(option);
});
sectionSelect.value = currentSection;

function currentQuestions(){
  return bank.filter(q => q.section === currentSection)
    .sort((a,b) => (a.sortOrder ?? a.id) - (b.sortOrder ?? b.id));
}
function updateProgress(){
  const qs = currentQuestions();
  const done = qs.filter(q => answers[q.id] !== undefined).length;
  const percent = qs.length ? Math.round(done / qs.length * 100) : 0;
  document.getElementById('progress-bar').style.width = percent + '%';
  document.getElementById('progress-number').textContent = percent + '%';
  document.getElementById('section-count').textContent = `${qs.length} سؤالًا في هذا القسم`;
  document.getElementById('header-progress').textContent = `${Object.keys(answers).length} / ${bank.length} مجاب`;
}
function appendNote(card, text){
  const note = document.createElement('p');
  note.className = 'feedback question-note';
  note.textContent = text;
  card.appendChild(note);
}
function render(){
  result.hidden = true;
  form.hidden = false;
  container.innerHTML = '';
  const qs = currentQuestions();
  const shownPassages = new Set();
  if (!qs.length) {
    const empty = document.createElement('div');
    empty.className = 'question-card';
    empty.textContent = 'لا توجد أسئلة مضافة في هذا القسم.';
    container.appendChild(empty);
  }
  qs.forEach((q, index) => {
    if (q.passageId && !shownPassages.has(q.passageId)) {
      const passage = passages[q.passageId];
      if (passage) {
        const passageCard = document.createElement('article');
        passageCard.className = 'passage-card';
        const passageTitle = document.createElement('h2');
        passageTitle.className = 'passage-title';
        passageTitle.textContent = passage.title || 'القطعة';
        const passageText = document.createElement('p');
        passageText.className = 'passage-text';
        passageText.textContent = passage.text;
        passageCard.append(passageTitle, passageText);
        container.appendChild(passageCard);
      }
      shownPassages.add(q.passageId);
    }
    const card = document.createElement('article');
    card.className = 'question-card'; card.dataset.id = q.id;
    const top = document.createElement('div'); top.className = 'question-top';
    const title = document.createElement('h2'); title.className = 'question-title';
    title.textContent = q.title || q.question;
    const number = document.createElement('span'); number.className = 'question-number';
    number.textContent = `السؤال ${index+1}`;
    top.append(title, number); card.appendChild(top);
    if (q.note && !q.noteAfterSubmit) appendNote(card, q.note);
    const options = document.createElement('div'); options.className = 'options';
    q.options.forEach((label, i) => {
      const option = document.createElement('label'); option.className = 'option';
      const input = document.createElement('input');
      input.type = 'radio'; input.name = `q-${q.id}`; input.value = i;
      input.checked = answers[q.id] === i;
      input.addEventListener('change', () => { answers[q.id] = i; updateProgress(); });
      const text = document.createElement('span'); text.className = 'option-text'; text.textContent = label;
      option.append(input, text); options.appendChild(option);
    });
    card.appendChild(options); container.appendChild(card);
  });
  updateProgress();
  const next = document.getElementById('next-section');
  next.disabled = sectionNames.indexOf(currentSection) === sectionNames.length - 1;
  next.style.opacity = next.disabled ? '.45' : '1';
}
function grade(){
  if (container.querySelector('.question-card .grade-feedback')) {
    result.hidden = false;
    result.scrollIntoView({behavior:'smooth',block:'start'});
    return;
  }
  const qs = currentQuestions();
  let correct = 0, wrong = 0, unanswered = 0, uncertain = 0, ungraded = 0;
  qs.forEach(q => {
    const chosen = answers[q.id];
    const card = container.querySelector(`[data-id="${q.id}"]`);
    const options = [...card.querySelectorAll('.option')];
    options.forEach((el, i) => {
      el.querySelector('input').disabled = true;
      if (q.answer !== null && q.answer !== undefined && i === q.answer) el.classList.add('correct');
      if (chosen === i && q.answer !== null && q.answer !== undefined && chosen !== q.answer) el.classList.add('wrong');
    });
    const feedback = document.createElement('p'); feedback.className = 'feedback grade-feedback';
    if (q.answer === null || q.ungraded || q.highlight === 'none') {
      ungraded++;
      feedback.textContent = 'هذا السؤال غير محسوب لأن المصدر لا يحدد إجابة موثوقة أو خيارات مكتملة.';
    } else if (q.highlight === 'blue') {
      uncertain++;
      if (chosen === undefined) feedback.textContent = `الإجابة المظللة بالأزرق في المصدر: ${q.options[q.answer]} — تحتاج إلى التأكد، ولا تدخل في الدرجة.`;
      else feedback.textContent = `الإجابة المظللة بالأزرق في المصدر: ${q.options[q.answer]} — اختيارك: ${q.options[chosen]}. لا تدخل في الدرجة.`;
    } else if (chosen === undefined) {
      unanswered++; feedback.textContent = `لم تجب عن هذا السؤال. الإجابة حسب التظليل الأصفر: ${q.options[q.answer]}`;
    } else if (chosen === q.answer) {
      correct++; feedback.classList.add('good'); feedback.textContent = 'إجابة صحيحة';
    } else {
      wrong++; feedback.classList.add('bad'); feedback.textContent = `إجابتك: ${q.options[chosen]} · الإجابة حسب التظليل الأصفر: ${q.options[q.answer]}`;
    }
    card.appendChild(feedback);
    if (q.note && q.noteAfterSubmit) appendNote(card, q.note);
  });
  const gradedTotal = qs.filter(q => q.highlight === 'yellow' && q.answer !== null && q.answer !== undefined && !q.ungraded).length;
  document.getElementById('score').textContent = `${correct} / ${gradedTotal}`;
  document.getElementById('correct-count').textContent = correct;
  document.getElementById('wrong-count').textContent = wrong;
  document.getElementById('unanswered-count').textContent = unanswered;
  const stats = document.querySelector('.stats');
  if (!document.getElementById('uncertain-count')) {
    const div = document.createElement('div'); div.innerHTML = '<strong id="uncertain-count">0</strong><span>إجابة غير مؤكدة</span>'; stats.appendChild(div);
  }
  if (!document.getElementById('ungraded-count')) {
    const div = document.createElement('div'); div.innerHTML = '<strong id="ungraded-count">0</strong><span>غير محسوب</span>'; stats.appendChild(div);
  }
  document.getElementById('uncertain-count').textContent = uncertain;
  document.getElementById('ungraded-count').textContent = ungraded;
  result.hidden = false; result.scrollIntoView({behavior:'smooth',block:'start'});
}
form.addEventListener('submit', e => { e.preventDefault(); grade(); });
sectionSelect.addEventListener('change', () => { currentSection = sectionSelect.value; render(); });
document.getElementById('next-section').addEventListener('click', () => {
  const next = sectionNames.indexOf(currentSection) + 1;
  if(next < sectionNames.length){ currentSection = sectionNames[next]; sectionSelect.value = currentSection; render(); window.scrollTo({top:0,behavior:'smooth'}); }
});
document.getElementById('edit-btn').addEventListener('click', () => { result.hidden = true; window.scrollTo({top:0,behavior:'smooth'}); });
document.getElementById('reset-btn').addEventListener('click', () => {
  Object.keys(answers).forEach(k => delete answers[k]);
  currentSection = sectionNames[0] || ''; sectionSelect.value = currentSection; render(); window.scrollTo({top:0,behavior:'smooth'});
});
render();
