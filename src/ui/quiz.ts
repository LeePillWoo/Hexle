// 사칙연산 문제 패널: 연산(덧셈·뺄셈·곱셈·나눗셈·랜덤)과 자릿수(한·두·세 자리·랜덤)를 고른다. 맞히면 onCorrect 보상.
// 고른 설정은 브라우저에 기억한다.
type Op = '+' | '-' | '×' | '÷';
const OPS: Op[] = ['+', '-', '×', '÷'];
const KEY = 'hexle.quiz.v1';
const rand = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const ofDigits = (n: number) => rand(n === 1 ? 1 : 10 ** (n - 1), 10 ** n - 1);

// n 자리 문제 하나. 뺄셈은 답이 음수가 안 되게, 곱셈·나눗셈은 한 자리 수로 곱하고 나눈다(나눗셈은 나누어떨어지게)
export function makeProblem(op: Op, n: number) {
  let a: number, b: number, answer: number;
  switch (op) {
    case '+': a = ofDigits(n); b = ofDigits(n); answer = a + b; break;
    case '-': a = ofDigits(n); b = ofDigits(n); if (b > a) [a, b] = [b, a]; answer = a - b; break;
    case '×': a = ofDigits(n); b = n === 1 ? rand(1, 9) : rand(2, 9); answer = a * b; break;
    case '÷': {
      b = rand(2, 9);
      const lo = n === 1 ? 1 : 10 ** (n - 1), hi = 10 ** n - 1;
      const q = rand(Math.max(1, Math.ceil(lo / b)), Math.max(1, Math.floor(hi / b)));
      a = b * q; answer = q; break;
    }
  }
  return { text: `${a} ${op} ${b} = ?`, answer, hint: hintFor(op, a, b) };
}

// 틀렸을 때 답 대신 보여 줄 푸는 방법
export function hintFor(op: Op, a: number, b: number): string {
  const ones = (v: number) => v % 10, big = Math.max(a, b), small = Math.min(a, b);
  switch (op) {
    case '+': return big < 10 ? `${big}에서 ${small}만큼 더 세어 봐요` : `일의 자리부터 더해요: ${ones(a)} + ${ones(b)}`;
    case '-':
      if (a < 10) return `${b} + □ = ${a}, □에 들어갈 수는?`;
      return ones(a) >= ones(b) ? `일의 자리부터 빼요: ${ones(a)} - ${ones(b)}` : `십의 자리에서 10을 빌려 와요: ${ones(a) + 10} - ${ones(b)}`;
    case '×': {
      if (a >= 10) { const parts = String(a).split('').map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter(Boolean); return parts.length > 1 ? `나눠서 곱하고 더해요: ${parts.map(v => `${v} × ${b}`).join(', ')}` : `${String(a)[0]} × ${b}를 먼저 구하고 0을 붙여요`; }
      return b === 1 ? '1을 곱하면 그대로예요' : `${a}씩 ${b}번 더해요: ${Array(b).fill(a).join(' + ')}`;
    }
    case '÷': return `${b} × □ = ${a}, □에 들어갈 수는?`;
  }
}

export function mountQuiz(o: { onCorrect: (digits: number) => string; onWrong: () => void; onGoal: () => void; onGift: () => void }) {
  let cfg = { op: 'rand', digits: '1' };
  try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* 기본값 */ }
  const el = document.createElement('div');
  el.className = 'panel';
  el.id = 'quiz';
  el.innerHTML = `
    <div class="head"><span class="title">문제를 풀면 카드를 얻어요</span><button class="fold" title="접기/펼치기" aria-label="문제 접기/펼치기">▾</button></div>
    <div class="body">
      <div class="modes">
        <select class="op" aria-label="연산"><option value="+">덧셈</option><option value="-">뺄셈</option><option value="×">곱셈</option><option value="÷">나눗셈</option><option value="rand">랜덤</option></select>
        <select class="digits" aria-label="자릿수"><option value="1">한 자리</option><option value="2">두 자리</option><option value="3">세 자리</option><option value="rand">자릿수 랜덤</option></select>
      </div>
      <div class="q"></div>
      <form><input type="number" aria-label="답" inputmode="numeric" autocomplete="off" enterkeyhint="done" /><button>확인</button></form>
      <div class="pad"></div>
      <div class="foot"><div class="qmsg" role="status"></div><button class="skip">다른 문제</button></div>
    </div>`;
  // 다음 목표와 선물: 넓은 화면은 오른쪽 위, 휴대폰은 문제 패널 아래에 한 줄로
  const aim = document.createElement('div');
  aim.id = 'aim';
  aim.innerHTML = `<button class="goal" title="섬 도감 보기"><span class="gname"></span><span class="ghint"></span><progress></progress></button><button class="gift" hidden></button>`;
  document.body.append(el);
  // 휴대폰에서는 문제 창 안, 넓은 화면에서는 따로. 화면을 돌리거나 창 크기를 바꿔도 맞춘다
  const narrow = matchMedia('(max-width: 760px)');
  const dock = () => { aim.className = narrow.matches ? '' : 'panel'; (narrow.matches ? el : document.body).append(aim); };
  dock(); narrow.addEventListener('change', dock);
  const $ = <T extends Element>(s: string) => (el.querySelector(s) ?? aim.querySelector(s)) as T;
  const q = $<HTMLElement>('.q'), ans = $<HTMLInputElement>('input'), msg = $<HTMLElement>('.qmsg');
  const opSel = $<HTMLSelectElement>('.op'), digSel = $<HTMLSelectElement>('.digits');
  opSel.value = cfg.op; digSel.value = cfg.digits;
  $<HTMLButtonElement>('.goal').onclick = o.onGoal;
  $<HTMLButtonElement>('.gift').onclick = o.onGift;

  // 터치 기기는 숫자 버튼으로 답한다 (화면 키보드가 올라와 섬을 가리지 않게)
  if (matchMedia('(pointer: coarse)').matches) {
    ans.inputMode = 'none';
    ans.readOnly = true;
    $('.pad').replaceChildren(...['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', '확인'].map(k => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = k;
      if (k === '⌫') b.setAttribute('aria-label', '한 글자 지우기');
      b.onclick = () => { if (k === '확인') submit(); else { ans.value = k === '⌫' ? ans.value.slice(0, -1) : (fresh ? '' : ans.value) + k; fresh = false; } };
      return b;
    }));
    el.classList.add('touch');
  }

  let cur = { text: '', answer: 0, hint: '' }, curDigits = 1, misses = 0, fresh = false;   // fresh: 틀린 답이 남아 있어 다음 숫자부터 새로 쓴다
  const tell = (text: string, ok: boolean) => { msg.textContent = text; msg.style.color = ok ? '#2f7a2f' : '#b3261e'; };
  function next() {
    const op = opSel.value === 'rand' ? OPS[rand(0, 3)] : opSel.value as Op;
    curDigits = digSel.value === 'rand' ? rand(1, 3) : Number(digSel.value);
    let p = makeProblem(op, curDigits);
    while (p.text === cur.text) p = makeProblem(op, curDigits);
    cur = p; misses = 0; fresh = false;
    q.textContent = p.text;
    ans.value = '';
  }
  const save = () => { cfg = { op: opSel.value, digits: digSel.value }; try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* 무시 */ } next(); };
  opSel.onchange = digSel.onchange = save;
  $<HTMLButtonElement>('.skip').onclick = () => { msg.textContent = ''; next(); };
  $<HTMLButtonElement>('.fold').onclick = () => { const f = el.classList.toggle('collapsed'); $<HTMLButtonElement>('.fold').textContent = f ? '▴' : '▾'; };
  function submit() {
    if (ans.value === '') return;
    if (Number(ans.value) === cur.answer) { tell(`정답! ${o.onCorrect(curDigits)}`, true); next(); return; }
    o.onWrong();
    // 세 번 틀리면 답을 알려 주고 넘어간다. 막혀서 그만두지 않게
    if (++misses >= 3) { tell(`답은 ${cur.answer}. 다음 문제로 가요`, false); next(); return; }
    tell(misses === 1 ? '다시 생각해 봐요' : cur.hint, false);
    fresh = true;
    ans.select();
  }
  $<HTMLFormElement>('form').addEventListener('submit', e => { e.preventDefault(); submit(); });
  next();
  return {
    el,
    // 선물·다음 목표 표시
    show(p: { gifts: number; goal?: { icon: string; name: string; hint: string; have: number; need: number }; found: number; total: number }) {
      const gift = $<HTMLButtonElement>('.gift');
      gift.hidden = !p.gifts;
      gift.textContent = `🎁 카드 고르기${p.gifts > 1 ? ` ×${p.gifts}` : ''}`;
      $('.gname').textContent = p.goal ? `${p.goal.icon} ${p.goal.name}` : '📖 섬 도감';
      $('.ghint').textContent = p.goal ? p.goal.hint : `볼거리 ${p.total}가지를 모두 찾았어요`;
      const bar = $<HTMLProgressElement>('progress');
      bar.max = p.goal?.need ?? p.total;
      bar.value = p.goal ? Math.min(p.goal.have, p.goal.need) : p.found;
    },
  };
}
