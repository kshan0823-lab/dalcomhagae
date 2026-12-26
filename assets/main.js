// 장면마다 진행도(0→1)를 CSS 변수로 넘긴다. JS가 없으면 완성된 정지 화면이 보인다.
const scenes = [...document.querySelectorAll('.scene')];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = n => Math.min(1, Math.max(0, n));
const ease = n => 1 - (1 - n) ** 3;
let queued = false;

// 장면 4의 노을빛 알갱이: 창가(오른쪽)에 모이도록 배치
const motes = document.querySelector('.motes');
for (let i = 0; i < 18; i++) {
  const dot = document.createElement('i');
  const r = n => (Math.sin((i + 1) * n) + 1) / 2; // 새로고침해도 같은 자리
  dot.style.cssText = `--x:${45 + r(12.9) * 48}%;--y:${25 + r(78.2) * 60}%;--d:${(0.4 + r(37.7) * 0.9).toFixed(2)}cqw;--s:${(0.5 + r(4.1)).toFixed(2)}`;
  motes.append(dot);
}

function draw() {
  queued = false;
  for (const el of scenes) {
    if (still.matches) {
      for (const v of ['--p', '--c', '--h', '--sway']) el.style.removeProperty(v);
      continue;
    }
    const r = el.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight));
    // 첫 장면은 열자마자 문구가 보여야 한다
    const c = el.id === 's1' ? 1 : clamp((p - 0.35) / 0.3);
    el.style.setProperty('--p', p.toFixed(4));
    el.style.setProperty('--c', c.toFixed(4));
    el.style.setProperty('--h', ease(clamp((p - 0.1) / 0.5)).toFixed(4));
    el.style.setProperty('--sway', Math.sin(p * Math.PI * 3).toFixed(4));
  }
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
still.addEventListener('change', queue);
draw();

// 홍보영상: 화면에 절반 이상 보이면 소리 없이 재생하고, 벗어나면 멈춘다.
// 방문자가 직접 멈췄거나 동작 줄이기를 켰다면 자동으로 재생하지 않는다.
const promo = document.querySelector('.promo video');
let stopped = false;
// 화면을 벗어나면 브라우저가 먼저 멈추기도 하므로, 멈춘 순간의 실제 위치로 판단한다
const promoSeen = () => {
  const r = promo.getBoundingClientRect();
  return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= r.height * 0.5;
};
promo.addEventListener('pause', () => { if (promoSeen()) stopped = true; });
promo.addEventListener('play', () => { stopped = false; });
new IntersectionObserver(() => {
  if (!promoSeen()) promo.pause();
  else if (!stopped && !still.matches) promo.play().catch(() => {});
}, { threshold: [0.45, 0.5, 0.55] }).observe(promo);

// 배경음악: 방문자가 버튼을 눌렀을 때만 재생한다(브라우저가 소리 자동 재생을 막는다).
// 다른 탭으로 가거나 홍보영상의 소리를 켜면 잠시 멈추고, 끝나면 이어서 재생한다.
const bgm = document.querySelector('#bgm');
const musicBtn = document.querySelector('.music');
let musicOn = false;
bgm.volume = 0.4;
const syncMusic = () => {
  const videoSound = !promo.paused && !promo.muted && promo.volume > 0;
  if (musicOn && !document.hidden && !videoSound) {
    bgm.play().catch(e => { if (e.name !== 'AbortError') setMusic(false); });
  } else bgm.pause();
};
const setMusic = on => {
  musicOn = on;
  musicBtn.setAttribute('aria-pressed', on);
  musicBtn.querySelector('span').textContent = on ? '음악 끄기' : '음악 켜기';
  syncMusic();
};
musicBtn.hidden = false;
musicBtn.addEventListener('click', () => setMusic(!musicOn));
document.addEventListener('visibilitychange', syncMusic);
for (const e of ['play', 'pause', 'volumechange']) promo.addEventListener(e, syncMusic);

// 방문 예약 창. 예약확인은 입력 내용을 보여주고, 예약 신청을 눌러야 구글 시트로 보낸다(server/Code.gs).
const reserve = document.querySelector('#reserve');
const form = document.querySelector('#reserve-form');
const check = document.querySelector('#reserve-check');
const field = form.elements;
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const showCheck = on => {
  form.hidden = on;
  check.hidden = !on;
  reserve.setAttribute('aria-labelledby', on ? 't8' : 't7');
};
const title = document.querySelector('#t8');
const full = document.querySelector('#full');
const statusMsg = document.querySelector('#reserve-status');
const editBtn = document.querySelector('#reserve-edit');
const sendBtn = document.querySelector('#reserve-send');
const doneBtn = document.querySelector('#reserve-done');
let booking = null, sending = false;
const showStatus = (text, warn = false) => {
  statusMsg.textContent = text;
  statusMsg.classList.toggle('warn', warn);
};
const setSending = on => {
  sending = on;
  sendBtn.disabled = editBtn.disabled = on;
  sendBtn.textContent = on ? '신청 중…' : '예약 신청';
};
const setDone = on => {
  title.textContent = on ? '예약 신청이 접수되었습니다' : '예약 내용을 확인해 주세요';
  editBtn.hidden = sendBtn.hidden = on;
  doneBtn.hidden = !on;
};

document.querySelector('#open-reserve').addEventListener('click', () => {
  field.date.min = today();
  if (!sending) { full.hidden = true; showCheck(false); }
  reserve.showModal();
});
for (const b of reserve.querySelectorAll('[data-close]')) b.addEventListener('click', () => reserve.close());
editBtn.addEventListener('click', () => { showCheck(false); field.date.focus(); });

const validate = () => {
  const past = field.date.value && field.time.value && new Date(`${field.date.value}T${field.time.value}`) <= new Date();
  field.date.setCustomValidity(field.date.value && field.date.value < today() ? '오늘 이후 날짜를 골라 주세요.' : '');
  field.time.setCustomValidity(past && field.date.value === today() ? '지금보다 늦은 시간을 골라 주세요.' : '');
  field.phone.setCustomValidity(!field.phone.value || /^0\d{8,10}$/.test(field.phone.value.replace(/\D/g, '')) ? '' : '전화번호를 다시 확인해 주세요. 예: 010-0000-0000');
  for (const k of ['name', 'breed']) field[k].setCustomValidity(field[k].value && !field[k].value.trim() ? '내용을 입력해 주세요.' : '');
};
form.addEventListener('input', e => {
  if (e.target === field.date || e.target === field.time) full.hidden = true;
  // 휴대전화 번호에는 하이픈을 자동으로 넣는다
  if (e.target === field.phone && e.target.selectionStart === e.target.value.length && e.inputType !== 'deleteContentBackward') {
    const d = e.target.value.replace(/\D/g, '');
    if (/^01\d/.test(d)) e.target.value = [d.slice(0, 3), d.slice(3, 7), d.slice(7, 11)].filter(Boolean).join('-');
  }
  validate();
});
form.querySelector('[type=submit]').addEventListener('click', validate);
form.addEventListener('submit', e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  booking = { ...data, name: data.name.trim(), breed: data.breed.trim(), agree: field.agree.checked };
  const when = new Date(`${data.date}T${data.time}`);
  const rows = {
    날짜: when.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }),
    시간: when.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }),
    이름: data.name.trim(), 전화번호: data.phone, 견종: data.breed.trim(), 서비스: data.service,
  };
  check.querySelector('dl').replaceChildren(...Object.entries(rows).map(([k, v]) => {
    const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v;
    row.append(dt, dd);
    return row;
  }));
  setDone(false);
  showStatus('아직 신청 전입니다. 내용이 맞으면 예약 신청을 눌러 주세요.');
  showCheck(true);
  title.focus();
});

sendBtn.addEventListener('click', async () => {
  const url = form.dataset.endpoint;
  if (!url) return showStatus('온라인 접수는 준비 중입니다.', true);
  setSending(true);
  showStatus('예약을 신청하고 있습니다. 잠시만 기다려 주세요.');
  let result = 'error';
  try {
    // 구글 Apps Script는 사전 요청(preflight)을 받지 않으므로 헤더 없이 글자로 보낸다
    const res = await fetch(url, { method: 'POST', body: JSON.stringify(booking), credentials: 'omit', signal: AbortSignal.timeout(30000) });
    result = (await res.json()).result;
  } catch { /* 아래에서 안내한다 */ }
  setSending(false);
  if (result === 'ok') {
    setDone(true);
    showStatus('예약 신청이 저장되었습니다. 감사합니다.');
    form.reset();
    booking = null;
    title.focus();
  } else if (result === 'full') {
    showCheck(false);
    full.textContent = '마감되었습니다. 다른 날짜와 시간을 선택해주세요';
    full.hidden = false;
    field.date.focus();
    reserve.scrollTop = 0;
  } else if (result === 'invalid') {
    showStatus('입력한 내용을 다시 확인해 주세요. 지난 시간은 신청할 수 없습니다.', true);
  } else {
    showStatus('신청 결과를 확인하지 못했습니다. 잠시 후 다시 신청해 주세요.', true);
  }
});
