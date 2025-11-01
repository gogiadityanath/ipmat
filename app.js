
// Laksh's Mock Analyser simple static app
const EXAM_CONFIG = {
  "IPMAT Indore": {
    sections: [
      { key: "qa_sa", label: "QA SA", max: 60, negative: false },
      { key: "qa_mcq", label: "QA MCQ", max: 120, negative: true, per_question: 4, neg: 1 },
      { key: "va", label: "VA", max: 180, negative: true, per_question: 4, neg: 1 }
    ],
    total: 360
  },
  "IPMAT Rohtak": {
    sections: [
      { key: "qa", label: "QA", max: 160, negative: true, per_question: 4, neg: 1, questions: 40 },
      { key: "va", label: "VA", max: 160, negative: true, per_question: 4, neg: 1, questions: 40 },
      { key: "lr", label: "LR", max: 160, negative: true, per_question: 4, neg: 1, questions: 40 }
    ],
    total: 480
  },
  "JIPMAT": {
    sections: [
      { key: "va", label: "VA", max: 136, negative: true, per_question: 4, neg: 1, questions: 34 },
      { key: "lr", label: "LR", max: 132, negative: true, per_question: 4, neg: 1, questions: 33 },
      { key: "qa", label: "QA", max: 136, negative: true, per_question: 4, neg: 1, questions: 33 }
    ],
    total: 400
  }
};

const examSelect = document.getElementById('examSelect');
const sectionsContainer = document.getElementById('sectionsContainer');
const saveMockBtn = document.getElementById('saveMockBtn');
const mocksList = document.getElementById('mocksList');
const mocksCount = document.getElementById('mocksCount');
const avgTotal = document.getElementById('avgTotal');
const bestTotal = document.getElementById('bestTotal');
const avgSections = document.getElementById('avgSections');
const mockDate = document.getElementById('mockDate');
const notes = document.getElementById('notes');
const exportCSVBtn = document.getElementById('exportCSVBtn');
const resetBtn = document.getElementById('resetBtn');
const compareA = document.getElementById('compareA');
const compareB = document.getElementById('compareB');

let currentExam = Object.keys(EXAM_CONFIG)[0];
let mocks = JSON.parse(localStorage.getItem('laksh_mocks_v1') || '[]');

function uid(){ return Math.random().toString(36).slice(2,9) }

function init(){
  // populate exams
  Object.keys(EXAM_CONFIG).forEach(k => {
    const opt = document.createElement('option');
    opt.value = k; opt.textContent = k;
    examSelect.appendChild(opt);
  });
  examSelect.value = currentExam;
  mockDate.value = new Date().toISOString().slice(0,10);
  renderSections();
  renderAll();
  attachEvents();
  initCharts();
}

function renderSections(){
  sectionsContainer.innerHTML = '';
  const cfg = EXAM_CONFIG[currentExam];
  cfg.sections.forEach(s => {
    const div = document.createElement('div');
    div.className = 'section-row';
    const label = document.createElement('div');
    label.className = 'label';
    label.textContent = s.label + ' out of ' + s.max;
    const input = document.createElement('input');
    input.placeholder = s.negative ? 'enter correct/wrong like 20/5 or marks' : 'enter marks out of max';
    input.id = `input_${s.key}`;
    const preview = document.createElement('div');
    preview.className = 'preview';
    preview.id = `preview_${s.key}`;
    preview.style.width = '120px';
    preview.style.textAlign = 'right';
    preview.textContent = 'Preview 0';
    input.addEventListener('input', ()=> updatePreview(s, input.value));
    div.appendChild(label);
    div.appendChild(input);
    div.appendChild(preview);
    sectionsContainer.appendChild(div);
  });
}

function updatePreview(s, raw){
  const el = document.getElementById(`preview_${s.key}`);
  if(!raw){ el.textContent = 'Preview 0'; return }
  if(raw.includes('/')){
    const parts = raw.split('/').map(x=>Number(x.trim())||0);
    const correct = parts[0], wrong = parts[1];
    const score = s.per_question ? Math.max(0, Math.min(s.max, correct * s.per_question - wrong * (s.neg||0))) : correct;
    el.textContent = score;
  } else {
    const n = Number(raw);
    el.textContent = isNaN(n)?'Preview 0': Math.max(0, Math.min(s.max, n));
  }
}

function collectSections(){
  const cfg = EXAM_CONFIG[currentExam];
  return cfg.sections.map(s=>{
    const raw = (document.getElementById(`input_${s.key}`).value || '').trim();
    let score = 0, correct=null, wrong=null;
    if(raw.includes('/')){
      const parts = raw.split('/').map(x=>Number(x.trim())||0);
      correct = parts[0]; wrong = parts[1];
      score = s.per_question ? correct * s.per_question - wrong * (s.neg||0) : correct;
    } else {
      const n = Number(raw);
      score = isNaN(n)?0:n;
    }
    score = Math.max(0, Math.min(s.max, score));
    return { key: s.key, label: s.label, rawInput: raw, score, max: s.max, negative: !!s.negative };
  });
}

function addMock(){
  const sections = collectSections();
  const total = sections.reduce((a,b)=>a+b.score,0);
  const mock = { id: uid(), exam: currentExam, date: mockDate.value, notes: notes.value, sections, total };
  mocks.unshift(mock);
  localStorage.setItem('laksh_mocks_v1', JSON.stringify(mocks));
  renderAll();
  // clear inputs
  document.querySelectorAll('[id^=input_]').forEach(i=>i.value='');
  document.querySelectorAll('[id^=preview_]').forEach(p=>p.textContent='Preview 0');
}

function renderAll(){
  mocksCount.textContent = mocks.length;
  renderMocksList();
  renderStats();
  populateCompareSelectors();
  updateTrendChart();
  updateCompareChart();
}

function renderMocksList(){
  mocksList.innerHTML = '';
  mocks.forEach(m=>{
    const div = document.createElement('div');
    div.className = 'mock-item';
    const left = document.createElement('div'); left.className='mock-left';
    left.innerHTML = `<div><strong>${m.date}</strong> ${m.exam} total <strong>${m.total}</strong></div>`;
    const sec = document.createElement('div'); sec.className='mock-sections';
    m.sections.forEach(s => sec.innerHTML += `<div>${s.label}: ${s.score}/${s.max} ${s.negative?'(negative applies)':''}</div>`);
    left.appendChild(sec);
    const right = document.createElement('div');
    right.innerHTML = `<div style="text-align:right"><button onclick='copyMock("${m.id}")'>Copy</button> <button onclick='deleteMock("${m.id}")' style="color:#b91c1c">Delete</button></div>`;
    div.appendChild(left); div.appendChild(right);
    mocksList.appendChild(div);
  });
}

function copyMock(id){
  const m = mocks.find(x=>x.id===id);
  if(!m) return;
  navigator.clipboard.writeText(JSON.stringify(m)).then(()=> alert('Mock copied to clipboard'));
}

function deleteMock(id){
  if(!confirm('Delete this mock?')) return;
  mocks = mocks.filter(x=>x.id!==id);
  localStorage.setItem('laksh_mocks_v1', JSON.stringify(mocks));
  renderAll();
}

function renderStats(){
  const arr = mocks.filter(m=>m.exam===currentExam).map(m=>m.total);
  if(!arr.length){ avgTotal.textContent='N A'; bestTotal.textContent='N A'; avgSections.innerHTML=''; return }
  const avg = Math.round(arr.reduce((a,b)=>a+b,0)/arr.length);
  avgTotal.textContent = avg;
  bestTotal.textContent = Math.max(...arr);
  const sums = {};
  const counts = {};
  mocks.filter(m=>m.exam===currentExam).forEach(m=>{
    m.sections.forEach(s=>{ sums[s.label]=(sums[s.label]||0)+s.score; counts[s.label]=(counts[s.label]||0)+1 });
  });
  avgSections.innerHTML='Average sectionwise<br/>' + Object.keys(sums).map(k=>`<div>${k}: ${(sums[k]/counts[k]).toFixed(2)}</div>`).join('');
}

function exportCSV(){
  if(!mocks.length){ alert('No mocks to export'); return }
  const headers = ['id','exam','date','section','score','max','raw','total','notes'];
  const rows = mocks.flatMap(m => m.sections.map(s=> [m.id,m.exam,m.date,s.label,s.score,s.max,s.rawInput,m.total,m.notes]));
  const csv = [headers.join(','), ...rows.map(r=> r.map(cell=> String(cell).replace(/,/g,'')).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `mocks_export_${new Date().toISOString().slice(0,10)}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function attachEvents(){
  examSelect.addEventListener('change', ()=>{ currentExam = examSelect.value; renderSections(); renderAll(); });
  saveMockBtn.addEventListener('click', ()=> addMock());
  exportCSVBtn.addEventListener('click', ()=> exportCSV());
  resetBtn.addEventListener('click', ()=> { document.querySelectorAll('[id^=input_]').forEach(i=>i.value=''); document.querySelectorAll('[id^=preview_]').forEach(p=>p.textContent='Preview 0'); notes.value=''; });
  compareA.addEventListener('change', updateCompareChart);
  compareB.addEventListener('change', updateCompareChart);
}

function populateCompareSelectors(){
  const makeOpt = (m) => { const o = document.createElement('option'); o.value=m.id; o.textContent = `${m.date} ${m.exam} total ${m.total}`; return o };
  [compareA, compareB].forEach(sel => {
    const val = sel.value;
    sel.innerHTML = '<option value="">Select mock</option>';
    mocks.forEach(m => sel.appendChild(makeOpt(m)));
    sel.value = val;
  });
}

// Chart handling
let trendChart = null, compareChart = null;
function initCharts(){
  const ctx = document.getElementById('trendChart').getContext('2d');
  trendChart = new Chart(ctx, { type: 'line', data: { labels: [], datasets: [{ label: 'Total', data: [], fill:false }] }, options: { responsive:true, maintainAspectRatio:false } });
  const ctx2 = document.getElementById('compareChart').getContext('2d');
  compareChart = new Chart(ctx2, { type: 'bar', data: { labels: [], datasets: [{ label:'First', data:[] }, { label:'Second', data:[] }] }, options:{ responsive:true, maintainAspectRatio:false } });
  // set canvas heights
  document.getElementById('trendChart').height = 220;
  document.getElementById('compareChart').height = 220;
  updateTrendChart();
  updateCompareChart();
}

function updateTrendChart(){
  const series = mocks.filter(m=>m.exam===currentExam).slice().reverse();
  if(!trendChart) return;
  trendChart.data.labels = series.map(s=>s.date);
  trendChart.data.datasets[0].data = series.map(s=>s.total);
  trendChart.update();
}

function updateCompareChart(){
  const aId = compareA.value, bId = compareB.value;
  const a = mocks.find(m=>m.id===aId);
  const b = mocks.find(m=>m.id===bId);
  if(!compareChart) return;
  if(!a || !b){ compareChart.data.labels = []; compareChart.data.datasets[0].data = []; compareChart.data.datasets[1].data = []; compareChart.update(); return }
  const labels = a.sections.map(s=>s.label);
  const dataA = a.sections.map(s=>s.score);
  const dataB = a.sections.map(s=>{ const x = b.sections.find(y=>y.key===s.key); return x? x.score : 0 });
  compareChart.data.labels = labels;
  compareChart.data.datasets[0].data = dataA;
  compareChart.data.datasets[1].data = dataB;
  compareChart.update();
}

init();
window.copyMock = copyMock;
window.deleteMock = deleteMock;
