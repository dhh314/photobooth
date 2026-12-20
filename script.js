// =====================================================
//  크리스마스 포토부스 - 5단계
//  (니트 프레임 + 색상 선택 + 흑백/빈티지 필터 + 부스 화면
//   + 커튼 시작 화면 + 눈 효과 + 카메라 실패 안내)
// =====================================================

// ===== HTML 요소 =====
const video = document.getElementById('camera');
const shootBtn = document.getElementById('shootBtn');
const countdownEl = document.getElementById('countdown');
const thumbs = document.getElementById('thumbs');
const result = document.getElementById('result');
const stripImg = document.getElementById('stripImg');
const downloadBtn = document.getElementById('downloadBtn');
const themeButtons = document.querySelectorAll('[data-theme]');    // 프레임 색 버튼들
const filterButtons = document.querySelectorAll('[data-filter]');  // 필터 버튼들
const curtain = document.getElementById('curtain');
const cameraMsg = document.getElementById('cameraMsg');
const cameraMsgText = document.getElementById('cameraMsgText');
const retryBtn = document.getElementById('retryBtn');
const snowCanvas = document.getElementById('snow');

// ===== 설정값 =====
const SHOT_COUNT = 4;   // 몇 장 찍을지
const COUNT_FROM = 3;   // 몇 초부터 셀지

// 니트 색 조합 (base: 바탕 / shade: 코 사이 그림자 / accent: 무늬 / band: 줄무늬)
const THEMES = {
  red:   { base: '#b3122e', shade: '#6e0a1b', accent: '#f6efe4', band: '#1f5a3a' },
  green: { base: '#1f5a3a', shade: '#0f2f1e', accent: '#f6efe4', band: '#b3122e' },
  cream: { base: '#ece2cf', shade: '#bfb196', accent: '#b3122e', band: '#1f5a3a' },
  navy:  { base: '#1d2a48', shade: '#0d1426', accent: '#f6efe4', band: '#b3122e' },
};

let currentTheme = 'red';   // 지금 선택된 프레임 색
let currentFilter = 'bw';   // 지금 선택된 필터 (color / bw / vintage)
let photos = [];            // 찍은 원본 사진(canvas)들

// =====================================================
//  카메라
// =====================================================
async function startCamera() {
  cameraMsg.classList.add('hidden');
  shootBtn.disabled = true;

  // https나 localhost가 아니면 mediaDevices 자체가 없어요
  if (!navigator.mediaDevices) {
    showCameraMsg('이 주소에서는 카메라를 쓸 수 없어요.\nGo Live(localhost)나 https 주소로 열어주세요.');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = stream;
    shootBtn.disabled = false;               // 카메라가 켜져야 촬영 가능
  } catch (err) {
    showCameraMsg(cameraErrorText(err));
  }
}

// 에러 종류별로 알기 쉬운 안내 문구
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
//  커튼 (시작 화면)
// =====================================================
async function enterBooth() {
  if (curtain.classList.contains('open')) return;   // 이미 열렸으면 무시
  curtain.classList.add('open');                     // CSS 애니메이션으로 커튼이 열림
  await startCamera();                               // 열리는 동안 카메라 권한 요청
}

// =====================================================
//  눈 내리는 효과
// =====================================================
const snowCtx = snowCanvas.getContext('2d');
const FLAKE_COUNT = 120;   // 눈송이 개수
let flakes = [];

function resizeSnow() {
  snowCanvas.width = window.innerWidth;
  snowCanvas.height = window.innerHeight;
}

// 눈송이 하나 만들기 (startAnywhere가 true면 화면 아무 데서나 시작)
function makeFlake(startAnywhere) {
  return {
    x: Math.random() * snowCanvas.width,
    y: startAnywhere ? Math.random() * snowCanvas.height : -10,
    r: 1 + Math.random() * 3,              // 크기
    speed: 0.4 + Math.random() * 1.2,      // 떨어지는 속도
    sway: Math.random() * Math.PI * 2,     // 좌우로 흔들리는 정도
    alpha: 0.5 + Math.random() * 0.5,      // 투명도
  };
}

// 매 프레임(1초에 약 60번) 눈송이를 조금씩 움직여서 다시 그리기
function drawSnow() {
  snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
  snowCtx.fillStyle = '#ffffff';

  for (const f of flakes) {
    f.y += f.speed;
    f.sway += 0.01;
    f.x += Math.sin(f.sway) * 0.5;         // sin으로 살랑살랑 좌우 이동

    if (f.y > snowCanvas.height + 10) {     // 바닥까지 가면 맨 위에서 다시
      Object.assign(f, makeFlake(false));
    }

    snowCtx.globalAlpha = f.alpha;
    snowCtx.beginPath();
    snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    snowCtx.fill();
  }
  snowCtx.globalAlpha = 1;

  requestAnimationFrame(drawSnow);         // 다음 프레임 예약
}

function startSnow() {
  resizeSnow();
  flakes = Array.from({ length: FLAKE_COUNT }, () => makeFlake(true));
  window.addEventListener('resize', resizeSnow);
  requestAnimationFrame(drawSnow);
}

// ms만큼 기다리기
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 3, 2, 1 표시
async function countdown() {
  for (let i = COUNT_FROM; i >= 1; i--) {
    countdownEl.textContent = i;
    await sleep(1000);
  }
  countdownEl.textContent = '';
}

// 찰칵 번쩍
function flash() {
  countdownEl.classList.add('flash');
  setTimeout(() => countdownEl.classList.remove('flash'), 150);
}

// 지금 화면을 canvas에 그려서 돌려주기 (필터는 나중에 네컷 만들 때 적용)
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

// 작은 미리보기 추가
function addThumb(canvas) {
  const img = document.createElement('img');
  img.src = canvas.toDataURL('image/png');
  thumbs.appendChild(img);
}

// =====================================================
//  니트 무늬 그리기
// =====================================================

// (r행, c열) 한 코를 어떤 색으로 뜰지 정하는 규칙. 16행마다 반복돼요.
function knitColorKey(r, c) {
  const row = r % 16;
  const col = c % 8;
  const col2 = (c + 4) % 8;   // 눈꽃은 다이아몬드와 엇갈리게 반 칸 밀기

  // 가로 줄무늬 2줄씩
  if (row === 0 || row === 1 || row === 9 || row === 10) return 'band';

  // 다이아몬드 무늬 (3~7행)
  if (row >= 3 && row <= 7 && Math.abs(col - 4) + Math.abs(row - 5) <= 2) return 'accent';

  // 작은 + 모양 눈꽃 (12~14행)
  if ((row === 13 && Math.abs(col2 - 4) <= 1) || (Math.abs(row - 13) <= 1 && col2 === 4)) return 'accent';

  return 'base';
}

// 한 코 = 비스듬한 타원 두 개가 V자로 모인 모양
function drawStitch(ctx, x, y, s, color) {
  ctx.fillStyle = color;

  ctx.beginPath();   // 왼쪽 다리
  ctx.ellipse(x + s * 0.3, y + s * 0.5, s * 0.24, s * 0.5, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();   // 오른쪽 다리
  ctx.ellipse(x + s * 0.7, y + s * 0.5, s * 0.24, s * 0.5, 0.45, 0, Math.PI * 2);
  ctx.fill();
}

// 영역 전체를 니트로 채우기 (s = 한 코 크기)
function drawKnit(ctx, width, height, theme, s) {
  ctx.fillStyle = theme.shade;               // 코 사이 틈 색
  ctx.fillRect(0, 0, width, height);

  const rows = Math.ceil(height / s);
  const cols = Math.ceil(width / s);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      drawStitch(ctx, c * s, r * s, s, theme[knitColorKey(r, c)]);
    }
  }
}

// 페이지 배경을 선택한 색의 니트로 바꾸기
function applyPageTheme() {
  const s = 28;                              // 2배로 크게 그려서 선명하게
  const tile = document.createElement('canvas');
  tile.width = 16 * s;                       // 무늬가 끊기지 않도록 8의 배수 열
  tile.height = 16 * s;                      // 16행 반복
  drawKnit(tile.getContext('2d'), tile.width, tile.height, THEMES[currentTheme], s);

  document.body.style.backgroundImage = `url(${tile.toDataURL()})`;
  document.body.style.backgroundSize = `${tile.width / 2}px ${tile.height / 2}px`;
}

// =====================================================
//  필터 (픽셀을 하나하나 바꾸는 방식)
// =====================================================
function applyFilter(ctx, x, y, w, h, filter) {
  if (filter === 'color') return;            // 컬러는 그대로

  const image = ctx.getImageData(x, y, w, h);
  const d = image.data;                      // [R, G, B, A, R, G, B, A, ...] 순서

  for (let i = 0; i < d.length; i += 4) {
    // 사람 눈에 맞춘 밝기 계산
    let gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    gray = (gray - 128) * 1.15 + 128;        // 대비를 살짝 올려서 필름 느낌

    if (filter === 'bw') {                   // 흑백
      d[i] = d[i + 1] = d[i + 2] = gray;
    } else if (filter === 'vintage') {       // 누렇게 바랜 세피아톤
      d[i] = gray + 30;
      d[i + 1] = gray + 12;
      d[i + 2] = gray - 18;
    }
    // 0~255 밖의 값은 자동으로 잘려요 (Uint8ClampedArray)
  }
  ctx.putImageData(image, x, y);
}

// =====================================================
//  네컷 합성
// =====================================================

// 사진을 칸에 꽉 차게, 가운데 기준으로 잘라서 그리기
function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// 오늘 날짜 "2026.12.18"
function todayText() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}.${mm}.${dd}`;
}

function makeStrip() {
  const theme = THEMES[currentTheme];

  const PHOTO_W = 600;    // 사진 한 칸 너비
  const PHOTO_H = 450;    // 사진 한 칸 높이 (4:3)
  const GAP = 18;         // 사진 사이 간격
  const PAPER_PAD = 24;   // 종이 안쪽 여백
  const FOOTER = 160;     // 아래 글씨 영역
  const KNIT = 72;        // 바깥 니트 테두리 두께 (무늬가 보이도록 넉넉하게)

  const paperW = PHOTO_W + PAPER_PAD * 2;
  const paperH = PAPER_PAD + (PHOTO_H + GAP) * SHOT_COUNT - GAP + FOOTER;

  const strip = document.createElement('canvas');
  strip.width = paperW + KNIT * 2;
  strip.height = paperH + KNIT * 2;
  const ctx = strip.getContext('2d');

  // 1) 바탕 전체를 니트로
  drawKnit(ctx, strip.width, strip.height, theme, 22);

  // 2) 그 위에 그림자 있는 크림색 종이
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#f6efe4';
  ctx.fillRect(KNIT, KNIT, paperW, paperH);
  ctx.restore();

  // 3) 사진 4장 + 필터
  photos.forEach((photo, i) => {
    const x = KNIT + PAPER_PAD;
    const y = KNIT + PAPER_PAD + i * (PHOTO_H + GAP);
    drawCover(ctx, photo, x, y, PHOTO_W, PHOTO_H);
    applyFilter(ctx, x, y, PHOTO_W, PHOTO_H, currentFilter);
  });

  // 4) 아래 문구 (빈티지 포스터 느낌의 짙은 초록 세리프)
  const cx = strip.width / 2;
  const footerTop = KNIT + paperH - FOOTER;
  ctx.textAlign = 'center';

  ctx.fillStyle = '#1f4a33';
  ctx.font = '700 44px "Playfair Display", serif';
  ctx.letterSpacing = '6px';                 // 자간 (최신 크롬/엣지에서 적용)
  ctx.fillText('MERRY CHRISTMAS', cx, footerTop + 84);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = '#8a7a66';
  ctx.font = '400 22px "Playfair Display", serif';
  ctx.fillText(todayText(), cx, footerTop + 124);

  return strip;
}

// 결과 보여주고 저장 버튼 연결
async function showResult() {
  // 웹폰트가 다 받아진 뒤에 그려야 글씨체가 제대로 나와요
  await document.fonts.load('700 44px "Playfair Display"');

  const url = makeStrip().toDataURL('image/png');
  stripImg.src = url;
  downloadBtn.href = url;
  downloadBtn.download = `christmas-4cut-${Date.now()}.png`;
  result.classList.remove('hidden');
}

// =====================================================
//  촬영 흐름
// =====================================================
async function shootFour() {
  shootBtn.disabled = true;
  photos = [];
  thumbs.innerHTML = '';
  result.classList.add('hidden');

  for (let i = 0; i < SHOT_COUNT; i++) {
    shootBtn.textContent = `촬영 중... (${i + 1}/${SHOT_COUNT})`;
    await countdown();

    const shot = capture();
    flash();
    photos.push(shot);
    addThumb(shot);

    await sleep(600);
  }

  await showResult();
  shootBtn.disabled = false;
  shootBtn.textContent = '🔄 다시 찍기';
}

// =====================================================
//  옵션 버튼
// =====================================================

// 버튼 묶음 중 누른 것만 active 표시
function setActive(buttons, selected) {
  buttons.forEach(b => b.classList.toggle('active', b === selected));
}

themeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    currentTheme = btn.dataset.theme;        // data-theme="red" → 'red'
    setActive(themeButtons, btn);
    applyPageTheme();
    if (photos.length === SHOT_COUNT) showResult();   // 다 찍었으면 바로 다시 만들기
  });
});

filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    setActive(filterButtons, btn);
    document.body.dataset.filter = currentFilter;      // CSS가 카메라 화면에도 필터 적용
    if (photos.length === SHOT_COUNT) showResult();
  });
});

// =====================================================
//  시작
// =====================================================
shootBtn.addEventListener('click', shootFour);
curtain.addEventListener('click', enterBooth);   // 커튼 어디를 눌러도 열림
retryBtn.addEventListener('click', startCamera);

document.body.dataset.filter = currentFilter;
applyPageTheme();
startSnow();
// 카메라는 이제 페이지가 열릴 때가 아니라, 커튼을 열 때 켜져요