/* محرّك تصميم كارت أوبة المشترك — بيشتغل في المتصفح (المصمّم) وفي متصفح مخفي (البوت).
   التصميم: مشهد ليلي أخضر (أسلوب B)، وكل موضوع له مشهده الخاص.
   الإطار واللوجو والهوية ثابتين. العربي بيترسم بالتشكيل مظبوط (canvas native).
   الاستخدام:  AwbahCard.draw(ctx, data, {logo: Image})
*/
(function (root) {
  "use strict";
  var W = 1080, Hh = 1350;

  // ثيمات الموضوعات — كلها من عائلة الأخضر (هوية أوبة)، بمشهد ولون مميّز لكل نوع
  var THEMES = {
    fast:   { g: ["#0a2a22", "#0f3d2e", "#071f18"], glow: "#e0a94a", accent: "#e9c46a", scene: "fast" },
    mosque: { g: ["#07261d", "#0d3a2b", "#05201a"], glow: "#2a9a76", accent: "#e9c46a", scene: "mosque" },
    eid:    { g: ["#123a12", "#1c5018", "#0c2a0c"], glow: "#f0c85a", accent: "#f3d27a", scene: "eid" },
    dhikr:  { g: ["#0c2e26", "#114834", "#0a2620"], glow: "#39b58a", accent: "#bfe9c9", scene: "leaf" },
    verse:  { g: ["#0a2622", "#0f3d33", "#07201c"], glow: "#7ec8b8", accent: "#e9c46a", scene: "light" },
    night:  { g: ["#0a2420", "#0e342a", "#071d19"], glow: "#c9a24a", accent: "#e9c46a", scene: "stars" }
  };

  // اختيار الثيم حسب نوع المحتوى والمناسبة (لازم يطابق منطق البوت في بايثون)
  function themeFor(data) {
    if (data.theme && THEMES[data.theme]) return data.theme;
    var k = data.occKey || "";
    if (/eid/.test(k)) return "eid";
    if (/ramadan|laylat|ashura|tasua|muharram|arafah|fast/.test(k)) return "fast";
    if (/friday/.test(k)) return "mosque";
    if (data.type === "ذكر") return "dhikr";
    if (data.type === "آية") return "verse";
    return "night";
  }

  function RR(c, x0, y0, w, h, r) {
    c.beginPath();
    c.moveTo(x0 + r, y0);
    c.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
    c.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
    c.arcTo(x0, y0 + h, x0, y0, r);
    c.arcTo(x0, y0, x0 + w, y0, r);
    c.closePath();
  }

  function wrap(c, txt, font, maxw) {
    c.font = font;
    var ws = String(txt).split(" "), lines = [], cur = "";
    for (var i = 0; i < ws.length; i++) {
      var t = (cur ? cur + " " : "") + ws[i];
      if (c.measureText(t).width <= maxw || !cur) cur = t;
      else { lines.push(cur); cur = ws[i]; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function fitLines(c, txt, maxw, maxh, big, small, lh) {
    for (var s = big; s >= small; s -= 2) {
      var L = wrap(c, txt, "700 " + s + "px Amiri", maxw);
      if (L.length * s * lh <= maxh) return { size: s, lines: L };
    }
    return { size: small, lines: wrap(c, txt, "700 " + small + "px Amiri", maxw) };
  }

  function block(c, lines, size, top, color, lh, bold) {
    c.fillStyle = color; c.textAlign = "center"; c.direction = "rtl";
    c.font = (bold ? "700 " : "400 ") + size + "px Amiri";
    var cy = top, step = size * lh;
    for (var i = 0; i < lines.length; i++) { c.fillText(lines[i], W / 2, cy); cy += step; }
    return cy;
  }

  function logoInk(context, x, y) {
    const pixels = context.getImageData(Math.max(0, x - 36), Math.min(y + 20, context.canvas.height - 1), 72, 1).data;
    let luminance = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      luminance += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    }
    return luminance / (pixels.length / 4) > 145 ? '#21483c' : '#ffffff';
  }
  function tintLogo(img, h, color) {
    var r = h / img.height, w = img.width * r;
    var o = (typeof document !== "undefined")
      ? document.createElement("canvas") : new OffscreenCanvas(Math.ceil(w), Math.ceil(h));
    o.width = Math.ceil(w); o.height = Math.ceil(h);
    var oc = o.getContext("2d");
    oc.drawImage(img, 0, 0, w, h);
    oc.globalCompositeOperation = "source-in";
    oc.fillStyle = color; oc.fillRect(0, 0, w, h);
    return o;
  }

  // ===== عناصر المشاهد =====
  function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  function stars(c, col) {
    var P = [[160,180,2],[260,120,1.5],[820,160,2.5],[900,260,1.5],[200,300,1.5],[880,430,2],[120,470,1.5],[520,110,1.5],[700,90,2]];
    c.fillStyle = col;
    for (var i = 0; i < P.length; i++) { c.globalAlpha = 0.75; c.beginPath(); c.arc(P[i][0], P[i][1], P[i][2], 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  // الهلال بيترسم على لوحة جانبية وبعدين يتنقل — القصّ على اللوحة الأساسية كان بيخرّم الكارت (دايرة بيضا)
  function crescent(c, cx, cy, r, col) {
    var sz = Math.ceil(r * 2 + 4);
    var o = (typeof document !== "undefined") ? document.createElement("canvas") : new OffscreenCanvas(sz, sz);
    o.width = sz; o.height = sz;
    var x = o.getContext("2d"), m = sz / 2;
    x.fillStyle = col; x.beginPath(); x.arc(m, m, r, 0, 7); x.fill();
    x.globalCompositeOperation = "destination-out";
    x.beginPath(); x.arc(m + r * 0.42, m - r * 0.18, r * 0.9, 0, 7); x.fill();
    c.drawImage(o, cx - m, cy - m);
  }
  function lantern(c, cx, cy, s, col, glow) {
    c.save();
    if (glow) { var g = c.createRadialGradient(cx, cy, 2, cx, cy, s * 1.6); g.addColorStop(0, glow); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalAlpha = 0.5; c.fillStyle = g; c.beginPath(); c.arc(cx, cy, s * 1.6, 0, 7); c.fill(); c.globalAlpha = 1; }
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = s * 0.08;
    c.beginPath(); c.moveTo(cx, cy - s * 0.78); c.lineTo(cx, cy - s * 0.5); c.stroke();
    RR(c, cx - s * 0.3, cy - s * 0.5, s * 0.6, s * 0.12, s * 0.05); c.fill();
    RR(c, cx - s * 0.26, cy - s * 0.38, s * 0.52, s * 0.72, s * 0.12); c.stroke();
    c.globalAlpha = 0.9; c.beginPath(); c.arc(cx, cy, s * 0.15, 0, 7); c.fill(); c.globalAlpha = 1;
    RR(c, cx - s * 0.28, cy + s * 0.34, s * 0.56, s * 0.12, s * 0.05); c.fill();
    c.restore();
  }
  function dome(c, cx, base, w, h, col) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(cx - w, base);
    c.quadraticCurveTo(cx - w, base - h * 0.7, cx, base - h);
    c.quadraticCurveTo(cx + w, base - h * 0.7, cx + w, base);
    c.closePath(); c.fill(); c.fillRect(cx - w, base, w * 2, 90);
  }
  function mosqueRow(c, col, big) {
    var base = Hh - 60; c.fillStyle = col; c.fillRect(0, base, W, 90);
    dome(c, W / 2, base, big ? 128 : 110, big ? 230 : 200, col);
    c.fillRect(W / 2 - 11, base - (big ? 330 : 300), 22, big ? 130 : 120);
    dome(c, 235, base, 80, 135, col); dome(c, 845, base, 80, 135, col);
    c.fillRect(150, base, 42, 80); c.fillRect(888, base, 42, 80);
  }
  function leaf(c, x, y, s, rot, col) {
    c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 0.5, -s * 0.5, s, 0); c.quadraticCurveTo(s * 0.5, s * 0.5, 0, 0); c.fill();
    c.strokeStyle = "rgba(0,0,0,.15)"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(s, 0); c.stroke();
    c.restore();
  }
  function rays(c, cx, cy, col) {
    c.save(); c.translate(cx, cy); c.globalAlpha = 0.14; c.fillStyle = col;
    for (var i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(0, -520); c.closePath(); c.fill(); }
    c.restore();
  }
  function ornament(c, cx, cy, wd, col) {
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx - wd, cy); c.lineTo(cx - 14, cy); c.moveTo(cx + 14, cy); c.lineTo(cx + wd, cy); c.stroke();
    c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4); c.fillRect(-7, -7, 14, 14); c.restore();
  }

  function drawScene(c, th) {
    var bg = c.createLinearGradient(0, 0, 0, Hh);
    bg.addColorStop(0, th.g[0]); bg.addColorStop(0.5, th.g[1]); bg.addColorStop(1, th.g[2]);
    c.fillStyle = bg; c.fillRect(0, 0, W, Hh);
    // توهّج
    var gl = c.createRadialGradient(W / 2, Hh - 250, 40, W / 2, Hh - 250, 580);
    gl.addColorStop(0, hexA(th.glow, 0.28)); gl.addColorStop(1, hexA(th.glow, 0));
    c.fillStyle = gl; c.fillRect(0, 0, W, Hh);

    var dark = "rgba(4,18,13,.72)";
    switch (th.scene) {
      case "fast":
        stars(c, th.accent); crescent(c, 880, 180, 50, th.accent);
        mosqueRow(c, dark, false); lantern(c, 190, 300, 46, th.accent, th.glow); lantern(c, 900, 360, 40, th.accent, th.glow);
        break;
      case "mosque":
        stars(c, "rgba(233,196,106,.6)"); crescent(c, 150, 170, 44, th.accent);
        mosqueRow(c, dark, true);
        break;
      case "eid":
        stars(c, th.accent);
        // سلسلة فوانيس زينة فوق
        for (var i = 0; i < 6; i++) lantern(c, 120 + i * 168, 150 + (i % 2) * 36, 34, th.accent, th.glow);
        mosqueRow(c, dark, false);
        break;
      case "leaf":
        var lc = hexA(th.accent, 0.5);
        leaf(c, 70, 150, 120, 0.5, lc); leaf(c, 1010, 200, 120, Math.PI - 0.5, lc);
        leaf(c, 90, 1180, 130, -0.6, lc); leaf(c, 990, 1150, 130, Math.PI + 0.6, lc);
        star(c, 520, 120, 2, th.accent);
        break;
      case "light":
        rays(c, W / 2, -60, th.glow); stars(c, "rgba(233,196,106,.5)"); crescent(c, 885, 175, 46, th.accent);
        break;
      default: // stars
        stars(c, th.accent); crescent(c, 880, 180, 50, th.accent);
    }
  }

  function hexA(hex, a) {
    hex = hex.replace("#", "");
    var r = parseInt(hex.substr(0, 2), 16), g = parseInt(hex.substr(2, 2), 16), b = parseInt(hex.substr(4, 2), 16);
    return "rgba(" + r + "," + g + "," + b + "," + a + ")";
  }

  // صورة خلفية (من Gemini): تملا الكارت (cover) + تظليل أخضر خفيف للهوية والقراءة
  function drawPhoto(c, img, th) {
    var r = Math.max(W / img.width, Hh / img.height), w = img.width * r, h = img.height * r;
    c.drawImage(img, (W - w) / 2, (Hh - h) / 2, w, h);
    var g = c.createLinearGradient(0, 0, 0, Hh);
    g.addColorStop(0, hexA(th.g[0], 0.55)); g.addColorStop(0.5, hexA(th.g[1], 0.25)); g.addColorStop(1, hexA(th.g[2], 0.75));
    c.fillStyle = g; c.fillRect(0, 0, W, Hh);
  }

  // صفوف الجدول: أول خانة ذهبي (اليوم)، والباقي شفاف بحدود ذهبية
  function drawTable(c, tbl, x0, w, y, rh, g, accent) {
    for (var r = 0; r < tbl.length; r++) {
      var row = tbl[r], n = row.length, x = x0 + w;
      for (var i = 0; i < n; i++) {
        var cw = (n === 1 ? w : n >= 4 ? (i === 0 ? w * 0.19 : i === n - 1 ? w * 0.38 : w * 0.43 / (n - 2)) : i === 0 ? w * 0.28 : w * 0.72 / (n - 1)) - (i < n - 1 ? g : 0);
        RR(c, x - cw, y, cw, rh, rh * 0.24);
        c.fillStyle = i === 0 ? hexA("#b8912a", 0.9) : "rgba(255,255,255,.10)"; c.fill();
        if (i) { c.strokeStyle = hexA("#b8912a", 0.5); c.lineWidth = 2; c.stroke(); }
        var fs = Math.round(rh * 0.5), tx = row[i], two = null; c.font = "700 " + fs + "px Amiri";
        // سببين لنفس اليوم («… + …») لو مش داخلين في سطر يتقسموا على سطرين
        if (tx.indexOf(" + ") > 0 && c.measureText(tx).width > cw - 24) { two = tx.split(" + "); two = [two[0], "+ " + two.slice(1).join(" + ")]; fs = Math.round(rh * 0.42); }
        var wid = function () { c.font = "700 " + fs + "px Amiri"; return two ? Math.max(c.measureText(two[0]).width, c.measureText(two[1]).width) : c.measureText(tx).width; };
        while (wid() > cw - 20 && fs > 14) fs -= 2;
        c.fillStyle = i === 0 ? "#10241c" : "#fbf7ea"; c.textAlign = "center"; c.direction = "rtl"; c.textBaseline = "middle";
        if (two) { c.fillText(two[0], x - cw / 2, y + rh / 2 - fs * 0.48); c.fillText(two[1], x - cw / 2, y + rh / 2 + fs * 0.6); }
        else c.fillText(tx, x - cw / 2, y + rh / 2 + 2);
        c.textBaseline = "alphabetic";
        x -= cw + g;
      }
      y += rh + g;
    }
  }

  function draw(c, data, assets) {
    assets = assets || {};
    // أي رقم إنجليزي في نص الكارت يتحوّل لعربي (٠١٢٣…) — زي قاعدة تطبيق أوبة
    var AR = "٠١٢٣٤٥٦٧٨٩", d2 = {};
    for (var key in data) d2[key] = (typeof data[key] === "string" && key !== "handle")
      ? data[key].replace(/[0-9]/g, function (x) { return AR[+x]; }) : data[key];
    data = d2;
    var th = THEMES[themeFor(data)];
    c.clearRect(0, 0, W, Hh);
    var photo = assets.photo;
    if (photo) drawPhoto(c, photo, th); else drawScene(c, th);

    // لوحة شبه شفافة (أغمق شوية فوق الصورة عشان النص يتقري)
    // لو فيه جدول مواعيد اللوحة بتطول لفوق عشان الكلام ما يصغرش
    var hasTbl = /\S/.test(String(data.rows || ""));
    var px = 86, pw = W - 172, py = hasTbl ? 236 : 318, ph = hasTbl ? 760 : 660;
    RR(c, px, py, pw, ph, 42); c.fillStyle = photo ? "rgba(4,22,16,.55)" : "rgba(0,0,0,.28)"; c.fill();
    c.strokeStyle = hexA("#b8912a", 0.55); c.lineWidth = 2; c.stroke();

    var cy = py + 118;
    // عنوان الموضوع
    if (data.topic) {
      c.fillStyle = th.accent; c.textAlign = "center"; c.direction = "rtl"; c.font = "700 58px Amiri";
      var tp = data.topic; while (c.measureText(tp).width > pw - 120 && tp.length > 6) tp = tp.slice(0, -2);
      c.fillText(tp, W / 2, cy);
      ornament(c, W / 2, cy + 36, 100, "#b8912a");
      cy += 118;
    }

    // المحتوى: صفوف بتتقاس الأول، وبعدين تتوسّط رأسيًا جوّه اللوحة
    var bodyMax = py + ph - 44 - cy, rows = [], txtW = pw - 110;
    function row(t, font, size, color, gap, lh, bold) {
      var L = wrap(c, t, font, txtW - 30); rows.push({ lines: L, size: size, color: color, gap: gap, lh: lh, bold: bold });
    }
    var extra = [];
    if (data.type === "آية") {
      if (data.ref) extra.push(["[" + data.ref + "]", "700 40px Amiri", 40, th.accent, 22, 1.3, true]);
    } else if (data.type === "حديث") {
      var src = data.source || ""; if (data.grade) src += (src ? " — " : "") + data.grade;
      if (src) extra.push([src, "700 34px Amiri", 34, th.accent, 24, 1.3, true]);
    } else if (data.cat) {
      extra.push(["(" + data.cat + ")", "400 32px Amiri", 32, "#cdd8d2", 22, 1.3, false]);
    }
    if (data.reminder) extra.push([data.reminder, "400 32px Amiri", 32, "#cdd8d2", 44, 1.4, false]);
    var extraH = 0;
    for (var k = 0; k < extra.length; k++) extraH += extra[k][4] + wrap(c, extra[k][0], extra[k][1], txtW - 30).length * extra[k][2] * extra[k][5];
    var mainTxt = data.type === "آية" ? "﴿ " + data.main + " ﴾" : data.type === "حديث" ? (/[«»"]/.test(data.main) || /^\s*(عن|عَنْ|عَنِ|عَن|قال|قَالَ)\s/.test(data.main) ? data.main : "« " + data.main + " »") : data.main;
    // جدول مواعيد (زي قالب «جدول مواعيد»): كل سطر صف، والخانات بـ |
    var tbl = String(data.rows || "").split("\n").map(function (r) { return r.split("|").map(function (x) { return x.trim(); }).filter(Boolean); }).filter(function (r) { return r.length; }).slice(0, 8);
    var TRH = tbl.length > 4 ? 50 : 60, TG = tbl.length > 4 ? 9 : 12, tblH = tbl.length ? tbl.length * (TRH + TG) + 34 : 0;
    var big = data.type === "آية" ? 64 : data.type === "حديث" ? 60 : 56;
    if (tbl.length) rows.push({ table: tbl, h: tblH, gap: 0 });
    var fm = fitLines(c, mainTxt, txtW, bodyMax - extraH - tblH, big, 30, 1.5);
    rows.push({ lines: fm.lines, size: fm.size, color: "#fbf7ea", gap: 0, lh: 1.5, bold: true });
    for (k = 0; k < extra.length; k++) row.apply(null, extra[k]);
    var total = 0;
    for (k = 0; k < rows.length; k++) total += rows[k].gap + (rows[k].table ? rows[k].h : rows[k].lines.length * rows[k].size * rows[k].lh);
    // لو النص طويل جدًا (حديث بكذا رواية + مصدر طويل) نصغّر الكل بنفس النسبة عشان ما يخرجش من اللوحة
    var f = total > bodyMax ? bodyMax / total : 1;
    var y = cy + Math.max(0, (bodyMax - total * f) / 2);
    for (k = 0; k < rows.length; k++) {
      var R = rows[k];
      if (R.table) { drawTable(c, R.table, px + 50, pw - 100, y, TRH * f, TG * f, th.accent); y += R.h * f; continue; }
      var sz = R.size * f; y += R.gap * f;
      block(c, R.lines, sz, y + sz * 0.95, R.color, R.lh, R.bold);
      y += R.lines.length * sz * R.lh;
    }

    // براند تحت اللوحة
    var by = py + ph + 44;
    if (assets.logo) { var lg = tintLogo(assets.logo, 66, logoInk(c, W / 2, by)); c.globalAlpha = 0.95; c.drawImage(lg, (W - lg.width) / 2, by); c.globalAlpha = 1; }
    c.fillStyle = th.accent; c.textAlign = "center"; c.direction = "rtl"; c.font = "700 34px Amiri";
    c.fillText(data.brand || "أوبة رفيق المسلم", W / 2, by + 108);
    c.fillStyle = "rgba(246,242,230,.65)"; c.font = "400 28px Amiri";
    c.fillText(data.handle || "awbah.notes", W / 2, by + 152);

    // إطار ذهبي خفيف
    c.strokeStyle = hexA("#b8912a", 0.5); c.lineWidth = 3; c.strokeRect(24, 24, W - 48, Hh - 48);
  }

  root.AwbahCard = { draw: draw, themeFor: themeFor, THEMES: THEMES, W: W, H: Hh };
})(typeof window !== "undefined" ? window : this);
