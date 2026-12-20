// =====================================================
//  크리스마스 포토부스
//  화면 1: 니트 배경 + 나무 부스 + 커튼
//  화면 2: 빨간 니트 배경 + 태블릿 카메라 + 4컷 촬영
//  결과 프레임: 빈티지 카드 4종 + 스크랩북
// =====================================================

// ===== HTML 요소 =====
const entryScreen = document.getElementById('entryScreen');
const shootScreen = document.getElementById('shootScreen');
const curtain = document.getElementById('curtain');
const video = document.getElementById('camera');
const countdownEl = document.getElementById('countdown');
const shotNo = document.getElementById('shotNo');
const cameraMsg = document.getElementById('cameraMsg');
const cameraMsgText = document.getElementById('cameraMsgText');
const retryBtn = document.getElementById('retryBtn');
const slots = document.querySelectorAll('.slot');
const backBtn = document.getElementById('backBtn');
const shootBtn = document.getElementById('shootBtn');
const frameButtons = document.querySelectorAll('[data-frame]');
const layoutButtons = document.querySelectorAll('[data-layout]');
const framesBox = document.getElementById('frames');
const filterButtons = document.querySelectorAll('[data-filter]');
const result = document.getElementById('result');
const resultImg = document.getElementById('resultImg');
const resultHint = document.getElementById('resultHint');
const downloadBtn = document.getElementById('downloadBtn');
const snowCanvas = document.getElementById('snow');
const shareBtn = document.getElementById('shareBtn');

// ===== 설정값 =====
const SHOT_COUNT = 4;   // 몇 장 찍을지
const COUNT_FROM = 3;   // 몇 초부터 셀지

const COLORS = {
  green: '#1f4d2b',
  red: '#c8343c',
  cream: '#fbecd0',
  sage: '#c9cbb0',
  pink: '#f2b8b0',
};

let shareFile = null;

// 니트 실 색깔 (base: 바탕 / shade: 코 사이 그림자 / accent: 흰 무늬 / band: 초록 띠)
const KNIT = { base: '#b3122e', shade: '#6e0a1b', accent: '#f6efe4', band: '#1f5a3a' };

let currentFrame = 'merryGreen';
let currentLayout = 'grid';  // grid(2×2) / line(세로 일자 1×4)
let currentFilter = 'bw';    // color / bw / vintage
let photos = [];             // 찍은 원본 사진(canvas)들
let isShooting = false;

// =====================================================
//  화면 전환
// =====================================================
let entryBg = '';   // 화면 1 배경 (눈꽃·트리 니트)
let shootBg = '';   // 화면 2 배경 (무늬 없는 빨간 니트)

function showScreen(name) {
  const shooting = name === 'shoot';
  entryScreen.classList.toggle('hidden', shooting);
  shootScreen.classList.toggle('hidden', !shooting);

  const bg = shooting ? shootBg : entryBg;
  document.body.style.backgroundImage = `url(${bg.url})`;
  document.body.style.backgroundSize = `${bg.w}px ${bg.h}px`;
}

// 커튼 열기 → 카메라 켜기 → 촬영 화면으로
async function enterBooth() {
  if (curtain.classList.contains('open')) return;
  curtain.classList.add('open');
  const cameraReady = startCamera();   // 커튼이 열리는 동안 권한 요청
  await sleep(1300);                   // 커튼 애니메이션(1.2초) 기다리기
  showScreen('shoot');
  await cameraReady;
}

// 부스 밖으로: 카메라 끄고 커튼 다시 닫기
function leaveBooth() {
  if (isShooting) return;
  if (video.srcObject) {
    video.srcObject.getTracks().forEach(track => track.stop());   // 카메라 불 끄기
    video.srcObject = null;
  }
  shootBtn.disabled = true;
  curtain.classList.remove('open');
  showScreen('entry');
}

// =====================================================
//  카메라
// =====================================================
async function startCamera() {
  cameraMsg.classList.add('hidden');
  shootBtn.disabled = true;

  if (!navigator.mediaDevices) {
    showCameraMsg('이 주소에서는 카메라를 쓸 수 없어요.\nGo Live(localhost)나 https 주소로 열어주세요.');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = stream;
    shootBtn.disabled = false;
  } catch (err) {
    showCameraMsg(cameraErrorText(err));
  }
}

function cameraErrorText(err) {
  switch (err.name) {
    case 'NotAllowedError':
      return '카메라 권한이 막혀 있어요.\n주소창 왼쪽 아이콘에서 카메라를 "허용"으로 바꾸고\n다시 시도를 눌러주세요.';
    case 'NotFoundError':
      return '카메라를 찾을 수 없어요.\n카메라가 연결되어 있는지 확인해주세요.';
    case 'NotReadableError':
      return '다른 프로그램(줌, 디스코드 등)이 카메라를 쓰고 있어요.\n그 프로그램을 끄고 다시 시도해주세요.';
    default:
      return `카메라를 켤 수 없어요. (${err.name})`;
  }
}

function showCameraMsg(text) {
  cameraMsgText.textContent = text;
  cameraMsg.classList.remove('hidden');
}

// =====================================================
//  촬영
// =====================================================
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function countdown() {
  for (let i = COUNT_FROM; i >= 1; i--) {
    countdownEl.textContent = i;
    await sleep(1000);
  }
  countdownEl.textContent = '';
}

function flash() {
  countdownEl.classList.add('flash');
  setTimeout(() => countdownEl.classList.remove('flash'), 150);
}

function capture() {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width, 0);   // 거울 모드 그대로 저장
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// 슬롯 비우기 (번호만 남기기)
function resetSlots() {
  slots.forEach((slot, i) => {
    slot.innerHTML = `<span>${i + 1}</span>`;
    slot.classList.remove('current');
  });
}

// i번째 슬롯에 찍은 사진 넣기
function fillSlot(i, canvas) {
  const img = document.createElement('img');
  img.src = canvas.toDataURL('image/jpeg', 0.8);
  slots[i].innerHTML = '';
  slots[i].appendChild(img);
}

async function shootFour() {
  isShooting = true;
  shootBtn.disabled = true;
  backBtn.disabled = true;
  photos = [];
  resetSlots();
  result.classList.add('hidden');
  resultHint.classList.remove('hidden');

  for (let i = 0; i < SHOT_COUNT; i++) {
    shootBtn.textContent = `촬영 중... (${i + 1}/${SHOT_COUNT})`;
    shotNo.textContent = i + 1;
    slots[i].classList.add('current');

    await countdown();
    const shot = capture();
    flash();
    photos.push(shot);
    fillSlot(i, shot);
    slots[i].classList.remove('current');

    await sleep(600);
  }

  shotNo.textContent = '';
  await showResult();
  isShooting = false;
  shootBtn.disabled = false;
  backBtn.disabled = false;
  shootBtn.textContent = '🔄 다시 찍기';
}

// =====================================================
//  그림 도구
// =====================================================

// 같은 seed면 항상 같은 순서로 나오는 "가짜 랜덤"
// → 필터를 바꿔도 종이 질감·테두리 모양이 그대로예요
function makeRandom(seed) {
  return function () {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// 사진을 칸에 꽉 차게, 가운데 기준으로 잘라서 그리기
function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// 픽셀을 하나하나 바꾸는 필터
function applyFilter(ctx, x, y, w, h, filter) {
  if (filter === 'color') return;
  const image = ctx.getImageData(x, y, w, h);
  const d = image.data;   // [R, G, B, A, R, G, B, A, ...]

  for (let i = 0; i < d.length; i += 4) {
    let gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    gray = (gray - 128) * 1.15 + 128;

    if (filter === 'bw') {
      d[i] = d[i + 1] = d[i + 2] = gray;
    } else if (filter === 'vintage') {
      d[i] = gray + 30;
      d[i + 1] = gray + 12;
      d[i + 2] = gray - 18;
    }
  }
  ctx.putImageData(image, x, y);
}

// 원본 사진 → 정해진 크기로 자르고 필터까지 입힌 새 canvas
function getFilteredPhoto(photo, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawCover(ctx, photo, 0, 0, w, h);
  applyFilter(ctx, 0, 0, w, h, currentFilter);
  return c;
}

// 배치에 따라 사진 4장의 자리(x, y, w, h) 계산하기
//  grid: 2×2 / line: 세로 일자 1×4
function photoSlots(layout, x, y, w, h, gap) {
  const rects = [];
  for (let i = 0; i < SHOT_COUNT; i++) {
    if (layout === 'grid') {
      const pw = (w - gap) / 2;
      const ph = (h - gap) / 2;
      rects.push({ x: x + (i % 2) * (pw + gap), y: y + Math.floor(i / 2) * (ph + gap), w: pw, h: ph });
    } else {
      const ph = (h - gap * (SHOT_COUNT - 1)) / SHOT_COUNT;
      rects.push({ x, y: y + i * (ph + gap), w, h: ph });
    }
  }
  // 픽셀 단위로 반올림 (getImageData가 정수를 좋아해요)
  return rects.map(r => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) }));
}

// 계산한 자리에 사진 붙이기
function drawPhotos(ctx, imgs, rects) {
  imgs.forEach((photo, i) => {
    const r = rects[i];
    ctx.drawImage(getFilteredPhoto(photo, r.w, r.h), r.x, r.y);
  });
}

// 배치에 따른 캔버스 크기 + 크기 배율(s)
//  2×2는 1200×1680, 일자는 720×2160 → 글씨·여백은 s를 곱해서 맞춰요
function makeCanvas(layout) {
  const canvas = document.createElement('canvas');
  canvas.width = layout === 'grid' ? 1200 : 720;
  canvas.height = layout === 'grid' ? 1680 : 2160;
  return { canvas, ctx: canvas.getContext('2d'), W: canvas.width, H: canvas.height, s: canvas.width / 1200 };
}

// 종이 질감: 아주 작은 점을 흩뿌리기
function addGrain(ctx, w, h, rand, count, light) {
  for (let i = 0; i < count; i++) {
    const v = light ? 255 : rand() < 0.5 ? 120 : 60;
    ctx.fillStyle = `rgba(${v}, ${v - 20}, ${v - 40}, ${0.03 + rand() * 0.06})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
}

// 글씨 뒤에 종이색 테두리를 두르고 채우기 (겹친 글씨가 또렷해짐)
function outlinedText(ctx, text, x, y, outline, width) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = width;
  ctx.strokeText(text, x, y);
  ctx.restore();
  ctx.fillText(text, x, y);
}

// 정해진 너비를 넘지 않도록 글씨 크기 줄이기
function fitFont(ctx, text, family, size, maxWidth) {
  ctx.font = `${size}px ${family}`;
  const w = ctx.measureText(text).width;
  if (w > maxWidth) {
    size = Math.floor(size * (maxWidth / w));
    ctx.font = `${size}px ${family}`;
  }
  return size;
}

function todayText() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}.${mm}.${dd}`;
}

function yearText() {
  const y = new Date().getFullYear();
  return `${y} → ${y + 1}`;
}

// =====================================================
//  프레임 1·2: MERRY 카드 (큰 MERRY + 필기체 Christmas)
// =====================================================
function drawMerryCard(imgs, layout, color) {
  const { canvas, ctx, W, H, s } = makeCanvas(layout);
  const rand = makeRandom(1225);

  // 크림색 종이
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(0, 0, W, H);
  addGrain(ctx, W, H, rand, 14000, false);

  // 큰 MERRY
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  fitFont(ctx, 'MERRY', '"Anton", Impact, sans-serif', 420 * s, W - 160 * s);
  ctx.fillText('MERRY', W / 2, 450 * s);

  // 그 위에 겹치는 Christmas
  ctx.font = `${250 * s}px "Great Vibes", cursive`;
  outlinedText(ctx, 'Christmas', W / 2 + 20 * s, 545 * s, COLORS.cream, 16 * s);

  // 사진 4장 (헤더 아래 ~ 아래 글씨 위)
  const top = 620 * s;
  const bottom = H - 160 * s;
  drawPhotos(ctx, imgs, photoSlots(layout, 80 * s, top, W - 160 * s, bottom - top, 40 * s));

  // 아래 작은 글씨 (왼쪽 / 가운데 / 오른쪽)
  ctx.font = `${Math.max(14, 25 * s)}px Arial, sans-serif`;
  ctx.fillStyle = color;
  const y1 = H - 88 * s;
  const y2 = H - 54 * s;
  ctx.textAlign = 'left';
  ctx.fillText('Wishing you a year filled with joy,', 80 * s, y1);
  ctx.fillText('laughter, and possibilities!', 80 * s, y2);
  ctx.textAlign = 'center';
  ctx.fillText(yearText(), W / 2 + 70 * s, y2);
  ctx.textAlign = 'right';
  ctx.fillText(todayText(), W - 80 * s, y1);
  ctx.fillText('from me with love', W - 80 * s, y2);

  return canvas;
}

// =====================================================
//  프레임 3·4: 줄무늬 카드 (둥근 크림 박스 + 필기체 두 줄)
// =====================================================
function drawStripeCard(imgs, layout, opt) {
  const { canvas, ctx, W, H, s } = makeCanvas(layout);
  const rand = makeRandom(2512);

  // 세로 줄무늬 바탕
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = opt.stripe;
  for (let x = 0; x < W; x += 128 * s) {
    ctx.fillRect(x, 0, 64 * s, H);
  }

  // 둥근 크림 박스
  ctx.beginPath();
  ctx.roundRect(90 * s, 170 * s, W - 180 * s, H - 300 * s, 50 * s);
  ctx.fillStyle = COLORS.cream;
  ctx.fill();
  ctx.lineWidth = 8 * s;
  ctx.strokeStyle = opt.line;
  ctx.stroke();

  addGrain(ctx, W, H, rand, 14000, false);

  // 위쪽 필기체 (박스 테두리에 걸치게 기울여서)
  ctx.save();
  ctx.translate(150 * s, 250 * s);
  ctx.rotate((-7 * Math.PI) / 180);
  ctx.textAlign = 'left';
  ctx.fillStyle = opt.titleColor;
  fitFont(ctx, opt.title, '"Great Vibes", cursive', 180 * s, W - 300 * s);
  outlinedText(ctx, opt.title, 0, 0, COLORS.cream, 14 * s);
  ctx.restore();

  // 사진 4장
  const top = 340 * s;
  const bottom = H - 500 * s;
  drawPhotos(ctx, imgs, photoSlots(layout, 130 * s, top, W - 260 * s, bottom - top, 40 * s));

  // 가운데 메시지 (두 줄) + 날짜
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.green;
  ctx.font = `${Math.max(16, 28 * s)}px Arial, sans-serif`;
  opt.message.forEach((line, i) => ctx.fillText(line, W / 2, H - 425 * s + i * 40 * s));
  ctx.font = `${Math.max(13, 22 * s)}px Arial, sans-serif`;
  ctx.fillText(todayText(), W / 2, H - 325 * s);

  // 아래쪽 필기체 (박스 오른쪽 아래에 걸치게)
  ctx.save();
  ctx.translate(W - 110 * s, H - 135 * s);
  ctx.rotate((-5 * Math.PI) / 180);
  ctx.textAlign = 'right';
  ctx.fillStyle = opt.bottomColor;
  fitFont(ctx, opt.bottom, '"Great Vibes", cursive', 150 * s, W - 340 * s);   // 너무 길면 줄이기
  outlinedText(ctx, opt.bottom, 0, 0, COLORS.cream, 14 * s);
  ctx.restore();

  return canvas;
}

// =====================================================
//  프레임 5: 스크랩북 (검은 필름 + 찢어진 흰 테두리)
// =====================================================
function drawDeckle(ctx, w, h, rand) {
  const step = 14;
  const jag = 6;
  const x0 = -w / 2;
  const y0 = -h / 2;
  const wobble = () => (rand() - 0.5) * jag * 2;

  const pts = [];
  for (let x = 0; x <= w; x += step) pts.push([x0 + x, y0 + wobble()]);
  for (let y = step; y <= h; y += step) pts.push([x0 + w + wobble(), y0 + y]);
  for (let x = w - step; x >= 0; x -= step) pts.push([x0 + x, y0 + h + wobble()]);
  for (let y = h - step; y > 0; y -= step) pts.push([x0 + wobble(), y0 + y]);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fbfaf6';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(p => ctx.lineTo(p[0], p[1]));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawScrapbook(imgs, layout) {
  const { canvas, ctx, W, H, s } = makeCanvas(layout);
  const rand = makeRandom(20261225);
  const BORDER = 22 * s;
  const tilts = [-2.2, 1.8, 1.6, -2];

  // 검은 필름 배경 + 거친 입자
  ctx.fillStyle = '#121212';
  ctx.fillRect(0, 0, W, H);
  addGrain(ctx, W, H, rand, 9000, true);

  // 사진 자리: 왼쪽 여백 ~ 오른쪽 세로 문구 칸 앞까지
  const left = 70 * s;
  const top = 270 * s;
  const areaW = W - left - 180 * s;
  const areaH = H - top - 220 * s;
  const rects = photoSlots(layout, left, top, areaW, areaH, (layout === "grid" ? 70 : 110) * s);   // 일자는 기울어진 테두리끼리 안 닿게 더 넓게

  // 흰 테두리 → 사진 순서로, 살짝씩 기울여서
  imgs.forEach((photo, i) => {
    const r = rects[i];
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.rotate((tilts[i] * Math.PI) / 180);
    drawDeckle(ctx, r.w + BORDER * 2, r.h + BORDER * 2, rand);
    ctx.drawImage(getFilteredPhoto(photo, r.w, r.h), -r.w / 2, -r.h / 2);
    ctx.restore();
  });

  // 눈송이
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.6 + rand() * 0.4;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, (2 + rand() * 5) * Math.max(s, 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 빨간 손글씨 제목
  ctx.save();
  ctx.translate(W / 2 - 60 * s, 175 * s);
  ctx.rotate((-4 * Math.PI) / 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d4202c';
  ctx.font = `700 ${140 * s}px "Caveat", cursive`;
  ctx.fillText('Merry Christmas', 0, 0);
  ctx.restore();

  // 오른쪽 세로 문구 (사진 영역의 가운데 높이)
  ctx.save();
  ctx.translate(W - 74 * s, top + areaH / 2);
  ctx.rotate(Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f6f2ea';
  ctx.font = `${100 * s}px "Anton", Impact, sans-serif`;
  ctx.letterSpacing = `${6 * s}px`;
  ctx.fillText('WINTER MEMORIES', 0, 0);
  ctx.letterSpacing = '0px';
  ctx.restore();

  // 아래 타자기 글씨
  ctx.fillStyle = '#f6f2ea';
  ctx.font = `${Math.max(16, 30 * s)}px "Special Elite", "Courier New", monospace`;
  ctx.textAlign = 'left';
  ctx.fillText('Cuddle up, stay warm & make memories.', left, H - 75 * s);
  ctx.textAlign = 'right';
  ctx.fillText(todayText(), W - 70 * s, H - 75 * s);

  return canvas;
}

// =====================================================
//  프레임 목록: 이름 → 그리는 함수 (사진들, 배치)
// =====================================================
const FRAMES = {
  merryGreen: (imgs, layout) => drawMerryCard(imgs, layout, COLORS.green),
  merryRed: (imgs, layout) => drawMerryCard(imgs, layout, COLORS.red),
  stripeSage: (imgs, layout) => drawStripeCard(imgs, layout, {
    stripe: COLORS.sage,
    line: '#b5b89a',
    title: 'Merry Christmas',
    titleColor: COLORS.green,
    bottom: '& Happy New Year',
    bottomColor: COLORS.red,
    message: ['Wishing you a soft landing into the new year', '— full of warmth, light, and hope.'],
  }),
  stripePink: (imgs, layout) => drawStripeCard(imgs, layout, {
    stripe: COLORS.pink,
    line: '#e7a39a',
    title: 'Happy Holidays',
    titleColor: COLORS.red,
    bottom: 'Merry & Bright',
    bottomColor: COLORS.green,
    message: ['Wishing you a peaceful Christmas', 'and a hopeful New Year!'],
  }),
  scrap: (imgs, layout) => drawScrapbook(imgs, layout),
};

// 웹폰트가 받아진 뒤에 그려야 글씨체가 제대로 나와요
function loadFonts() {
  return Promise.all([
    '420px "Anton"',
    '250px "Great Vibes"',
    '700 140px "Caveat"',
    '30px "Special Elite"',
  ].map(font => document.fonts.load(font)));
}

// 아직 사진이 없을 때 미리보기에 쓸 회색 사진
function placeholderPhoto() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 480;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9a948c';
  ctx.fillRect(0, 0, 640, 480);
  ctx.fillStyle = '#c9c3ba';          // 사람 모양 실루엣
  ctx.beginPath();
  ctx.arc(320, 200, 80, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(320, 470, 170, 150, 0, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

// 프레임 버튼에 실제 프레임 모양으로 작은 미리보기 그리기
async function drawFramePreviews() {
  await loadFonts();
  const sample = Array(SHOT_COUNT).fill(placeholderPhoto());
  layoutButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    currentLayout = btn.dataset.layout;
    setActive(layoutButtons, btn);
    framesBox.classList.toggle('line', currentLayout === 'line');   // 미리보기 모양 바꾸기
    drawFramePreviews();   // 프레임 미리보기도 새 배치로 다시 그리기
    refreshResult();
  });
});

frameButtons.forEach(btn => {
    const full = FRAMES[btn.dataset.frame](sample, currentLayout);
    const small = document.createElement('canvas');   // 작게 줄여서 저장
    small.width = 200;
    small.height = Math.round(200 * full.height / full.width);
    small.getContext('2d').drawImage(full, 0, 0, small.width, small.height);
    btn.querySelector('img').src = small.toDataURL('image/jpeg', 0.85);
  });
}

// =====================================================
//  결과 만들기
// =====================================================
function canvasToFile(canvas, name) {
  return new Promise(resolve => {
    canvas.toBlob(blob => {
      resolve(new File([blob], name, {type: 'image/png'}));
    }, 'image/png');
  });
}
async function showResult() {
  await loadFonts();
  const canvas = FRAMES[currentFrame](photos, currentLayout);
  const url = canvas.toDataURL('image/png');

  resultImg.src = url;
  downloadBtn.href = url;
  downloadBtn.download = `christmas-${currentFrame}-${currentLayout}-${Date.now()}.png`;
  result.classList.remove('hidden');
  resultHint.classList.add('hidden');

  shareFile = await canvasToFile(canvas, downloadBtn.download);
  const canShare = navigator.canShare && navigator.canShare({ files: [shareFile]});
  shareBtn.classList.toggle('hidden', !canShare);
}

// =====================================================
//  옵션 버튼
// =====================================================
function setActive(buttons, selected) {
  buttons.forEach(b => b.classList.toggle('active', b === selected));
}

function refreshResult() {
  if (photos.length === SHOT_COUNT && !isShooting) showResult();
}

frameButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    currentFrame = btn.dataset.frame;
    setActive(frameButtons, btn);
    refreshResult();
  });
});

filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    setActive(filterButtons, btn);
    document.body.dataset.filter = currentFilter;   // 카메라 화면에도 필터 미리보기
    refreshResult();
  });
});

// =====================================================
//  니트 배경
// =====================================================

// 11×11 무늬 그림 (X = 흰 실)
const SNOWFLAKE = [
  '.....X.....',
  '..X..X..X..',
  '...X.X.X...',
  'X...XXX...X',
  '.X..XXX..X.',
  'XXXXX.XXXXX',
  '.X..XXX..X.',
  'X...XXX...X',
  '...X.X.X...',
  '..X..X..X..',
  '.....X.....',
];

const TREE = [
  '.....X.....',
  '....XXX....',
  '...XXXXX...',
  '....XXX....',
  '...XXXXX...',
  '..XXXXXXX..',
  '....XXX....',
  '..XXXXXXX..',
  '.XXXXXXXXX.',
  'XXXXXXXXXXX',
  '.....X.....',
];

// (r행, c열) 한 코의 색. 32행마다 반복:
//  0~2행 초록 띠 / 4~14행 눈꽃 / 16~18행 초록 띠 / 20~30행 트리
function knitColorKey(r, c) {
  const row = r % 32;

  if (row <= 2 || (row >= 16 && row <= 18)) {
    if ((row === 1 || row === 17) && c % 2 === 0) return 'accent';
    return 'band';
  }
  if (row >= 4 && row <= 14) {
    const col = c % 14;
    return col < 11 && SNOWFLAKE[row - 4][col] === 'X' ? 'accent' : 'base';
  }
  if (row >= 20 && row <= 30) {
    const col = (c + 7) % 14;
    return col < 11 && TREE[row - 20][col] === 'X' ? 'accent' : 'base';
  }
  return 'base';
}

// 한 코 = 비스듬한 타원 두 개가 V자로 모인 모양
function drawStitch(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x + s * 0.3, y + s * 0.5, s * 0.24, s * 0.5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + s * 0.7, y + s * 0.5, s * 0.24, s * 0.5, 0.45, 0, Math.PI * 2);
  ctx.fill();
}

// 니트 타일 만들기 (plain이 true면 무늬 없이 빨간 실만)
function makeKnitTile(plain) {
  const s = 28;                   // 2배로 크게 그리고 절반 크기로 보여서 선명하게
  const cols = 14;                // 무늬 반복 폭
  const rows = plain ? 8 : 32;    // 무늬 반복 높이
  const c = document.createElement('canvas');
  c.width = cols * s;
  c.height = rows * s;
  const ctx = c.getContext('2d');

  ctx.fillStyle = KNIT.shade;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const key = plain ? 'base' : knitColorKey(r, col);
      drawStitch(ctx, col * s, r * s, s, KNIT[key]);
    }
  }
  return { url: c.toDataURL(), w: c.width / 2, h: c.height / 2 };
}

// =====================================================
//  눈 내리는 효과
// =====================================================
const snowCtx = snowCanvas.getContext('2d');
const FLAKE_COUNT = 120;
let flakes = [];

function resizeSnow() {
  snowCanvas.width = window.innerWidth;
  snowCanvas.height = window.innerHeight;
}

function makeFlake(startAnywhere) {
  return {
    x: Math.random() * snowCanvas.width,
    y: startAnywhere ? Math.random() * snowCanvas.height : -10,
    r: 1 + Math.random() * 3,
    speed: 0.4 + Math.random() * 1.2,
    sway: Math.random() * Math.PI * 2,
    alpha: 0.5 + Math.random() * 0.5,
  };
}

function drawSnow() {
  snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
  snowCtx.fillStyle = '#ffffff';
  for (const f of flakes) {
    f.y += f.speed;
    f.sway += 0.01;
    f.x += Math.sin(f.sway) * 0.5;
    if (f.y > snowCanvas.height + 10) Object.assign(f, makeFlake(false));

    snowCtx.globalAlpha = f.alpha;
    snowCtx.beginPath();
    snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    snowCtx.fill();
  }
  snowCtx.globalAlpha = 1;
  requestAnimationFrame(drawSnow);
}

function startSnow() {
  resizeSnow();
  flakes = Array.from({ length: FLAKE_COUNT }, () => makeFlake(true));
  window.addEventListener('resize', resizeSnow);
  requestAnimationFrame(drawSnow);
}

//공유 버튼 → 폰의 공유창 띄우기(카톡, 인스타그램 등 선택)
async function shareResult() {
  if (!shareFile) return;
  try{
    await navigator.share({ files:  [shareFile]});
  } catch (err) {
    //사용자가 공유창을 닫으면 AbortError → 무시
    if(err.name != 'AbortError') {
      alert('공유하지 못했어요: ' + err.name);
    }
  }
}

// =====================================================
//  시작
// =====================================================
curtain.addEventListener('click', enterBooth);
backBtn.addEventListener('click', leaveBooth);
shootBtn.addEventListener('click', shootFour);
retryBtn.addEventListener('click', startCamera);
shareBtn.addEventListener('click', shareResult);

entryBg = makeKnitTile(false);
shootBg = makeKnitTile(true);
document.body.dataset.filter = currentFilter;
showScreen('entry');
startSnow();
drawFramePreviews();