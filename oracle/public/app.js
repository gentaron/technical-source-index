import { assess, cases, labels, sampleReport } from './cases.js';

const caseList = document.querySelector('#cases');
const sourcesList = document.querySelector('#sources');
const download = document.querySelector('#download');
const status = document.querySelector('#status');
const question = document.querySelector('#question');
const answer = document.querySelector('#answer');
let currentCase = cases[0];
let language = 'ja';

function render() {
  const result = assess(currentCase, language);
  for (const element of [caseList, status, question, answer, sourcesList]) {
    element.lang = language;
  }
  for (const entry of cases) {
    document.querySelector(`[data-case="${entry.id}"]`).textContent = entry.title[language];
  }
  status.textContent = result.label;
  status.dataset.state = result.state;
  question.textContent = result.question;
  answer.textContent = result.answer;
  sourcesList.replaceChildren();
  for (const item of result.evidence) {
    const row = document.createElement('li');
    const detail = document.createElement('span');
    detail.className = 'source-meta';
    detail.textContent = item.fact[language];
    row.append(`${item.id} · ${item.title[language]} · ${item.date}`, detail);
    sourcesList.append(row);
  }
  if (result.evidence.length === 0) {
    const row = document.createElement('li');
    row.textContent = labels[language].noSource;
    sourcesList.append(row);
  }
}

for (const entry of cases) {
  const row = document.createElement('label');
  const input = document.createElement('input');
  const text = document.createElement('span');
  input.type = 'radio';
  input.name = 'case';
  input.checked = currentCase === entry;
  input.addEventListener('change', () => {
    currentCase = entry;
    render();
  });
  text.dataset.case = entry.id;
  row.append(input, text);
  caseList.append(row);
}

for (const radio of document.querySelectorAll('[name=language]')) {
  radio.addEventListener('change', () => {
    language = radio.value;
    render();
  });
}

download.addEventListener('click', () => {
  const uri = URL.createObjectURL(new Blob([sampleReport(language)], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = uri;
  link.download = `oracle-faq-sample-${language}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(uri), 1000);
});

render();
