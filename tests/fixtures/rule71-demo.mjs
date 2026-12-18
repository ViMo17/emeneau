import { traceRule71 } from '../../docs/app/lib/sandhi-rule71.js';
import { adaptRule71Trace } from '../../docs/app/lib/sandhi-rule71-view.js';

// Prepared source glyphs only. No expected result or coordinates in fixtures.
const cases = new Map([
  ['compound', { left: ['a', 'p'], right: ['j', 'a'], boundary: 'compound' }],
  ['word', { left: ['v', 'ā', 'k'], right: ['a', 's', 't', 'i'], boundary: 'word' }],
  ['negative', { left: ['a', 'p'], right: ['c', 'a'], boundary: 'compound' }],
  ['unsupported', { left: ['a', 'p'], right: ['m', 'a'], boundary: 'compound' }],
]);

function appendFrame(doc, host, stepId, boundary, label, frame, spoken) {
  const labelNode = doc.createElement('p');
  labelNode.textContent = label;
  const row = doc.createElement('div');
  row.className = 'frame';
  row.dataset.boundary = boundary;
  row.dataset.stepId = stepId;
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', spoken);
  for (const part of [frame.left, frame.right]) {
    const group = doc.createElement('span');
    group.className = 'part';
    for (const { glyph, role } of part) {
      const span = doc.createElement('span');
      span.className = role;
      span.textContent = glyph;
      group.append(span);
    }
    row.append(group);
  }
  host.append(labelNode, row);
}

/** @param {Document} doc */
export function mountRule71Fixture(doc) {
  const buttons = Array.from(doc.querySelectorAll('button[data-case]'));
  const summary = doc.getElementById('summary');
  const detail = doc.getElementById('detail');
  const scheme = doc.getElementById('scheme');

  const select = (key) => {
    const view = adaptRule71Trace(traceRule71(cases.get(key)));
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-case') === key));
    }
    scheme.replaceChildren();
    scheme.dataset.traceId = view.traceId;
    delete detail.dataset.stepId;

    if (view.status === 'no_match') {
      summary.textContent = 'Шаг не применяется.';
      detail.textContent = 'Следующий смычный глухой. Исходная запись без изменений: ' +
        view.text.unchanged + '. Это не результат проверки других правил.';
      return;
    }
    if (view.status === 'unsupported') {
      summary.textContent = 'Этот случай не поддерживается прототипом.';
      detail.textContent = 'Сочетание перед носовым в этот срез не входит. Итоговая форма не вычислялась.';
      return;
    }
    const textStep = view.text.steps[0];
    const schemeStep = view.twoD.steps[0];
    const { target, trigger } = textStep;
    summary.textContent = 'Правило ' + textStep.rule + '. Итог: ' + view.text.result + '.';
    detail.dataset.stepId = textStep.stepId;
    const boundary = view.twoD.boundary;
    const boundaryText = boundary === 'word' ? 'Между словами остаётся пробел.' : 'Результат пишется слитно.';
    detail.textContent = 'Меняется ' + target.from + ' → ' + target.to +
      '; причина — следующий звонкий ' + trigger.glyph + '. ' + boundaryText;
    appendFrame(doc, scheme, schemeStep.stepId, boundary, 'До', schemeStep.before,
      'До: ' + textStep.before + '. Меняется ' + target.from + '; причина — ' + trigger.glyph + '.');
    appendFrame(doc, scheme, schemeStep.stepId, boundary, 'После', schemeStep.after,
      'После: ' + textStep.after + '. Результат замены — ' + target.to + '.');
  };
  for (const button of buttons) {
    button.addEventListener('click', () => select(button.getAttribute('data-case')));
  }
  select('compound');
}

if (typeof document !== 'undefined') mountRule71Fixture(document);
