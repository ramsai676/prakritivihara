/* ============================================================
   Prakriti Vihara: school registration page
   - live availability calendar from the Google Sheet
   - registration POST to the Sheet, WhatsApp as fallback
   ============================================================ */
(function () {
  'use strict';
  const PV = window.PV, CFG = PV.cfg;
  const $ = (s) => document.querySelector(s);
  const form = $('#regForm'), err = $('#formErr'), submitBtn = $('#regSubmit');
  const grid = $('#calGrid'), monthEl = $('#calMonth'), info = $('#calInfo');
  const pickedText = $('#pickedText'), manual = $('#dateManual');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  let avail = null;          // { 'YYYY-MM-DD': {status, remaining, capacity, note} }
  let months = [];           // ['YYYY-MM', ...] covered by availability
  let mIdx = 0, picked = '';
  const live = !!CFG.sheetApi;

  const todayYmd = () => new Date().toLocaleDateString('en-CA');
  $('#altDate').min = todayYmd();

  /* ---------------- calendar ---------------- */
  function loadAvailability(force, initial) {
    if (!live) { offlineMode(); return Promise.resolve(); }
    return PV.fetchLive(force).then((d) => {
      if (!d || !d.availability || !d.availability.length) { offlineMode(true); return; }
      avail = {}; const ms = {};
      d.availability.forEach((a) => { avail[a.date] = a; ms[a.date.slice(0, 7)] = 1; });
      months = Object.keys(ms).sort();
      // jump to the first month that has an open day
      if (initial) {
        const firstOpen = d.availability.find((a) => a.status === 'open' || a.status === 'limited');
        mIdx = Math.max(0, months.indexOf(firstOpen ? firstOpen.date.slice(0, 7) : months[0]));
      }
      if (picked && avail[picked] && !isBookable(avail[picked])) setPicked('');
      render();
    });
  }
  const isBookable = (a) => a && (a.status === 'open' || a.status === 'limited');

  function render() {
    const ym = months[mIdx], y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1;
    monthEl.textContent = MONTHS[m] + ' ' + y;
    $('#calPrev').disabled = mIdx === 0;
    $('#calNext').disabled = mIdx >= months.length - 1;
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    let html = '';
    for (let i = 0; i < first; i++) html += '<span class="cal__d is-blank"></span>';
    for (let d = 1; d <= days; d++) {
      const key = ym + '-' + String(d).padStart(2, '0'), a = avail[key];
      const st = a ? a.status : 'past';
      const label = a ? (st === 'limited' ? a.remaining + ' seats left' : st === 'open' ? 'Open' : st === 'full' ? 'Full' : 'Closed') : '';
      const title = PV.fmtDate(key, { weekday: 'long', day: 'numeric', month: 'long' }) + (label ? ' · ' + label : '') + (a && a.note ? ' · ' + a.note : '');
      html += '<button type="button" class="cal__d is-' + st + (key === picked ? ' is-picked' : '') + '" data-date="' + key + '"' +
        (isBookable(a) ? '' : ' disabled') + ' title="' + PV.esc(title) + '" aria-label="' + PV.esc(title) + '">' +
        '<b>' + d + '</b>' + (st === 'limited' ? '<small>' + a.remaining + '</small>' : '') + '</button>';
    }
    grid.innerHTML = html;
    grid.classList.remove('is-anim'); void grid.offsetWidth; grid.classList.add('is-anim');
  }

  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.cal__d'); if (!b || b.disabled) return;
    setPicked(b.dataset.date); render();
    if (window.innerWidth < 960) $('#picked').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('#calPrev').addEventListener('click', () => { if (mIdx > 0) { mIdx--; render(); } });
  $('#calNext').addEventListener('click', () => { if (mIdx < months.length - 1) { mIdx++; render(); } });

  function setPicked(d) {
    picked = d;
    const a = avail && avail[d];
    pickedText.textContent = d ? PV.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Pick a date on the calendar';
    $('#picked').classList.toggle('is-set', !!d);
    $('#picked').classList.remove('is-bump'); void $('#picked').offsetWidth; if (d) $('#picked').classList.add('is-bump');
    info.innerHTML = a ? (a.status === 'limited' ? '<b>Filling fast:</b> ' + a.remaining + ' seats left on this day.' : '<b>Good choice:</b> this day is open.') + (a.note ? ' <i>' + PV.esc(a.note) + '</i>' : '') : '';
  }

  function offlineMode(failed) {
    $('#cal').hidden = true;
    $('#calOff').hidden = false;
    if (failed) $('#calOff').insertAdjacentHTML('afterbegin', '<p class="cal-off__warn">Live dates could not be loaded right now.</p>');
    manual.hidden = false; manual.required = true; manual.min = todayYmd();
    pickedText.textContent = 'Choose your preferred date';
    manual.addEventListener('change', () => { picked = manual.value; $('#picked').classList.toggle('is-set', !!picked); });
  }

  /* ---------------- form ---------------- */
  const val = (id) => ($('#' + id).value || '').trim();
  const radio = (n) => (form.querySelector('input[name="' + n + '"]:checked') || {}).value || '';
  const showErr = (msg) => { err.innerHTML = msg; err.hidden = false; err.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

  function collect() {
    return {
      action: 'register', school: val('school'), area: val('area'), board: val('board'),
      coordinator: val('coordinator'), designation: val('designation'), phone: val('phone'), email: val('email'),
      date: picked, altDate: val('altDate'), students: val('students'), teachers: val('teachers'),
      grades: val('grades'), programme: radio('programme'), meals: radio('meals'), notes: val('notes'),
      website: val('website')
    };
  }

  function waSummary(f, id) {
    const L = ['Hello Prakriti Vihara! ' + (id ? 'I have registered our school (ID ' + id + ').' : 'We would like to register our school for a field trip.'), '',
      'School: ' + f.school + (f.area ? ', ' + f.area : '') + (f.board ? ' (' + f.board + ')' : ''),
      'Date: ' + PV.fmtDate(f.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + (f.altDate ? ' (alternate ' + PV.fmtDate(f.altDate) + ')' : ''),
      'Students: ' + f.students + (f.teachers ? ', teachers: ' + f.teachers : '') + (f.grades ? ', grades ' + f.grades : ''),
      'Programme: ' + f.programme + ', meals: ' + f.meals,
      'Coordinator: ' + f.coordinator + (f.designation ? ' (' + f.designation + ')' : '') + ', ' + f.phone + (f.email ? ', ' + f.email : '')];
    if (f.notes) L.push('Notes: ' + f.notes);
    return PV.waLink(L.join('\n'));
  }

  function done(f, id, mode) {
    form.hidden = true;
    const d = $('#done'); d.hidden = false;
    $('#doneTitle').textContent = mode === 'sheet' ? 'Registration received!' : 'Almost done: send it on WhatsApp';
    $('#doneText').innerHTML = mode === 'sheet'
      ? 'Your request is saved. The farm team will confirm on WhatsApp. Sending it on WhatsApp too gets the quickest reply.'
      : (mode === 'error' ? 'We couldn\'t reach our registration sheet just now, so ' : '') + 'Tap the button below. WhatsApp opens with all your details ready to send to the farm.';
    const rows = [['Registration ID', id || '–'], ['School', f.school], ['Date', PV.fmtDate(f.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })], ['Students', f.students], ['Coordinator', f.coordinator + ' · ' + f.phone]];
    if (!id) rows.shift();
    $('#doneSum').innerHTML = rows.map((r) => '<div><dt>' + PV.esc(r[0]) + '</dt><dd>' + PV.esc(r[1]) + '</dd></div>').join('');
    $('#doneWa').href = waSummary(f, id);
    d.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  $('#doneAgain').addEventListener('click', () => {
    form.reset(); setPicked(''); $('#done').hidden = true; form.hidden = false; err.hidden = true;
    loadAvailability(true);
    $('#register').scrollIntoView({ behavior: 'smooth' });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault(); err.hidden = true;
    if (!picked) { showErr(live ? 'Please pick a <b>visit date</b> on the calendar.' : 'Please choose your <b>preferred date</b>.'); return; }
    const a = avail && avail[picked];
    if (a && +val('students') > a.remaining) { showErr('Only <b>' + a.remaining + ' seats</b> are left on ' + PV.fmtDate(picked) + '. Reduce the number of students or pick another date.'); return; }
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const f = collect();
    if (f.phone.replace(/\D/g, '').length < 10) { showErr('Please enter a valid 10-digit <b>WhatsApp number</b>.'); return; }

    if (!live) { done(f, '', 'wa'); return; }

    submitBtn.disabled = true; submitBtn.classList.add('is-loading'); submitBtn.querySelector('span').textContent = 'Registering…';
    fetch(CFG.sheetApi, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(f) })
      .then((r) => r.json())
      .then((r) => {
        if (r.ok) { PV.clearCache(); done(f, r.id, 'sheet'); loadAvailability(true); return; }
        if (r.error === 'FULL') { showErr('Sorry, that date has just filled up. Only <b>' + r.remaining + ' seats</b> are left. Please pick another date or reduce the group size.'); PV.clearCache(); loadAvailability(true); return; }
        if (r.error === 'DATE_UNAVAILABLE') { showErr('That date is no longer available. Please pick another date.'); setPicked(''); PV.clearCache(); loadAvailability(true); return; }
        if (r.error === 'INVALID') { showErr('Please check: <b>' + (r.fields || []).join(', ') + '</b>.'); return; }
        done(f, '', 'error');
      })
      .catch(() => done(f, '', 'error'))
      .finally(() => { submitBtn.disabled = false; submitBtn.classList.remove('is-loading'); submitBtn.querySelector('span').textContent = 'Register school'; });
  });

  loadAvailability(true, true);   // always fresh seats on this page
})();
