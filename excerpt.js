'use strict';
const field = id => document.getElementById(id);
const controls = ['titleText','quote','sourceText','signature','handle','font','size'];
const settings = {
  format:'portrait', focusX:'50', focusY:'0', zoom:'100', blend:'19', fitMode:'auto', composition:'paper', spreadAccent:'', spreadShade:'0', spreadInk:'light',
  spreadTitleSize:'64', spreadTitleX:'100', spreadTitleY:'16', spreadBodyX:'100', spreadBodyY:'66', spreadWidth:'58', signX:'50', signY:'100', extraSign:'off', extraX:'0', extraY:'12'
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

function parseRangeNumber(raw) {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const normalized = raw.trim().replace(/[٠-٩۰-۹]/g, digit => {
    const index = arabicDigits.indexOf(digit);
    return String(index >= 0 ? index : persianDigits.indexOf(digit));
  });
  return /^\d+$/.test(normalized) ? Number(normalized) : null;
}

const rangePairs = [...field('editor').querySelectorAll('input[type=range]')].map(slider => {
  const oldLabel = slider.closest('label');
  const caption = oldLabel.textContent.trim();
  const group = document.createElement('div');
  const label = document.createElement('label');
  label.htmlFor = slider.id;
  label.textContent = caption;
  const number = document.createElement('input');
  number.type = 'text';
  number.inputMode = 'numeric';
  number.value = slider.value;
  number.setAttribute('aria-label', caption + ' — القيمة');
  const row = document.createElement('div');
  row.className = 'range-pair';
  oldLabel.replaceWith(group);
  group.append(label, row);
  row.append(slider, number);

  function update(commit) {
    const typed = parseRangeNumber(number.value);
    const min = Number(slider.min);
    const max = Number(slider.max);
    if (!commit && (typed === null || typed < min || typed > max)) return;
    if (typed !== null) {
      slider.value = String(Math.max(min, Math.min(max, typed)));
      slider.dispatchEvent(new Event('input', {bubbles:true}));
    }
    if (commit) number.value = slider.value;
  }
  number.addEventListener('input', event => {
    event.stopPropagation();
    update(false);
  });
  number.addEventListener('blur', () => update(true));
  number.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      number.blur();
    }
  });
  return {slider,number};
});

let spreadBoxes = [];
let dragBlock = null;
const clampPercent = value => Math.max(0, Math.min(100, Math.round(value)));

function drawSpread(W, H, unit, font, body, title, source, signSpace) {
  const margin = 46;
  const width = (W - 2 * margin) * Number(field('spreadWidth').value) / 100;
  const bottom = H - signSpace - (source ? 44 : 0);
  const accent = field('spreadAccent').value.trim();
  const opacity = Number(field('spreadShade').value) / 100;
  const darkInk = !art || field('spreadInk').value === 'dark';
  const blocks = [
    {id:'spreadTitle', text:title, size:Number(field('spreadTitleSize').value), weight:'bold '},
    {id:'spreadBody', text:body, size:Number(field('size').value), weight:''}
  ];

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  for (const block of blocks) {
    if (!block.text.trim()) continue;
    ctx.font = block.weight + block.size + 'px ' + font;
    const lines = linesFor(block.text, width);
    const step = block.size * 1.46;
    const height = lines.length * step;
    const rangeX = W - 2 * margin - width;
    const rangeY = Math.max(0, bottom - margin - height);
    const x = margin + rangeX * Number(field(block.id + 'X').value) / 100;
    const y = margin + rangeY * Number(field(block.id + 'Y').value) / 100;
    spreadBoxes.push({id:block.id,x,y,width,height,rangeX,rangeY,W,H});
    ctx.save();
    if (art && opacity > 0) {
      const rx = width / 2 + 70;
      const ry = height / 2 + 70;
      ctx.save();
      ctx.translate(x + width / 2, y + height / 2);
      ctx.scale(rx, ry);
      const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      const rgb = darkInk ? '255,250,235' : '17,15,18';
      shade.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
      shade.addColorStop(.55, 'rgba(' + rgb + ',' + opacity * .72 + ')');
      shade.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = shade;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    const ink = darkInk ? '#25201b' : block.id === 'spreadTitle' ? '#fff0cd' : '#fff9ef';
    ctx.fillStyle = ink;
    ctx.shadowColor = darkInk ? 'rgba(255,248,227,.9)' : 'rgba(18,15,17,.94)';
    ctx.shadowBlur = art ? 5 * unit : 0;
    for (const [index, line] of lines.entries()) {
      const top = y + index * step;
      if (top + step > bottom + 1) break;
      ctx.fillText(line, x + width, top, width);
      const word = accent && line.split(' ').find(part => part === accent);
      if (word) {
        const offset = ctx.measureText(line.slice(0, line.indexOf(word))).width;
        const length = ctx.measureText(word).width;
        ctx.fillStyle = '#f6b856';
        ctx.fillRect(x + width - offset - length, top + block.size * 1.17, length, 3);
        ctx.fillStyle = ink;
      }
    }
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';
  if (source) {
    ctx.font = '27px serif';
    ctx.fillStyle = darkInk ? '#25201b' : '#fff9ef';
    ctx.fillText(source, W-margin, bottom + 32, W - 2*margin);
  }

  const [first, second] = spreadBoxes;
  const overlap = first && second && first.x < second.x + second.width &&
    second.x < first.x + first.width && first.y < second.y + second.height &&
    second.y < first.y + first.height;
  return !overlap && spreadBoxes.every(box => box.height <= bottom - margin);
}

function draw() {
  for (const {slider,number} of rangePairs) {
    if (document.activeElement !== number) number.value = slider.value;
  }
  field('extraPosition').hidden = field('extraSign').value !== 'on';
  const format = field('format').value;
  const [width, height] = formats[format];
  const wide = format === 'wide';
  const spread = field('composition').value === 'spread';
  const overlay = Boolean(art) && (spread || field('composition').value === 'overlay');
  field('spreadControls').hidden = !spread;
  canvas.style.touchAction = spread ? 'none' : '';
  canvas.style.cursor = spread ? 'grab' : '';
  spreadBoxes = [];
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
    if (!spread) paint.fillRect(photoX, photoY, photoW, photoH);
    paint.restore();
    ctx.drawImage(layer, 0, 0, W, H);
  } else {
    cropFrame = null;
    ctx.fillStyle = '#eee4d2';
    ctx.fillRect(photoX, photoY, wide ? W * .43 : photoW, wide ? photoH : textTop - 35);
  }

  if (spread) {
    fits = drawSpread(W, H, unit, font, body, title, source, footer);
    if (overlay && (signature || handle)) {
      const shade = ctx.createLinearGradient(0,H-150,0,H);
      shade.addColorStop(0,'transparent');
      shade.addColorStop(1,'rgba(19,17,18,.80)');
      ctx.fillStyle = shade;
      ctx.fillRect(0,H-150,W,150);
    }
  } else {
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
  }
  const brandX = wide && !spread ? W - 65 - maxWidth / 2 : W / 2;
  const signatureY = H - (handle ? 70 : 37);
  ctx.textAlign = 'center';
  ctx.fillStyle = overlay ? '#fff1cf' : '#21483c';
  ctx.font = 'bold 31px serif';
  if (signature.trim()) {
    const drawMark = (xId, yId, opacity) => {
      const mark = overlay && awbahWhiteMark.naturalWidth ? awbahWhiteMark : awbahMark;
      const useLogo = signature.trim() === 'أوبة' && mark.naturalWidth;
      const markHeight = 54;
      const markWidth = useLogo ? markHeight * mark.naturalWidth / mark.naturalHeight
        : Math.min(maxWidth, ctx.measureText(signature).width);
      const margin = 42;
      const half = markWidth / 2;
      const x = margin + half + (W - 2 * margin - markWidth) * Number(field(xId).value) / 100;
      const y = 78 + (signatureY - 78) * Number(field(yId).value) / 100;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.shadowColor = overlay ? 'rgba(0,0,0,.7)' : 'rgba(255,250,238,.95)';
      ctx.shadowBlur = 5;
      if (useLogo) ctx.drawImage(mark, x - half, y - 46, markWidth, markHeight);
      else ctx.fillText(signature, x, y, maxWidth);
      ctx.restore();
    };
    drawMark('signX', 'signY', 1);
    if (field('extraSign').value === 'on') drawMark('extraX', 'extraY', .66);
  }
  ctx.direction = 'ltr';
  ctx.font = '24px sans-serif';
  ctx.fillText(handle, brandX, H - 34, maxWidth);
  field('png').disabled = !fits || !art;
  field('status').textContent = spread ? (fits ? '' : 'حرّك الكتلتين بعيدًا عن بعض أو صغّر الخط ليلائم المساحة.') : fits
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

function pointerPosition(event, box) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * box.W / rect.width,
    y: (event.clientY - rect.top) * box.H / rect.height
  };
}

canvas.addEventListener('pointerdown', event => {
  const box = [...spreadBoxes].reverse().find(candidate => {
    const {x,y} = pointerPosition(event, candidate);
    return x >= candidate.x && x <= candidate.x + candidate.width &&
      y >= candidate.y && y <= candidate.y + candidate.height;
  });
  if (!box) return;
  dragBlock = {box, start:pointerPosition(event, box), pointer:event.pointerId};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (dragBlock?.pointer !== event.pointerId) return;
  const {box,start} = dragBlock;
  const position = pointerPosition(event, box);
  if (box.rangeX) field(box.id + 'X').value = clampPercent((box.x-46+position.x-start.x) / box.rangeX * 100);
  if (box.rangeY) field(box.id + 'Y').value = clampPercent((box.y-46+position.y-start.y) / box.rangeY * 100);
  draw();
});
canvas.addEventListener('lostpointercapture', () => { dragBlock = null; });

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
