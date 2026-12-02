/* فاحص الأخطاء لقوالب أوبة
   - الآيات: مقارنة حرفية بنص Tanzil (Simple، رخصة CC BY 3.0، النص غير معدَّل) من data/quran-simple.txt
   - الأحاديث: لا يحكم الفاحص على صحتها. روابط للدرر السنية وsunnah.com، وبحث في مجموعة مفتوحة (fawazahmed0/hadith-api, Unlicense)
   - يعرض تنبيهات فقط، ولا يعدّل النص ولا يمنع النشر. */
(function () {
  const $ = id => document.getElementById(id);
  const SURAH = 'الفاتحة,البقرة,آل عمران,النساء,المائدة,الأنعام,الأعراف,الأنفال,التوبة,يونس,هود,يوسف,الرعد,إبراهيم,الحجر,النحل,الإسراء,الكهف,مريم,طه,الأنبياء,الحج,المؤمنون,النور,الفرقان,الشعراء,النمل,القصص,العنكبوت,الروم,لقمان,السجدة,الأحزاب,سبأ,فاطر,يس,الصافات,ص,الزمر,غافر,فصلت,الشورى,الزخرف,الدخان,الجاثية,الأحقاف,محمد,الفتح,الحجرات,ق,الذاريات,الطور,النجم,القمر,الرحمن,الواقعة,الحديد,المجادلة,الحشر,الممتحنة,الصف,الجمعة,المنافقون,التغابن,الطلاق,التحريم,الملك,القلم,الحاقة,المعارج,نوح,الجن,المزمل,المدثر,القيامة,الإنسان,المرسلات,النبأ,النازعات,عبس,التكوير,الانفطار,المطففين,الانشقاق,البروج,الطارق,الأعلى,الغاشية,الفجر,البلد,الشمس,الليل,الضحى,الشرح,التين,العلق,القدر,البينة,الزلزلة,العاديات,القارعة,التكاثر,العصر,الهمزة,الفيل,قريش,الماعون,الكوثر,الكافرون,النصر,المسد,الإخلاص,الفلق,الناس'.split(',');
  const BOOKS = [
    ['nawawi', 'الأربعون النووية'], ['qudsi', 'الأحاديث القدسية'], ['malik', 'موطأ مالك'],
    ['bukhari', 'صحيح البخاري'], ['muslim', 'صحيح مسلم'], ['abudawud', 'سنن أبي داود'],
    ['tirmidhi', 'جامع الترمذي'], ['nasai', 'سنن النسائي'], ['ibnmajah', 'سنن ابن ماجه']
  ];
  const SAHIHAYN = { bukhari: 1, muslim: 1 };

  // تطبيع للمطابقة بلا تشكيل
  const strip = s => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
  const norm = s => strip(s)
    .replace(/[\u0623\u0625\u0622\u0671]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u063A\u0641-\u064A\s]/g, ' ').replace(/\s+/g, ' ').trim();
  // مفتاح للمقارنة مع التشكيل: نتجاهل علامات الوقف والألف الخنجرية والسكون وترتيب الشدة
  const vkey = s => s.replace(/[\u06D6-\u06ED\u0640\u0670\u0652]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/([\u064B-\u0650])\u0651/g, '\u0651$1')
    .replace(/\u0627([\u064B])/g, '$1\u0627').replace(/[^\u0621-\u0651\s]/g, '');
  const hasMarks = w => /[\u064B-\u0650\u0651]/.test(w);

  let quran = null, loading = null;
  function loadQuran() {
    if (quran) return Promise.resolve(quran);
    if (loading) return loading;
    loading = (window.__QTXT ? Promise.resolve(window.__QTXT) : fetch('data/quran-simple.txt').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })).then(t => {
      const words = [], tok = [], ref = [], tri = new Map(), bi = new Map();
      t.split('\n').forEach(l => {
        if (!l || l[0] === '#') return;
        const p = l.split('|'); if (p.length < 3) return;
        p[2].trim().split(/\s+/).forEach(w => {
          const n = norm(w); if (!n) return;
          words.push(w); tok.push(n); ref.push([+p[0], +p[1]]);
        });
      });
      for (let i = 0; i + 2 < tok.length; i++) {
        const k = tok[i] + ' ' + tok[i + 1] + ' ' + tok[i + 2];
        let a = tri.get(k); if (!a) tri.set(k, a = []); a.push(i);
      }
      for (let i = 0; i + 1 < tok.length; i++) {
        const k = tok[i] + ' ' + tok[i + 1];
        let a = bi.get(k); if (!a) bi.set(k, a = []); a.push(i);
      }
      return quran = { words, tok, ref, tri, bi };
    });
    return loading;
  }

  function refText(q, s, e) {
    const a = q.ref[s], b = q.ref[e];
    const nm = 'سورة ' + SURAH[a[0] - 1];
    if (a[0] === b[0]) return nm + ' ' + (a[1] === b[1] ? a[1] : a[1] + '-' + b[1]);
    return nm + ' ' + a[1] + ' إلى سورة ' + SURAH[b[0] - 1] + ' ' + b[1];
  }

  // يبحث عن أفضل موضع للنص داخل المصحف
  function locate(q, qt) {
    const n = qt.length; if (n < 2) return null;
    const votes = new Map();
    for (let i = 0; i + 2 < n; i++) {
      const hits = q.tri.get(qt[i] + ' ' + qt[i + 1] + ' ' + qt[i + 2]); if (!hits) continue;
      if (hits.length > 150) continue;
      hits.forEach(p => { const s = p - i; votes.set(s, (votes.get(s) || 0) + 1); });
    }
    if (!votes.size) {
      for (let i = 0; i + 1 < n; i++) {
        const hits = q.bi.get(qt[i] + ' ' + qt[i + 1]); if (!hits || hits.length > 300) continue;
        hits.forEach(p => { const s = p - i; votes.set(s, (votes.get(s) || 0) + 1); });
      }
    }
    let best = [], bs = -1;
    votes.forEach((_, s) => {
      if (s < 0) return;
      let m = 0; for (let k = 0; k < n && s + k < q.tok.length; k++) if (q.tok[s + k] === qt[k]) m++;
      if (m > bs) { bs = m; best = [s]; } else if (m === bs) best.push(s);
    });
    if (bs < 0 || bs / n < 0.6) return null;
    return { starts: best, score: bs / n, n };
  }

  function addIssue(list, lvl, msg) { list.push({ lvl, msg }); }
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function checkQuote(q, text, out) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const qt = words.map(norm).filter(Boolean);
    if (qt.length < 2) { addIssue(out, 'info', 'نص الآية قصير جدًا للفحص التلقائي. راجعه في المصحف.'); return; }
    const loc = locate(q, qt);
    if (!loc) {
      addIssue(out, 'err', 'لم أجد هذا النص في المصحف. قد يكون فيه خطأ في الكتابة أو أنه ليس آية. راجعه: «' + esc(words.slice(0, 8).join(' ')) + '…»');
      return;
    }
    const cmp = st => {
      const diffs = [], noMarks = [], wrongLetters = []; let qi = 0;
      for (let k = 0; k < words.length; k++) {
        const w = words[k], nw = norm(w); if (!nw) continue;
        const cw = q.words[st + qi]; qi++;
        if (!cw) break;
        if (norm(cw) !== nw) { wrongLetters.push(w + ' ← في المصحف: ' + cw); continue; }
        if (!hasMarks(w) && hasMarks(cw)) { noMarks.push(w); continue; }
        if (vkey(w) !== vkey(cw)) diffs.push(w + ' ← في المصحف: ' + cw);
      }
      return { st, diffs, noMarks, wrongLetters, cost: wrongLetters.length * 3 + diffs.length * 2 + noMarks.length };
    };
    let pick = null; loc.starts.forEach(st => { const c = cmp(st); if (!pick || c.cost < pick.cost) pick = c; });
    const s = pick.st, e = s + qt.length - 1, diffs = pick.diffs, noMarks = pick.noMarks, wrongLetters = pick.wrongLetters;
    const where = refText(q, s, Math.min(e, q.tok.length - 1));
    if (loc.starts.length > 1 && loc.score === 1) {
      const more = loc.starts.slice(0, 4).map(x => refText(q, x, x + qt.length - 1)).join(' ، ');
      addIssue(out, 'ok', 'النص موجود في أكثر من موضع: ' + more + (loc.starts.length > 4 ? ' …' : ''));
    }
    if (!wrongLetters.length && !diffs.length && !noMarks.length) {
      addIssue(out, 'ok', 'الآية مطابقة حرفيًا وتشكيلًا لنص Tanzil (' + where + ').');
    } else {
      addIssue(out, wrongLetters.length ? 'err' : 'warn', 'قريبة من ' + where + ' لكن فيها اختلافات عن نص Tanzil:');
      wrongLetters.forEach(x => addIssue(out, 'err', 'كلمة مختلفة: ' + esc(x)));
      diffs.forEach(x => addIssue(out, 'warn', 'تشكيل مختلف: ' + esc(x) + ' (راجع المصحف؛ قد يكون فرقًا في طريقة الكتابة)'));
      if (noMarks.length) addIssue(out, 'warn', 'كلمات بلا تشكيل: ' + esc(noMarks.slice(0, 8).join(' ، ')) + (noMarks.length > 8 ? ' …' : ''));
    }
  }

  function quranHint(q, text, out) {
    const qt = text.split(/\s+/).map(norm).filter(Boolean);
    for (let i = 0; i + 3 < qt.length; i++) {
      const hits = q.tri.get(qt[i] + ' ' + qt[i + 1] + ' ' + qt[i + 2]);
      if (!hits) continue;
      for (const p of hits.slice(0, 20)) if (q.tok[p + 3] === qt[i + 3]) {
        addIssue(out, 'info', 'في النص عبارة موجودة في القرآن (' + refText(q, p, p + 3) + '). إن كانت آية فضعها بين ﴿ ﴾ واختر النوع «آية» ليُفحص نصها.');
        return;
      }
    }
  }

  function quotesOf(text) {
    const r = [], re = /﴿([^﴾]+)﴾/g; let m;
    while ((m = re.exec(text))) r.push(m[1]);
    return r;
  }
  function hadithPart(text) {
    const m = text.match(/[«"“]([^»"”]{12,})[»"”]/);
    return (m ? m[1] : text).replace(/﴿[^﴾]*﴾/g, ' ');
  }

  function gather() {
    return { main: $('main').value.trim(), intro: $('intro').value.trim(), title: $('title').value.trim(), src: $('src').value.trim(), type: $('ctype').value, grade: ($('grade') && $('grade').value.trim()) || '' };
  }

  function ruleChecks(d, out) {
    const all = [d.title, d.intro, d.main].join(' ');
    const hadithMark = /رسول الله|النبي|ﷺ|صلى الله عليه وسلم|صلى الله عليه و سلم|رواه|متفق عليه/.test(all);
    if (!d.main) addIssue(out, 'info', 'النص الرئيسي فاضي.');
    if (d.type === 'hadith') {
      if (!d.src) addIssue(out, 'err', 'النوع «حديث» لازم له مصدر (اسم الكتاب ورقم الحديث) في خانة المصدر.');
      if (!d.grade) addIssue(out, 'warn', 'اكتب درجة الحديث (مثل: صحيح، حسن) مع اسم من حكم بها. الفاحص لا يحكم على الدرجة.');
      if (!hadithMark) addIssue(out, 'info', 'النوع «حديث» لكن النص ليس فيه ذكر للنبي ﷺ ولا لراوٍ. هل النوع صحيح؟');
    }
    if (d.type === 'hikaya') {
      if (/قال رسول الله|قال النبي|ﷺ/.test(d.main) && !d.src) addIssue(out, 'warn', 'داخل الحكاية كلام منسوب للنبي ﷺ. لا تنسب إليه ﷺ شيئًا إلا بمصدر.');
      if (!/حُكي|حُكِي|حكي|يحكى|يُحكى|روي|رُوِي|يُروى/.test(all)) addIssue(out, 'info', 'الشارة ستكتب «حُكي · ليس بحديث». يُفضَّل أن يبدأ النص بصيغة «حُكي أن…» أو «يُروى أن…».');
      if (/صحيح|ثابت|حديث/.test(d.main)) addIssue(out, 'warn', 'النص يحتوي كلمة (صحيح/ثابت/حديث). تأكد أنها لا توحي أن الحكاية حديث ثابت.');
    }
    if (d.type === 'athar' && /قال رسول الله|ﷺ/.test(d.main)) addIssue(out, 'warn', 'النوع «أثر» لكن النص فيه كلام منسوب للنبي ﷺ. هل هو حديث؟');
    if (!d.type && hadithMark) addIssue(out, 'warn', 'النص فيه صيغة حديث أو نسبة للنبي ﷺ لكن «نوع المحتوى» غير محدد. اختر النوع ليظهر على الصورة.');
    if (/ضعيف|موضوع|لا يصح|لا أصل له/.test(all) && d.type === 'hadith') addIssue(out, 'err', 'النص يذكر أن الحديث ضعيف أو موضوع. لا تنشره على أنه حديث ثابت.');
    if (/(رسول الله|النبي)(?!\s*(ﷺ|صلى))/.test(all) && !/ﷺ|صلى الله عليه/.test(all)) addIssue(out, 'info', 'ذُكر النبي بلا الصلاة عليه (ﷺ).');
    if (/[\u064B-\u0650\u0652][\u064B-\u0650\u0652]/.test(d.main)) addIssue(out, 'warn', 'فيه حرف عليه حركتان متتاليتان (تشكيل مكرر أو متعارض).');
    // تغطية التشكيل
    const ws = d.main.replace(/[﴿﴾«»]/g, ' ').split(/\s+/).filter(w => /[\u0621-\u064A]/.test(strip(w)) && strip(w).length > 2);
    if (ws.length >= 4) {
      const pct = ws.filter(hasMarks).length / ws.length;
      if (pct < 0.6 && ['quran', 'hadith', 'athar', 'dua'].includes(d.type)) addIssue(out, 'warn', 'التشكيل ناقص: ' + Math.round(pct * 100) + '% فقط من الكلمات مشكولة.');
    }
  }

  // ---------- حديث: البحث في المجموعة المفتوحة ----------
  const cache = {};
  async function loadBook(id, prog) {
    if (cache[id]) return cache[id];
    prog('تحميل ' + id + '…');
    const r = await fetch('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-' + id + '.min.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    return cache[id] = j.hadiths;
  }
  async function searchHadith(text, prog) {
    const qt = norm(text).split(' ').filter(Boolean);
    if (qt.length < 5) return { short: true };
    const qs = new Set(); for (let i = 0; i + 2 < qt.length; i++) qs.add(qt[i] + ' ' + qt[i + 1] + ' ' + qt[i + 2]);
    const found = [];
    for (const [id, name] of BOOKS) {
      let hs; try { hs = await loadBook(id, prog); } catch (e) { found.push({ err: name + ': تعذر التحميل (' + e.message + ')' }); continue; }
      prog('بحث في ' + name + '…'); await new Promise(r => setTimeout(r, 0));
      for (const h of hs) {
        const t = norm(h.text || ''); if (!t) continue;
        const ht = t.split(' '); let hit = 0;
        const seen = new Set();
        for (let i = 0; i + 2 < ht.length; i++) { const k = ht[i] + ' ' + ht[i + 1] + ' ' + ht[i + 2]; if (qs.has(k) && !seen.has(k)) { seen.add(k); hit++; } }
        const sc = hit / qs.size;
        if (sc >= 0.5) found.push({ id, name, n: h.hadithnumber, score: sc, grades: h.grades || [] });
      }
    }
    found.sort((a, b) => (b.score || 0) - (a.score || 0));
    return { found: found.slice(0, 4) };
  }

  function links(text) {
    const q = encodeURIComponent(norm(text).split(' ').slice(0, 14).join(' '));
    return '<a href="https://dorar.net/hadith/search?q=' + q + '" target="_blank" rel="noopener">تحقق في الدرر السنية</a> · <a href="https://sunnah.com/search?q=' + q + '" target="_blank" rel="noopener">تحقق في sunnah.com</a>';
  }

  function render(out, extra) {
    const icon = { ok: '✓', warn: '⚠', err: '✗', info: 'ℹ' };
    const cls = { ok: '#2f7d4f', warn: '#b07a12', err: '#b3261e', info: '#5a6b7a' };
    $('chkOut').innerHTML = out.map(x => '<div style="border-inline-start:4px solid ' + cls[x.lvl] + ';padding:4px 10px;margin:6px 0"><b style="color:' + cls[x.lvl] + '">' + icon[x.lvl] + '</b> ' + x.msg + '</div>').join('') + (extra || '');
  }

  async function run() {
    const d = gather(), out = [];
    $('chkOut').textContent = 'جاري الفحص…';
    let q = null;
    try { q = await loadQuran(); } catch (e) { addIssue(out, 'warn', 'تعذر تحميل نص المصحف للفحص (' + esc(e.message) + '). فحص الآيات متوقف.'); }
    const quotes = quotesOf(d.main);
    let extra = '';
    if (q) {
      if (quotes.length) quotes.forEach(t => checkQuote(q, t, out));
      else if (d.type === 'quran' && d.main) checkQuote(q, d.main, out);
      else if (d.main) quranHint(q, d.main, out);
    } else if (d.type === 'quran') addIssue(out, 'warn', 'لم تُفحص الآية.');
    ruleChecks(d, out);
    if (d.type === 'quran' && !quotes.length && !d.src) addIssue(out, 'info', 'اكتب اسم السورة ورقم الآية في خانة المصدر.');
    if (d.type === 'hadith' || (!d.type && /رسول الله|ﷺ|النبي/.test(d.main))) {
      const h = hadithPart(d.main);
      extra = '<div style="margin-top:10px"><b>الحديث:</b> الفاحص لا يحكم على صحته. اعتمد الكتب الموثوقة:<br>' + links(h) +
        '<div style="margin-top:8px"><button class="btn ghost" id="hSearch" type="button">ابحث في مجموعة مفتوحة (٩ كتب، تحميل نحو ٥٠ ميجا)</button><div id="hOut" style="margin-top:6px"></div></div></div>';
      render(out, extra);
      $('hSearch').onclick = async () => {
        $('hSearch').disabled = true;
        const hOut = $('hOut'); const prog = m => hOut.textContent = m;
        try {
          const r = await searchHadith(h, prog);
          if (r.short) hOut.textContent = 'النص قصير جدًا للبحث. ضع المتن كاملًا بين « ».';
          else if (!r.found.length) hOut.innerHTML = 'لم أجد تطابقًا في التسعة كتب المضمّنة. هذا لا يعني أنه غير صحيح ولا أنه صحيح (قد تختلف الألفاظ). راجع الدرر السنية.';
          else hOut.innerHTML = r.found.map(f => f.err ? esc(f.err) :
            '<div style="margin:4px 0">• ' + f.name + ' رقم ' + f.n + ' (تشابه ' + Math.round(f.score * 100) + '%) — ' +
            (SAHIHAYN[f.id] ? 'من الصحيحين (الدرجة غير مضمّنة في هذه المجموعة)' : f.grades.length ? 'الدرجة حسب المجموعة: ' + f.grades.map(g => g.name + ': ' + g.grade).join(' ، ') : 'لا درجة مسجّلة في المجموعة') + '</div>').join('') +
            '<small>الترقيم قد يختلف عن الطبعات. هذه المجموعة من مصدر مفتوح، فتأكد من الكتاب نفسه.</small>';
        } catch (e) { hOut.textContent = 'تعذر البحث: ' + e.message; }
        $('hSearch').disabled = false;
      };
      return;
    }
    if (!out.length) addIssue(out, 'ok', 'لا ملاحظات. (الفحص آلي ولا يغني عن المراجعة.)');
    render(out, extra);
  }

  window.AwbahCheck = { run, norm, vkey, loadQuran, locate, checkQuote, ruleChecks, _q: () => quran };
  document.addEventListener('DOMContentLoaded', () => { const b = $('chkRun'); if (b) b.addEventListener('click', run); });
})();
