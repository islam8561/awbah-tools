'use strict';
const field = id => document.getElementById(id);
const controls = ['titleText','quote','sourceText','signature','handle','font','size'];
const canvas = field('preview');
const ctx = canvas.getContext('2d');
const layer = document.createElement('canvas');
layer.width = canvas.width;
layer.height = canvas.height;
const paint = layer.getContext('2d');
const awbahMark = new Image();
awbahMark.addEventListener('load', draw);
awbahMark.src = 'brand/awbah-logo-green-large.png';
let art = null;
let artData = '';
let fits = true;
let loadVersion = 0;

function linesFor(text, width) {
  return text.split('\n').flatMap(paragraph => {
    const lines = [];
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = line ? line + ' ' + word : word;
      if (line && ctx.measureText(candidate).width > width) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    return [...lines, line];
  });
}

function draw() {
  ctx.fillStyle = '#fbf3e2';
  ctx.fillRect(0, 0, 1080, 1350);
  if (art) {
    paint.clearRect(0, 0, 1080, 1350);
    const scale = Math.max(1020 / art.naturalWidth, 760 / art.naturalHeight);
    paint.save();
    paint.beginPath();
    paint.rect(30, 24, 1020, 875);
    paint.clip();
    paint.drawImage(art, 540 - art.naturalWidth * scale / 2, 24,
      art.naturalWidth * scale, art.naturalHeight * scale);
    paint.globalCompositeOperation = 'destination-in';
    const fade = paint.createLinearGradient(0, 720, 12, 918);
    fade.addColorStop(0, 'black');
    fade.addColorStop(0.73, 'transparent');
    fade.addColorStop(1, 'transparent');
    paint.fillStyle = fade;
    paint.fillRect(0, 0, 1080, 1350);
    paint.restore();
    ctx.drawImage(layer, 0, 0);
  } else {
    ctx.fillStyle = '#eee4d2';
    ctx.fillRect(30, 24, 1020, 730);
  }
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#21483c';
  ctx.font = 'bold 58px ' + field('font').value;
  ctx.fillText(field('titleText').value, 1000, 848, 935);
  const size = Number(field('size').value);
  ctx.font = size + 'px ' + field('font').value;
  ctx.fillStyle = '#25201b';
  const lines = linesFor(field('quote').value, 885);
  const lineHeight = Math.round(size * 1.4);
  const end = 910 + (lines.length - 1) * lineHeight;
  fits = end <= (field('sourceText').value ? 1160 : 1220);
  for (const [index, line] of lines.entries()) {
    const y = 910 + index * lineHeight;
    if (y <= 1220) ctx.fillText(line, 1000, y, 885);
  }
  ctx.font = '28px serif';
  if (fits) ctx.fillText(field('sourceText').value, 1000, end + 46, 900);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#21483c';
  ctx.font = 'bold 31px serif';
  if (field('signature').value.trim() === 'أوبة' && awbahMark.naturalWidth) {
    const height = 57;
    const width = height * awbahMark.naturalWidth / awbahMark.naturalHeight;
    ctx.drawImage(awbahMark, 540 - width / 2, 1234, width, height);
  } else {
    ctx.fillText(field('signature').value, 540, 1280, 940);
  }
  ctx.direction = 'ltr';
  ctx.font = '24px sans-serif';
  ctx.fillText(field('handle').value, 540, 1314, 940);
  field('png').disabled = !fits || !art;
  field('status').textContent = fits ? '' : 'النص أطول من المساحة المتاحة. قلّل حجم الخط أو اختصر النص.';
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function decodeArt(data) {
  if (!/^data:image\/(?:png|jpeg|webp|gif|avif|bmp);base64,/i.test(data)) {
    throw new Error('صيغة الصورة غير مدعومة.');
  }
  const image = new Image();
  image.src = data;
  await image.decode();
  return image;
}

field('editor').addEventListener('input', draw);
field('preset').addEventListener('change', () => {
  const [signature, handle] = field('preset').value.split('|');
  field('signature').value = signature;
  field('handle').value = handle;
  draw();
});

field('art').addEventListener('change', () => {
  const file = field('art').files[0];
  if (!file) return;
  const version = ++loadVersion;
  const reader = new FileReader();
  reader.onerror = () => { field('status').textContent = 'تعذّرت قراءة الصورة.'; };
  reader.onload = async () => {
    try {
      const image = await decodeArt(reader.result);
      if (version !== loadVersion) return;
      art = image;
      artData = reader.result;
      draw();
    } catch {
      if (version === loadVersion) field('status').textContent = 'تعذّر فتح الصورة. جرّب PNG أو JPEG أو WebP.';
    }
  };
  reader.readAsDataURL(file);
});

field('save').onclick = () => {
  const values = Object.fromEntries(controls.map(id => [id, field(id).value]));
  download(new Blob([JSON.stringify({version:1, values, artData})],
    {type:'application/json'}), 'awbah-excerpt.json');
};

field('restore').addEventListener('change', async () => {
  const file = field('restore').files[0];
  if (!file) return;
  const version = ++loadVersion;
  try {
    const project = JSON.parse(await file.text());
    if (project.version !== 1 || typeof project.artData !== 'string' ||
        !controls.every(id => typeof project.values?.[id] === 'string') ||
        !['serif','sans-serif'].includes(project.values.font)) throw new Error();
    const image = project.artData ? await decodeArt(project.artData) : null;
    if (version !== loadVersion) return;
    for (const id of controls) field(id).value = project.values[id];
    const matching = Array.from(field('preset').options).find(option =>
      option.value === field('signature').value + '|' + field('handle').value);
    field('preset').value = matching ? matching.value : '';
    art = image;
    artData = project.artData;
    draw();
  } catch {
    if (version === loadVersion) field('status').textContent = 'ملف التصميم غير صالح.';
  } finally {
    field('restore').value = '';
  }
});

field('png').onclick = () => {
  if (!fits || !art) return;
  canvas.toBlob(blob => {
    if (blob) download(blob, 'awbah-excerpt.png');
  }, 'image/png');
};

draw();
