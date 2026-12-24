'use strict';
const field = id => document.getElementById(id);
const controls = ['titleText','quote','sourceText','signature','handle','font','size'];
const settings = {
  format:'portrait', focusX:'50', focusY:'0', zoom:'100', blend:'19', fitMode:'auto', composition:'paper'
};
const formats = {
  portrait:[1080,1350], wide:[1840,855], pin:[1000,1500], square:[1080,1080]
};
const canvas = field('preview');
const ctx = canvas.getContext('2d');
const layer = document.createElement('canvas');
layer.width = canvas.width;
layer.height = canvas.height;
const paint = layer.getContext('2d');
const awbahMark = new Image();
awbahMark.addEventListener('load', draw);
awbahMark.src = 'brand/awbah-logo-green-large.png';
const awbahWhiteMark = new Image();
awbahWhiteMark.addEventListener('load', draw);
awbahWhiteMark.src = 'brand/awbah-logo-white-large.png';
let art = null;
let artData = '';
let fits = true;
let loadVersion = 0;
let cropFrame = null;

function minimumPanZoom(frame, axis, currentZoom) {
  const cover = Math.max(frame.width / frame.imageWidth, frame.height / frame.imageHeight);
  const imageSpan = axis === 'focusX' ? frame.imageWidth : frame.imageHeight;
  const frameSpan = axis === 'focusX' ? frame.width : frame.height;
  const currentSpan = imageSpan * cover * currentZoom / 100;
  if (currentSpan - frameSpan >= frameSpan * 0.04) return currentZoom;
  return Math.ceil(frameSpan * 1.14 / (imageSpan * cover) * 100);
}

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
  const format = field('format').value;
  const [width, height] = formats[format];
  const wide = format === 'wide';
  const overlay = Boolean(art) && field('composition').value === 'overlay';
  const unit = wide ? height / 850 : width / 1080;
  const W = width / unit;
  const H = height / unit;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = layer.width = width;
    canvas.height = layer.height = height;
  }
  ctx.setTransform(unit, 0, 0, unit, 0, 0);
  paint.setTransform(unit, 0, 0, unit, 0, 0);
  ctx.fillStyle = '#fbf3e2';
  ctx.fillRect(0, 0, W, H);
  const body = field('quote').value;
  const title = field('titleText').value;
  const source = field('sourceText').value;
  const signature = field('signature').value;
  const handle = field('handle').value;
  const font = field('font').value;
  const maxWidth = wide ? W * .54 : 900;
  const footer = signature && handle ? 114 : signature ? 97 : handle ? 76 : 43;
  const bodyBottom = H - footer - (source ? 46 : 12);
  const preferredSize = Number(field('size').value);
  const minSize = field('fitMode').value === 'auto' ? Math.min(preferredSize, 30) : preferredSize;
  let size = preferredSize;
  let lines, titleLines, lineHeight, titleStep, textHeight;
  const earliestTop = wide ? 112 : H * .38;

  while (true) {
    lineHeight = Math.round(size * 1.43);
    titleStep = Math.round(Math.max(33, size * 1.32) * 1.22);
    ctx.font = 'bold ' + Math.max(33, size * 1.32) + 'px ' + font;
    titleLines = title ? linesFor(title, maxWidth) : [];
    ctx.font = size + 'px ' + font;
    lines = body ? linesFor(body, maxWidth) : [];
    textHeight = titleLines.length * titleStep + (title && body ? 12 : 0) +
      Math.max(0, lines.length - 1) * lineHeight;
    if (earliestTop + textHeight <= bodyBottom || size <= minSize) break;
    size -= 1;
  }

  const textTop = Math.max(earliestTop, wide && !overlay
    ? (earliestTop + bodyBottom - textHeight) / 2
    : bodyBottom - textHeight);
  fits = textTop + textHeight <= bodyBottom;
  const photoW = overlay ? W : wide ? Math.round(W * .46) : W - 60;
  const firstLineSize = title ? Math.max(33, size * 1.32) : size;
  const photoH = overlay ? H : wide ? H - 62 : textTop - 24 - firstLineSize + 8;
  const photoY = overlay ? 0 : 24;
  const photoX = overlay ? 0 : 30;
  const fadeLength = Number(field('blend').value) / 100 * (wide ? photoW : photoH);

  if (art) {
    cropFrame = {width: photoW, height: photoH, imageWidth: art.naturalWidth, imageHeight: art.naturalHeight};
    paint.clearRect(0, 0, W, H);
    const scale = Math.max(photoW / art.naturalWidth, photoH / art.naturalHeight) *
      Number(field('zoom').value) / 100;
    const imageW = art.naturalWidth * scale;
    const imageH = art.naturalHeight * scale;
    const x = photoX - (imageW - photoW) * Number(field('focusX').value) / 100;
    const y = photoY - (imageH - photoH) * Number(field('focusY').value) / 100;
    paint.save();
    paint.beginPath();
    paint.rect(photoX, photoY, photoW, photoH);
    paint.clip();
    paint.drawImage(art, x, y, imageW, imageH);
    paint.globalCompositeOperation = overlay ? 'source-over' : 'destination-in';
    const fade = wide
      ? paint.createLinearGradient(photoX + photoW - fadeLength, 0, photoX + photoW, 0)
      : paint.createLinearGradient(0, photoY + photoH - fadeLength, 0, photoY + photoH);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    if (overlay) {
      const blend = Number(field('blend').value) / 100;
      const edge = wide ? W - 65 - maxWidth : textTop;
      const solid = Math.max(1, edge - 62);
      const start = Math.max(0, solid - (wide ? W : H) * blend);
      const shade = wide
        ? paint.createLinearGradient(start, 0, solid, 0)
        : paint.createLinearGradient(0, start, 0, solid);
      shade.addColorStop(0, 'rgba(19,17,18,0)');
      shade.addColorStop(1, 'rgba(19,17,18,.82)');
      paint.fillStyle = shade;
    } else {
      paint.fillStyle = fade;
    }
    paint.fillRect(photoX, photoY, photoW, photoH);
    paint.restore();
    ctx.drawImage(layer, 0, 0, W, H);
  } else {
    cropFrame = null;
    ctx.fillStyle = '#eee4d2';
    ctx.fillRect(photoX, photoY, wide ? W * .43 : photoW, wide ? photoH : textTop - 35);
  }

  const right = wide ? W - 65 : W - 80;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = overlay ? '#fff1cf' : '#21483c';
  ctx.font = 'bold ' + Math.max(33, size * 1.32) + 'px ' + font;
  let y = textTop;
  for (const line of titleLines) {
    if (y <= bodyBottom) ctx.fillText(line, right, y, maxWidth);
    y += titleStep;
  }
  if (title && body) y += 12;
  ctx.font = size + 'px ' + font;
  ctx.fillStyle = overlay ? '#fff9ef' : '#25201b';
  for (const line of lines) {
    if (y <= bodyBottom) ctx.fillText(line, right, y, maxWidth);
    y += lineHeight;
  }
  if (fits && source) {
    ctx.font = '27px serif';
    ctx.fillText(source, right, textTop + textHeight + 42, maxWidth);
  }
  const brandX = wide ? right - maxWidth / 2 : W / 2;
  const signatureY = H - (handle ? 70 : 37);
  ctx.textAlign = 'center';
  ctx.fillStyle = overlay ? '#fff1cf' : '#21483c';
  ctx.font = 'bold 31px serif';
  if (signature.trim() === 'أوبة' && awbahMark.naturalWidth) {
    const markHeight = 54;
    const markWidth = markHeight * awbahMark.naturalWidth / awbahMark.naturalHeight;
    const mark = overlay && awbahWhiteMark.naturalWidth ? awbahWhiteMark : awbahMark;
    ctx.drawImage(mark, brandX - markWidth / 2, signatureY - 46, markWidth, markHeight);
  } else {
    ctx.fillText(signature, brandX, signatureY, maxWidth);
  }
  ctx.direction = 'ltr';
  ctx.font = '24px sans-serif';
  ctx.fillText(handle, brandX, H - 34, maxWidth);
  field('png').disabled = !fits || !art;
  field('status').textContent = fits
    ? (size < preferredSize ? 'تم ضبط حجم النص ليلائم المساحة.' : '')
    : 'المقتطف أطول من المساحة المتاحة. اختصره أو جرّب مقاسًا أطول.';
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

field('editor').addEventListener('input', event => {
  const axis = event.target.id;
  if (cropFrame && (axis === 'focusX' || axis === 'focusY')) {
    const zoom = field('zoom');
    const needed = minimumPanZoom(cropFrame, axis, Number(zoom.value));
    if (needed > Number(zoom.value)) {
      zoom.value = String(Math.min(needed, Number(zoom.max)));
      field('cropHint').textContent = 'تكبير الصورة الآن ' + zoom.value + '٪ لإتاحة الحركة داخل الكادر.';
    }
  } else if (axis === 'zoom' || axis === 'format' || axis === 'art') {
    field('cropHint').textContent = 'عند ضيق مساحة القص، يتحرّك الكادر بعد تكبير بسيط للصورة.';
  }
  draw();
});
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
  const values = Object.fromEntries([...controls, ...Object.keys(settings)].map(id => [id, field(id).value]));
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
    for (const [id, fallback] of Object.entries(settings)) {
      field(id).value = project.values[id] ?? fallback;
      if (!field(id).value) field(id).value = fallback;
    }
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
