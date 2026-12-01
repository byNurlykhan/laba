/**
 * ═══════════════════════════════════════════════════════════════
 *  LABA: айлық, тоқсандық, жылдық есеп және паспорт (2026)
 *  Code.gs-тегі кабинет көмекшілерін қолданады (рұқсат, журнал, кэш).
 *
 *  Сақтау:
 *   • «Лаба база» кестесіндегі «Мерзімдер» парағы: тапсыру мерзімдері (әкімші баптайды).
 *   • Әр жылға жеке файл «Лаба есептер ЖЖЖЖ»:
 *       «Есеп мәндері» – ұзын формат, бір өріс бір жол;
 *       «Есеп күйлері» – бір кітапхананың бір кезеңі бір жол (мәртебе, кім, қашан).
 *  Кітапхана тұрақты ішкі №-мен (lib_id) танылады, БСН әр жолда жеке сақталады.
 *  Бос мән «мәлімет жоқ» дегенді білдіреді, 0 – «нөл». Бос мән жиынтықта нөл деп саналмайды.
 * ═══════════════════════════════════════════════════════════════
 */
const RPT = {
  SH_VALUES: 'Есеп мәндері', SH_STATUS: 'Есеп күйлері', SH_DEADLINES: 'Мерзімдер',
  FILE_PREFIX: 'Лаба есептер ', START_YEAR: 2026, MAX: 1e12, WARN: 0.5
};
const RPT_VCOLS = ['lib_id', 'library_bin', 'period_type', 'period', 'field_id', 'value', 'status', 'entered_by', 'entered_at', 'report_key'];
const RPT_SCOLS = ['report_key', 'lib_id', 'library_bin', 'period_type', 'period', 'status', 'reporter', 'created_at', 'updated_at',
  'updated_by', 'submitted_at', 'submitted_by', 'reviewed_at', 'reviewed_by', 'comment', 'warnings'];
const RPT_ST = { draft: 'Жоба', submitted: 'Жіберілді', accepted: 'Қабылданды', returned: 'Қайтарылды (ескертумен)' };
const RPT_ST_CODE = {}; Object.keys(RPT_ST).forEach(k => { RPT_ST_CODE[RPT_ST[k]] = k; });
const RPT_TYPES = { passport: 'Паспорт', month: 'Айлық есеп', quarter: 'Тоқсандық есеп', year: 'Жылдық есеп' };
const RPT_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const RPT_DEADLINE_DEFAULT = [
  ['month_day', '5', 'Айлық есеп: келесі айдың осы күніне дейін'],
  ['quarter_day', '10', 'Тоқсандық есеп және паспорт: тоқсаннан кейінгі айдың осы күніне дейін'],
  ['year_date', '01-15', 'Жылдық есеп: келесі жылдың осы күніне дейін (АА-КК)']
];

/**
 * Өрістер. t – түрі: text, bin (12 сан), kato (9 сан), email, url, year, sel, multi, pair (екі тізім), yn (иә/жоқ),
 *   int (бүтін сан), dec (бөлшек сан: аудан, ақша), cond (алдымен иә/жоқ, «иә» болса сан міндетті).
 * req: 1 – міндетті, 0 – міндетті емес. of: «соның ішінде» – қай өрістен аспауы керек.
 * h: айлық есепте cum – жыл басынан жинақталған сан, mon – тек сол айдың саны.
 */
const RPT_REPORTER = { id: 'p_reporter', l: 'Есепті толтырған адамның аты-жөні мен телефоны', u: 'мәтін', t: 'text', req: 1 };
const RPT_FORMS = {
  passport: [
    { t: 'Ресми мәліметтер', f: [
      { id: 'p_name', l: 'Ресми атауы', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_bin', l: 'БСН', u: '12 сан', t: 'bin', req: 1 },
      { id: 'p_type', l: 'Кітапхана түрі', u: 'тізім', t: 'sel', req: 1,
        opt: ['облыстық', 'аудандық', 'қалалық', 'ауылдық', 'балалар', 'жасөспірімдер', 'мектеп', 'ЖОО', 'арнайы'] },
      { id: 'p_founder', l: 'Құрылтайшы, ведомстволық тиесілігі', u: 'тізім', t: 'sel', req: 1,
        opt: ['Жергілікті атқарушы орган (әкімдік)', 'ҚР Мәдениет және ақпарат министрлігі', 'ҚР Оқу-ағарту министрлігі',
          'ҚР Ғылым және жоғары білім министрлігі', 'ҚР Денсаулық сақтау министрлігі', 'Басқа мемлекеттік орган', 'Жеке меншік'] },
      { id: 'p_year_founded', l: 'Ашылған жылы', u: 'жыл', t: 'year', req: 0 }] },
    { t: 'Орналасқан жері', f: [
      { id: 'p_region', l: 'Облыс, аудан, елді мекен', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_kato', l: 'ӘАОЖ (КАТО) коды', u: '9 сан', t: 'kato', req: 1 },
      { id: 'p_settlement', l: 'Елді мекен түрі', u: 'тізім', t: 'sel', req: 1, opt: ['қала', 'ауыл'] },
      { id: 'p_address', l: 'Мекенжай', u: 'мәтін', t: 'text', req: 1 }] },
    { t: 'Байланыс', f: [
      { id: 'p_phone', l: 'Телефон', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_email', l: 'E-mail', u: 'мәтін', t: 'email', req: 1 },
      { id: 'p_website', l: 'Сайт', u: 'сілтеме', t: 'url', req: 0 },
      { id: 'p_social', l: 'Әлеуметтік желі сілтемелері', u: 'сілтеме', t: 'url', req: 0 },
      { id: 'p_head', l: 'Басшының аты-жөні мен телефоны', u: 'мәтін', t: 'text', req: 1 }] }
  ],
  month: [
    { t: 'Оқырмандар (жыл басынан бергі жинақталған сан)', f: [
      { id: 'm_users_total', l: 'Тіркелген оқырмандар, барлығы (жыл басынан)', u: 'адам', t: 'int', req: 1, h: 'cum' },
      { id: 'm_users_children', l: 'соның ішінде балалар', u: 'адам', t: 'int', req: 1, of: 'm_users_total', h: 'cum' },
      { id: 'm_users_youth', l: 'соның ішінде жасөспірімдер мен жастар', u: 'адам', t: 'int', req: 0, of: 'm_users_total', h: 'cum' },
      { id: 'm_users_60plus', l: 'соның ішінде 60 жастан асқандар', u: 'адам', t: 'int', req: 0, of: 'm_users_total', h: 'cum' },
      { id: 'm_users_new', l: 'Жаңа тіркелгендер (осы айда)', u: 'адам', t: 'int', req: 1, h: 'mon' },
      { id: 'm_users_remote', l: 'Қашықтан пайдаланушылар', u: 'адам', t: 'int', req: 0, h: 'cum' }] },
    { t: 'Келушілер және кітап беру (тек осы айдың саны)', f: [
      { id: 'm_visits', l: 'Келушілер саны', u: 'рет', t: 'int', req: 1, h: 'mon' },
      { id: 'm_visits_events', l: 'соның ішінде іс-шараларға келгендер', u: 'рет', t: 'int', req: 0, of: 'm_visits', h: 'mon' },
      { id: 'm_web_visits', l: 'Сайтқа және электрондық каталогқа кіру', u: 'сеанс', t: 'int', req: 0, h: 'mon' },
      { id: 'm_loans', l: 'Кітап беру (құжат беру), барлығы', u: 'дана', t: 'int', req: 1, h: 'mon' },
      { id: 'm_loans_kaz', l: 'соның ішінде мемлекеттік тілде', u: 'дана', t: 'int', req: 1, of: 'm_loans', h: 'mon' },
      { id: 'm_e_use', l: 'Электрондық ресурстарды ашу, жүктеу', u: 'рет', t: 'int', req: 0, h: 'mon' },
      { id: 'm_reference', l: 'Анықтамалар мен кеңестер', u: 'бірлік', t: 'int', req: 0, h: 'mon' }] },
    { t: 'Іс-шаралар (тек осы айдың саны)', f: [
      { id: 'm_events', l: 'Іс-шаралар саны, барлығы', u: 'бірлік', t: 'int', req: 1, h: 'mon' },
      { id: 'm_events_children', l: 'соның ішінде балалар мен жасөспірімдерге', u: 'бірлік', t: 'int', req: 0, of: 'm_events', h: 'mon' },
      { id: 'm_trainings', l: 'Кітапхананы пайдалануға үйрету, сауаттылық сабақтары', u: 'бірлік', t: 'int', req: 0, h: 'mon' },
      { id: 'm_events_online', l: 'Онлайн іс-шаралар', u: 'бірлік', t: 'int', req: 0, h: 'mon' },
      { id: 'm_events_online_views', l: 'Онлайн іс-шаралардың қаралымы', u: 'рет', t: 'int', req: 0, h: 'mon' },
      { id: 'm_exhibitions', l: 'Кітап көрмелері', u: 'бірлік', t: 'int', req: 0, h: 'mon' },
      { id: 'm_social_followers', l: 'Әлеуметтік желідегі жазылушылар', u: 'адам', t: 'int', req: 0, h: 'cum' },
      { id: 'm_social_posts', l: 'Әлеуметтік желідегі жарияланымдар', u: 'бірлік', t: 'int', req: 0, h: 'mon' }] }
  ],
  quarter: [
    { t: 'Қор', f: [
      { id: 'q_acquired', l: 'Жаңа түскен құжаттар', u: 'дана', t: 'int', req: 1 },
      { id: 'q_acquired_gift', l: 'соның ішінде сыйға берілгені', u: 'дана', t: 'int', req: 0, of: 'q_acquired' },
      { id: 'q_withdrawn', l: 'Есептен шығарылған құжаттар', u: 'дана', t: 'int', req: 1 },
      { id: 'q_catalog_records', l: 'Электрондық каталогқа қосылған жазбалар', u: 'жазба', t: 'int', req: 0 },
      { id: 'q_digitized', l: 'Цифрландырылған құжаттар', u: 'дана', t: 'int', req: 0 }] },
    { t: 'Оқырмандар мен қызметтер', f: [
      { id: 'q_users_active', l: 'Белсенді оқырмандар (кемінде бір рет кітап алғандар)', u: 'адам', t: 'int', req: 0 },
      { id: 'q_ill', l: 'Кітапханааралық абонемент және ЭҚЖ', u: 'дана', t: 'int', req: 0 },
      { id: 'q_national_projects', l: 'Ұлттық жобаларға қатысу («Кітап оқитын ұлт» т.б.)', u: 'бірлік', t: 'int', req: 0 },
      { id: 'q_national_projects_desc', l: 'Ұлттық жобалардың қысқа сипаттамасы', u: 'мәтін', t: 'text', req: 0 }] },
    { t: 'Кадрлар', f: [
      { id: 'q_staff_actual', l: 'Нақты жұмыс істейтін қызметкерлер', u: 'адам', t: 'int', req: 1 },
      { id: 'q_staff_trained', l: 'Біліктілігін арттырғандар', u: 'адам', t: 'int', req: 0 }] },
    { t: 'Қаржы', f: [
      { id: 'q_exp_total', l: 'Жалпы шығыс', u: 'теңге', t: 'dec', req: 0 },
      { id: 'q_exp_acquisition', l: 'Қор толықтыруға шығыс', u: 'теңге', t: 'dec', req: 0 },
      { id: 'q_income_paid', l: 'Ақылы қызметтен түскен табыс', u: 'теңге', t: 'dec', req: 0 }] }
  ],
  year: [
    { t: 'Тұрғындар мен желі', f: [
      { id: 'y_population', l: 'Қызмет көрсетілетін тұрғындар саны', u: 'адам', t: 'int', req: 1 },
      { id: 'y_branches', l: 'Филиалдар саны', u: 'бірлік', t: 'cond', req: 1 },
      { id: 'y_mobile', l: 'Жылжымалы пункттер, кітапхана көлігі', u: 'бірлік', t: 'cond', req: 1 },
      { id: 'y_e_library', l: 'Электрондық кітапхана бар ма', u: 'иә/жоқ', t: 'yn', req: 1 }] },
    { t: 'Ғимарат және жабдық', f: [
      { id: 'y_area_total', l: 'Ғимараттың жалпы ауданы', u: 'м²', t: 'dec', req: 1 },
      { id: 'y_area_public', l: 'Оқырманға ашық аудан', u: 'м²', t: 'dec', req: 0 },
      { id: 'y_building_status', l: 'Ғимарат: меншік түрі және жағдайы', u: 'тізім', t: 'pair', req: 1,
        opt: [['меншік', 'жалға'], ['жақсы', 'жөндеуді қажет етеді', 'апатты']] },
      { id: 'y_seats', l: 'Оқу орындарының саны', u: 'орын', t: 'int', req: 1 },
      { id: 'y_pc_public', l: 'Оқырмандарға арналған компьютерлер', u: 'бірлік', t: 'int', req: 1 },
      { id: 'y_internet', l: 'Интернет бар ма', u: 'иә/жоқ', t: 'yn', req: 1 },
      { id: 'y_wifi', l: 'Wi-Fi бар ма', u: 'иә/жоқ', t: 'yn', req: 1 },
      { id: 'y_internet_speed', l: 'Интернет жылдамдығы', u: 'Мбит/с', t: 'dec', req: 0 },
      { id: 'y_accessibility', l: 'Ерекше қажеттілігі бар оқырмандарға жағдай', u: 'тізім', t: 'multi', req: 0,
        opt: ['пандус', 'Брайль кітаптары', 'аудиокітаптар', 'үлкейткіш құрылғылар', 'экран оқитын бағдарлама', 'бейімделген дәретхана', 'басқа'] },
      { id: 'y_hours_week', l: 'Апталық жұмыс сағаттары', u: 'сағат', t: 'dec', req: 1 },
      { id: 'y_open_days', l: 'Жылына жұмыс істеген күндер', u: 'күн', t: 'int', req: 0 }] },
    { t: 'Қор (31 желтоқсандағы жағдай)', f: [
      { id: 'y_fund_total', l: 'Қор көлемі, барлығы', u: 'дана', t: 'int', req: 1 },
      { id: 'y_fund_kaz', l: 'соның ішінде мемлекеттік тілде', u: 'дана', t: 'int', req: 1, of: 'y_fund_total' },
      { id: 'y_fund_children', l: 'соның ішінде балалар әдебиеті', u: 'дана', t: 'int', req: 0, of: 'y_fund_total' },
      { id: 'y_fund_books', l: 'Қор түрлері бойынша: кітаптар', u: 'дана', t: 'int', req: 1 },
      { id: 'y_fund_periodicals', l: 'мерзімді басылымдар', u: 'дана', t: 'int', req: 1 },
      { id: 'y_fund_av', l: 'аудио-бейне материалдар', u: 'дана', t: 'int', req: 0 },
      { id: 'y_fund_electronic', l: 'электрондық тасымалдағыштар', u: 'дана', t: 'int', req: 0 },
      { id: 'y_subscriptions', l: 'Жазылған газет-журнал атаулары', u: 'атау', t: 'int', req: 0 },
      { id: 'y_e_resources', l: 'Электрондық ресурстар (деректер қоры, электрондық кітаптар)', u: 'атау', t: 'int', req: 0 }] },
    { t: 'Кадрлар және қаржы', f: [
      { id: 'y_staff_units', l: 'Штат бірліктері (штат кестесі бойынша)', u: 'бірлік', t: 'dec', req: 1 },
      { id: 'y_staff_librarians', l: 'соның ішінде кітапханашы мамандар', u: 'адам', t: 'int', req: 1 },
      { id: 'y_staff_educated', l: 'Кітапханалық білімі барлар (жоғары, арнаулы)', u: 'адам', t: 'int', req: 0 },
      { id: 'y_volunteers', l: 'Еріктілер саны', u: 'адам', t: 'int', req: 0 },
      { id: 'y_volunteer_hours', l: 'Еріктілердің жұмыс сағаттары', u: 'сағат', t: 'dec', req: 0 },
      { id: 'y_payroll', l: 'Еңбекақы қоры', u: 'теңге', t: 'dec', req: 0 },
      { id: 'y_sponsorship', l: 'Демеушілік және гранттар', u: 'теңге', t: 'dec', req: 0 }] }
  ]
};
Object.keys(RPT_FORMS).forEach(k => { RPT_FORMS[k].push({ t: 'Есепті толтырған', f: [RPT_REPORTER] }); });
/** Есептелетін көрсеткіштер (жылдық): num/den – атауы, бөлгіш бос немесе 0 болса «–» */
const RPT_CALC = [
  { id: 'c_reading', l: 'Оқылу', d: 'жылдық кітап беру / оқырмандар' },
  { id: 'c_turnover', l: 'Айналымдылық', d: 'жылдық кітап беру / қор көлемі' },
  { id: 'c_attendance', l: 'Келу', d: 'жылдық келушілер / оқырмандар' },
  { id: 'c_supply', l: 'Кітаппен қамтамасыз ету', d: 'қор көлемі / оқырмандар' },
  { id: 'c_coverage', l: 'Тұрғындарды қамту, %', d: 'оқырмандар / тұрғындар × 100' },
  { id: 'c_per_librarian', l: 'Бір кітапханашыға келетін оқырман', d: 'оқырмандар / кітапханашы мамандар' }
];

/** Барлық өріс (cond өрісінің иә/жоқ бөлігі «_has» деп жеке сақталады) */
function rptFields_(ptype) { return [].concat.apply([], RPT_FORMS[ptype].map(s => s.f)); }
function rptStoreIds_(ptype) {
  const out = [];
  rptFields_(ptype).forEach(x => { if (x.t === 'cond') out.push(x.id + '_has'); out.push(x.id); });
  return out;
}

// ───────── Кезеңдер мен мерзімдер ─────────
function rptDeadlines_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('rpt_dl');
  if (hit) return JSON.parse(hit);
  const sh = cabSheet_(RPT.SH_DEADLINES, ['Кілт', 'Мән', 'Түсініктеме']);
  let vals = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues() : [];
  const have = vals.map(r => r[0]);
  const add = RPT_DEADLINE_DEFAULT.filter(r => have.indexOf(r[0]) < 0);
  if (add.length) { writeRows_(sh, sh.getLastRow() + 1, add); vals = vals.concat(add); }
  const o = {};
  vals.forEach(r => { o[r[0]] = String(r[1]).trim(); });
  const out = { month_day: Math.min(28, Math.max(1, Number(o.month_day) || 5)), quarter_day: Math.min(28, Math.max(1, Number(o.quarter_day) || 10)),
                year_date: /^\d{2}-\d{2}$/.test(o.year_date) ? o.year_date : '01-15' };
  cache.put('rpt_dl', JSON.stringify(out), 3600);
  return out;
}
function rptDeadlinesSave_(u, b) {
  cabNeed_(u, 'admin');
  const md = Number(b.month_day), qd = Number(b.quarter_day), yd = String(b.year_date || '').trim();
  if (!(md >= 1 && md <= 28) || !(qd >= 1 && qd <= 28)) return { ok: false, error: 'invalid', msg: 'Күн 1-ден 28-ге дейін болуы керек' };
  if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d)$/.test(yd)) return { ok: false, error: 'invalid', msg: 'Жылдық есеп мерзімі АА-КК түрінде болуы керек (мысалы, 01-15)' };
  const old = rptDeadlines_();
  const sh = cabSheet_(RPT.SH_DEADLINES, ['Кілт', 'Мән', 'Түсініктеме']);
  const rows = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getDisplayValues().map(r => r[0]);
  [['month_day', String(md)], ['quarter_day', String(qd)], ['year_date', yd]].forEach(p => {
    const i = rows.indexOf(p[0]);
    if (i >= 0) sh.getRange(i + 2, 2).setNumberFormat('@').setValue(p[1]);
  });
  CacheService.getScriptCache().remove('rpt_dl');
  cabLogAppend_(u, [{ lib: null, year: '', quarter: 0, field: 'Тапсыру мерзімдері',
    old: old.month_day + ' / ' + old.quarter_day + ' / ' + old.year_date, val: md + ' / ' + qd + ' / ' + yd, action: 'Мерзімдер өзгертілді' }]);
  return { ok: true, deadlines: rptDeadlines_() };
}
/** Кезеңді тексеру: {ptype, period, year, label, prev, deadline (yyyy-MM-dd)} */
function rptPeriod_(ptype, period) {
  ptype = String(ptype || ''); period = String(period || '').trim();
  if (!RPT_FORMS[ptype]) throw cabErr_('invalid', 'Есеп түрі белгісіз');
  const now = new Date(), cy = now.getFullYear(), cm = now.getMonth() + 1, cq = Math.floor(now.getMonth() / 3) + 1;
  const dl = rptDeadlines_(), p2 = n => ('0' + n).slice(-2);
  const date = (y, m, d) => y + '-' + p2(m) + '-' + p2(d);
  let m;
  if (ptype === 'month') {
    m = period.match(/^(\d{4})-(\d{2})$/);
    if (!m) throw cabErr_('invalid', 'Ай дұрыс емес');
    const y = +m[1], mo = +m[2];
    if (mo < 1 || mo > 12 || y < RPT.START_YEAR || y * 100 + mo > cy * 100 + cm) throw cabErr_('invalid', 'Бұл айға есеп енгізуге болмайды');
    const ny = mo === 12 ? y + 1 : y, nm = mo === 12 ? 1 : mo + 1;
    return { ptype: ptype, period: period, year: y, month: mo, label: y + ' ж. ' + RPT_MONTHS[mo - 1],
             prev: mo === 1 ? (y - 1) + '-12' : y + '-' + p2(mo - 1), deadline: date(ny, nm, dl.month_day) };
  }
  if (ptype === 'quarter' || ptype === 'passport') {
    m = period.match(/^(\d{4})-Q([1-4])$/);
    if (!m) throw cabErr_('invalid', 'Тоқсан дұрыс емес');
    const y = +m[1], q = +m[2];
    if (y < RPT.START_YEAR || y * 10 + q > cy * 10 + cq) throw cabErr_('invalid', 'Бұл тоқсанға есеп енгізуге болмайды');
    const ny = q === 4 ? y + 1 : y, nm = q === 4 ? 1 : q * 3 + 1;
    return { ptype: ptype, period: period, year: y, quarter: q, label: y + ' ж. ' + Q_ROMAN[q] + ' тоқсан',
             prev: q === 1 ? (y - 1) + '-Q4' : y + '-Q' + (q - 1), deadline: date(ny, nm, dl.quarter_day) };
  }
  m = period.match(/^(\d{4})$/);
  if (!m) throw cabErr_('invalid', 'Жыл дұрыс емес');
  const y = +m[1];
  if (y < RPT.START_YEAR || y > cy) throw cabErr_('invalid', 'Бұл жылға есеп енгізуге болмайды');
  return { ptype: ptype, period: period, year: y, label: y + ' жыл', prev: String(y - 1), deadline: (y + 1) + '-' + dl.year_date };
}
function rptYearOf_(period) { return Number(String(period).slice(0, 4)); }
function rptKey_(lib, ptype, period) { return lib + '|' + ptype + '|' + period; }
function rptToday_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Almaty', 'yyyy-MM-dd'); }

// ───────── Жылдық файл ─────────
/** {ss, vsh, ssh} немесе null (create=false, файл жоқ болса) */
function rptFile_(year, create) {
  const props = PropertiesService.getScriptProperties(), key = 'rpt_file_' + year;
  let id = props.getProperty(key), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    if (!create) return null;
    ss = SpreadsheetApp.create(RPT.FILE_PREFIX + year);
    props.setProperty(key, ss.getId());
  }
  const sheet = (name, cols) => {
    let sh = ss.getSheetByName(name);
    if (!sh) {
      const blank = ss.getSheets().find(s => s.getLastRow() === 0 && /^(Sheet|Лист|Парақ)\s?1$/.test(s.getName()));
      sh = blank ? blank.setName(name) : ss.insertSheet(name);
      if (sh.getMaxColumns() < cols.length) sh.insertColumnsAfter(sh.getMaxColumns(), cols.length - sh.getMaxColumns());
      sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#0A5BFF').setFontColor('#FFFFFF');
      sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
      sh.setFrozenRows(1);
    }
    return sh;
  };
  return { ss: ss, vsh: sheet(RPT.SH_VALUES, RPT_VCOLS), ssh: sheet(RPT.SH_STATUS, RPT_SCOLS) };
}
/** «Есеп күйлері»: {key: {...бағандар, status (код), _row}} (кэштеледі) */
function rptStatusAll_(year) {
  const cache = CacheService.getScriptCache(), ck = 'rpt_st_' + year;
  const hit = cacheBigGet_(cache, ck);
  if (hit) return hit;
  const F = rptFile_(year, false), out = {};
  if (F && F.ssh.getLastRow() >= 2) {
    F.ssh.getRange(2, 1, F.ssh.getLastRow() - 1, RPT_SCOLS.length).getDisplayValues().forEach((r, i) => {
      if (!r[0]) return;
      const o = { _row: i + 2 };
      RPT_SCOLS.forEach((c, j) => { o[c] = r[j]; });
      o.status = RPT_ST_CODE[o.status] || o.status;
      out[r[0]] = o;
    });
  }
  cacheBigPut_(cache, ck, out, 1800);
  return out;
}
function rptClearCache_(year) {
  const c = CacheService.getScriptCache();
  c.removeAll(['rpt_st_' + year + '_n', 'rpt_bin_n']);
  const idx = Number(c.get('rpt_v_ver_' + year) || 0);
  c.put('rpt_v_ver_' + year, String(idx + 1), 21600);         // жиынтық кэшінің нұсқасы
}
/** Бір есептің мәндері: {field: {value, row}} */
function rptValues_(F, key) {
  const out = {};
  if (!F || F.vsh.getLastRow() < 2) return out;
  const col = RPT_VCOLS.indexOf('report_key') + 1, last = F.vsh.getLastRow();
  F.vsh.getRange(2, col, last - 1, 1).createTextFinder(key).matchEntireCell(true).findAll().forEach(c => {
    const r = F.vsh.getRange(c.getRow(), 1, 1, RPT_VCOLS.length).getDisplayValues()[0];
    if (r[RPT_VCOLS.length - 1] !== key) return;
    out[r[4]] = { value: r[5], row: c.getRow() };
  });
  return out;
}
const rptPlain_ = o => { const v = {}; Object.keys(o || {}).forEach(k => { v[k] = o[k].value; }); return v; };
/** Кітапхананың соңғы белгілі БСН-ы (паспорт есептерінен) */
function rptBinOf_(libId) {
  const cache = CacheService.getScriptCache(), map = cacheBigGet_(cache, 'rpt_bin') || null;
  if (map && map[libId] !== undefined) return map[libId];
  const all = map || {};
  const cy = new Date().getFullYear();
  for (let y = cy; y >= RPT.START_YEAR; y--) {
    const st = rptStatusAll_(y);
    Object.keys(st).forEach(k => {
      const o = st[k];
      if (o.period_type === 'passport' && o.library_bin && (!all[o.lib_id] || all['_p' + o.lib_id] < o.period)) {
        all[o.lib_id] = o.library_bin; all['_p' + o.lib_id] = o.period;
      }
    });
  }
  if (all[libId] === undefined) all[libId] = '';
  cacheBigPut_(cache, 'rpt_bin', all, 21600);
  return all[libId];
}

// ───────── Тексеру ─────────
const rptEmpty_ = v => v == null || String(v).trim() === '';
/**
 * Мәндерді тексеру → {vals, errors}. submit=true – міндетті өрістер толтырылуы керек.
 * ctx.q4staff – IV тоқсандағы нақты қызметкерлер (жылдық тексеру үшін)
 */
function rptValidate_(ptype, values, submit, ctx) {
  const vals = {}, errors = {}, src = values || {};
  const cy = new Date().getFullYear();
  rptFields_(ptype).forEach(x => {
    const raw = String(src[x.id] == null ? '' : src[x.id]).replace(/ /g, ' ').trim();
    if (x.t === 'cond') {
      const has = String(src[x.id + '_has'] || '').trim().toLowerCase();
      vals[x.id + '_has'] = has === 'иә' || has === 'жоқ' ? has : '';
      if (!vals[x.id + '_has']) { vals[x.id] = ''; if (submit && x.req) errors[x.id] = 'Иә немесе Жоқ деп таңдаңыз'; return; }
      if (has === 'жоқ') { vals[x.id] = ''; return; }
      const n = cabNum_(raw, false);
      if (rptEmpty_(raw)) { vals[x.id] = ''; if (submit) errors[x.id] = '«Иә» таңдалса, санын жазу міндетті'; return; }
      if (n === null) errors[x.id] = 'Бүтін сан енгізіңіз (0 немесе одан көп)'; else vals[x.id] = String(n);
      return;
    }
    if (rptEmpty_(raw)) { vals[x.id] = ''; if (submit && x.req) errors[x.id] = 'Міндетті өріс'; return; }
    switch (x.t) {
      case 'text': vals[x.id] = raw.slice(0, 1000); return;
      case 'url': vals[x.id] = raw.slice(0, 500); return;
      case 'bin': if (!/^\d{12}$/.test(raw.replace(/\s/g, ''))) errors[x.id] = 'БСН 12 цифрдан тұруы керек'; else vals[x.id] = raw.replace(/\s/g, ''); return;
      case 'kato': if (!/^\d{9}$/.test(raw.replace(/\s/g, ''))) errors[x.id] = 'ӘАОЖ коды 9 цифрдан тұруы керек'; else vals[x.id] = raw.replace(/\s/g, ''); return;
      case 'email': if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) errors[x.id] = 'E-mail дұрыс емес'; else vals[x.id] = raw; return;
      case 'year': { const n = Number(raw); if (!/^\d{4}$/.test(raw) || n < 1800 || n > cy) errors[x.id] = 'Жылды 4 санмен жазыңыз'; else vals[x.id] = raw; return; }
      case 'yn': case 'sel': {
        const opt = x.t === 'yn' ? ['иә', 'жоқ'] : x.opt, hit = opt.find(o => o.toLowerCase() === raw.toLowerCase());
        if (!hit) errors[x.id] = 'Тізімнен таңдаңыз'; else vals[x.id] = hit; return;
      }
      case 'multi': {
        const parts = raw.split(/\s*;\s*/).filter(Boolean), bad = parts.filter(p => x.opt.indexOf(p) < 0);
        if (bad.length) errors[x.id] = 'Тізімнен таңдаңыз'; else vals[x.id] = parts.join('; '); return;
      }
      case 'pair': {
        const p = raw.split(/\s*\/\s*/);
        if (p.length !== 2 || x.opt[0].indexOf(p[0]) < 0 || x.opt[1].indexOf(p[1]) < 0) {
          if (submit && x.req) errors[x.id] = 'Екі тізімнен де таңдаңыз'; else vals[x.id] = '';
        } else vals[x.id] = p[0] + ' / ' + p[1];
        return;
      }
      default: {
        const n = cabNum_(raw, x.t === 'dec');
        if (n === null) errors[x.id] = x.t === 'dec' ? 'Сан енгізіңіз (0 немесе одан көп, бөлшек болса үтірмен)' : 'Бүтін сан енгізіңіз (0 немесе одан көп)';
        else if (n > RPT.MAX) errors[x.id] = 'Мән тым үлкен';
        else vals[x.id] = String(Math.round(n * 100) / 100);
      }
    }
  });
  rptFields_(ptype).forEach(x => {
    if (!x.of || errors[x.id] || errors[x.of] || rptEmpty_(vals[x.id]) || rptEmpty_(vals[x.of])) return;
    if (Number(vals[x.id]) > Number(vals[x.of])) errors[x.id] = '«Соның ішінде» мәні жалпы саннан аспауы керек';
  });
  if (ptype === 'year') {
    const parts = ['y_fund_books', 'y_fund_periodicals', 'y_fund_av', 'y_fund_electronic'];
    if (!rptEmpty_(vals.y_fund_total) && parts.every(p => !errors[p])) {
      const s = parts.reduce((a, p) => a + (rptEmpty_(vals[p]) ? 0 : Number(vals[p])), 0);
      if (s > Number(vals.y_fund_total)) errors.y_fund_books = 'Қор түрлерінің қосындысы (' + s + ') жалпы қордан аспауы керек';
    }
    const q4 = ctx && ctx.q4staff;
    if (!rptEmpty_(q4) && !rptEmpty_(vals.y_staff_librarians) && Number(vals.y_staff_librarians) > Number(q4))
      errors.y_staff_librarians = 'Кітапханашы мамандар IV тоқсандағы нақты қызметкерлер санынан (' + q4 + ') аспауы керек';
  }
  return { vals: vals, errors: errors };
}
/** Өткен кезеңмен салыстыру: 50%-дан көп өзгерген сандық өрістер (бұғаттамайды) */
function rptWarn_(ptype, vals, prev, isJanuary) {
  const out = [];
  if (!prev) return out;
  rptFields_(ptype).forEach(x => {
    if (['int', 'dec', 'cond'].indexOf(x.t) < 0 || (isJanuary && x.h === 'cum')) return;
    const a = cabNum_(vals[x.id], true), b = cabNum_(prev[x.id], true);
    if (a === null || b === null || b === 0) return;
    if (Math.abs(a - b) / b > RPT.WARN) out.push(x.id);
  });
  return out;
}

// ───────── Бір есепті оқу ─────────
function rptCanApprove_(u, m) { return cabCanApprove_(u, m); }
function rptPrefill_(m, ptype, F, P) {
  if (ptype !== 'passport') return {};
  // алдыңғы тоқсандардағы ең соңғы паспорт
  for (let y = P.year; y >= RPT.START_YEAR; y--) {
    const st = rptStatusAll_(y), F2 = y === P.year ? F : rptFile_(y, false);
    const prevs = Object.keys(st).map(k => st[k]).filter(o => o.lib_id === String(m.id) && o.period_type === 'passport' && o.period < P.period)
      .sort((a, b) => (a.period < b.period ? 1 : -1));
    if (prevs.length && F2) return rptPlain_(rptValues_(F2, prevs[0].report_key));
  }
  // «Тізімнен» бастапқы мәндер
  const p = passportById_(m.id), f = p && p.f ? p.f : {};
  const typeOf = { obl: 'облыстық', dist: 'аудандық', city: 'қалалық', rcity: 'қалалық', rural: 'ауылдық' }[m.st] || '';
  const cat = String(m.cat || '').toLowerCase();
  const yr = String(f['2.1'] || '').match(/\d{4}/);
  return { p_name: f['1.1'] || m.name, p_address: f['1.3'] || '', p_phone: f['1.4'] || '', p_email: String(f['1.5'] || '').split(/[\s\/,;]+/)[0] || '',
           p_website: f['1.6'] || '', p_head: f['5.2'] || '', p_year_founded: yr ? yr[0] : '',
           p_region: [m.region, m.district].filter(Boolean).join(', '),
           p_type: cat.indexOf('балалар') > -1 ? 'балалар' : cat.indexOf('жасөспірім') > -1 ? 'жасөспірімдер' : typeOf,
           p_settlement: m.st === 'rural' ? 'ауыл' : (['obl', 'city', 'rcity', 'rep'].indexOf(m.st) > -1 ? 'қала' : ''),
           p_founder: m.st === 'rep' ? 'ҚР Мәдениет және ақпарат министрлігі' : 'Жергілікті атқарушы орган (әкімдік)' };
}
function rptGet_(u, b) {
  const m = cabLibOr403_(u, b.id), P = rptPeriod_(b.ptype, b.period);
  const F = rptFile_(P.year, false), key = rptKey_(m.id, P.ptype, P.period);
  const st = rptStatusAll_(P.year)[key] || null;
  const cur = F ? rptPlain_(rptValues_(F, key)) : {};
  const py = rptYearOf_(P.prev), PF = py === P.year ? F : rptFile_(py, false);
  const prevSt = py >= RPT.START_YEAR ? (rptStatusAll_(py)[rptKey_(m.id, P.ptype, P.prev)] || null) : null;
  const prev = prevSt && PF ? rptPlain_(rptValues_(PF, prevSt.report_key)) : null;
  const canAp = rptCanApprove_(u, m);
  const status = st ? st.status : '';
  const out = { ok: true, lib: m, ptype: P.ptype, period: P.period, label: P.label, deadline: P.deadline, today: rptToday_(),
    status: status, meta: st ? rptPubSt_(st) : null, values: cur, prev: prev, prevPeriod: P.prev, prevStatus: prevSt ? prevSt.status : '',
    prefill: st ? {} : rptPrefill_(m, P.ptype, F, P), bin: rptBinOf_(m.id),
    canApprove: canAp, canEdit: !st || status === 'draft' || status === 'returned' || canAp };
  if (P.ptype === 'year') {
    const ctx = rptYearCtx_(F, m.id, P.year);
    out.q4staff = ctx.q4staff;
    out.calc = rptCalcLib_(ctx, cur);
    out.months = ctx.months;
  }
  return out;
}
function rptPubSt_(o) {
  return { status: o.status, reporter: o.reporter, created_at: o.created_at, updated_at: o.updated_at, updated_by: o.updated_by,
           submitted_at: o.submitted_at, submitted_by: o.submitted_by, reviewed_at: o.reviewed_at, reviewed_by: o.reviewed_by,
           comment: o.comment, warnings: o.warnings, bin: o.library_bin };
}
/** Жылдық есеп үшін: 12 айдың қабылданған мәндері, IV тоқсандағы қызметкерлер */
function rptYearCtx_(F, libId, year) {
  const st = rptStatusAll_(year), out = { months: {}, q4staff: '' };
  if (!F) return out;
  for (let mo = 1; mo <= 12; mo++) {
    const per = year + '-' + ('0' + mo).slice(-2), o = st[rptKey_(libId, 'month', per)];
    if (o && o.status === 'accepted') {
      const v = rptPlain_(rptValues_(F, o.report_key));
      out.months[mo] = { m_loans: v.m_loans || '', m_visits: v.m_visits || '', m_users_total: v.m_users_total || '' };
    }
  }
  const q4 = st[rptKey_(libId, 'quarter', year + '-Q4')];
  if (q4 && q4.status !== 'draft') out.q4staff = rptPlain_(rptValues_(F, q4.report_key)).q_staff_actual || '';
  return out;
}
/** Бір кітапхананың есептелетін көрсеткіштері (тек қабылданған айлар; оқырмандар – желтоқсан) */
function rptCalcParts_(months, yv) {
  const sum = k => { let s = 0, any = false; Object.keys(months || {}).forEach(mo => { const n = cabNum_(months[mo][k], true); if (n !== null) { s += n; any = true; } }); return any ? s : null; };
  const dec = months && months[12] ? cabNum_(months[12].m_users_total, true) : null;
  const n = k => cabNum_(yv && yv[k], true);
  return { loans: sum('m_loans'), visits: sum('m_visits'), readers: dec, fund: n('y_fund_total'), pop: n('y_population'), libr: n('y_staff_librarians') };
}
function rptCalcFrom_(p) {
  const div = (a, b, k) => (a === null || b === null || !b) ? '–' : String(Math.round(a / b * (k || 1) * 100) / 100);
  return { c_reading: div(p.loans, p.readers), c_turnover: div(p.loans, p.fund), c_attendance: div(p.visits, p.readers),
           c_supply: div(p.fund, p.readers), c_coverage: div(p.readers, p.pop, 100), c_per_librarian: div(p.readers, p.libr) };
}
function rptCalcLib_(ctx, yv) { return rptCalcFrom_(rptCalcParts_(ctx.months, yv)); }

// ───────── Сақтау, қабылдау, қайтару ─────────
function rptSave_(u, b) {
  const m = cabLibOr403_(u, b.id), P = rptPeriod_(b.ptype, b.period);
  const op = String(b.op || ''), cache = CacheService.getScriptCache();
  if (op && cache.get('op_' + op)) return { ok: true, duplicate: true };
  const submit = b.mode !== 'draft';
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const F = rptFile_(P.year, true), key = rptKey_(m.id, P.ptype, P.period);
    const st = rptStatusAll_(P.year)[key] || null;
    const canAp = rptCanApprove_(u, m);
    if (st && (st.status === 'submitted' || st.status === 'accepted') && !canAp)
      return { ok: false, error: 'locked', msg: 'Жіберілген есепті өзгертуге болмайды. Әдіскер қайтарған соң түзете аласыз.' };
    const curMap = rptValues_(F, key), cur = rptPlain_(curMap);
    const ctx = P.ptype === 'year' ? rptYearCtx_(F, m.id, P.year) : null;
    const chk = rptValidate_(P.ptype, Object.assign({}, cur, b.values || {}), submit, ctx);
    if (Object.keys(chk.errors).length) return { ok: false, error: 'invalid', fields: chk.errors, msg: 'Өрістерді тексеріңіз' };
    const status = submit ? (canAp ? 'accepted' : 'submitted') : 'draft';
    const py = rptYearOf_(P.prev), PF = py === P.year ? F : rptFile_(py, false);
    const prevSt = py >= RPT.START_YEAR ? rptStatusAll_(py)[rptKey_(m.id, P.ptype, P.prev)] : null;
    const prev = prevSt && PF ? rptPlain_(rptValues_(PF, prevSt.report_key)) : null;
    const warns = rptWarn_(P.ptype, chk.vals, prev, P.ptype === 'month' && P.month === 1);
    const now = cabNow_(), who = u.full_name + (u.institution ? ', ' + u.institution : '');
    const bin = P.ptype === 'passport' ? (chk.vals.p_bin || rptBinOf_(m.id)) : rptBinOf_(m.id);
    const label = RPT_ST[status], ids = rptStoreIds_(P.ptype), byId = {};
    rptFields_(P.ptype).forEach(x => { byId[x.id] = x; if (x.t === 'cond') byId[x.id + '_has'] = { l: x.l + ' (иә/жоқ)' }; });
    const changes = [], appendRows = [], statusOnly = [];
    ids.forEach(id => {
      const v = chk.vals[id] == null ? '' : chk.vals[id], old = cur[id] == null ? '' : cur[id], ex = curMap[id];
      if (v !== old) changes.push({ lib: m, year: P.year, quarter: 0, field: RPT_TYPES[P.ptype] + ' ' + P.period + ' / ' + id + ' ' + byId[id].l, old: old, val: v,
                                    action: (st ? 'Өзгертілді' : 'Жаңа есеп') + ' / ' + label });
      if (ex) {
        if (v !== old) F.vsh.getRange(ex.row, 6, 1, 4).setNumberFormat('@').setValues([[v, label, who, now]]);
        else statusOnly.push(ex.row);
      } else if (v !== '') appendRows.push([String(m.id), bin, P.ptype, P.period, id, v, label, who, now, key]);
    });
    const prevStatus = st ? st.status : '';
    if (!changes.length && prevStatus === status) return { ok: true, nochange: true, status: status };
    if (statusOnly.length && prevStatus !== status) F.vsh.getRangeList(statusOnly.map(r => 'G' + r)).setValue(label);
    if (appendRows.length) writeRows_(F.vsh, F.vsh.getLastRow() + 1, appendRows);
    if (!changes.length) changes.push({ lib: m, year: P.year, quarter: 0, field: RPT_TYPES[P.ptype] + ' ' + P.period + ' / Күйі', old: RPT_ST[prevStatus] || '', val: label, action: label });
    // «Есеп күйлері»
    const row = st ? RPT_SCOLS.map(c => c === 'status' ? RPT_ST[st.status] || st.status : (st[c] == null ? '' : st[c])) : RPT_SCOLS.map(() => '');
    const set = (c, v) => { row[RPT_SCOLS.indexOf(c)] = v; };
    set('report_key', key); set('lib_id', String(m.id)); set('library_bin', bin); set('period_type', P.ptype); set('period', P.period);
    set('status', label); set('reporter', chk.vals.p_reporter || ''); set('updated_at', now); set('updated_by', who);
    if (!st) set('created_at', now);
    if (submit) { set('submitted_at', now); set('submitted_by', who); set('comment', ''); }
    if (status === 'accepted') { set('reviewed_at', now); set('reviewed_by', who); }
    else if (status === 'draft') { set('reviewed_at', ''); set('reviewed_by', ''); }
    set('warnings', warns.join(', '));
    writeRows_(F.ssh, st ? st._row : F.ssh.getLastRow() + 1, [row]);
    cabLogAppend_(u, changes.slice(0, 200), op);
    if (op) cache.put('op_' + op, '1', 21600);
    rptClearCache_(P.year);
    return { ok: true, status: status, warnings: warns, changed: changes.length, updated_at: now };
  } finally { lock.releaseLock(); }
}
function rptReview_(u, b) {
  const m = cabLibOr403_(u, b.id), P = rptPeriod_(b.ptype, b.period);
  if (!rptCanApprove_(u, m)) throw cabErr_('forbidden', 'Бұл есепті қабылдауға рұқсатыңыз жоқ');
  const accept = b.decision === 'accept', comment = String(b.comment || '').trim().slice(0, 500);
  if (!accept && !comment) return { ok: false, error: 'invalid', msg: 'Қайтару себебін (ескертуді) жазыңыз' };
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const F = rptFile_(P.year, false), key = rptKey_(m.id, P.ptype, P.period);
    const st = F ? rptStatusAll_(P.year)[key] : null;
    if (!st) throw cabErr_('not_found', 'Бұл кезеңге есеп жоқ');
    if (accept && st.status === 'accepted') return { ok: true, nochange: true, status: 'accepted' };
    if (accept && st.status !== 'submitted') return { ok: false, error: 'invalid', msg: 'Тек жіберілген есепті қабылдауға болады' };
    if (!accept && st.status !== 'submitted' && st.status !== 'accepted') return { ok: false, error: 'invalid', msg: 'Тек жіберілген немесе қабылданған есепті қайтаруға болады' };
    const curMap = rptValues_(F, key);
    if (accept) {
      const ctx = P.ptype === 'year' ? rptYearCtx_(F, m.id, P.year) : null;
      const chk = rptValidate_(P.ptype, rptPlain_(curMap), true, ctx);
      if (Object.keys(chk.errors).length) return { ok: false, error: 'invalid', fields: chk.errors, msg: 'Есеп толық емес: қабылдауға болмайды' };
    }
    const status = accept ? 'accepted' : 'returned', label = RPT_ST[status], now = cabNow_(), who = u.full_name + (u.institution ? ', ' + u.institution : '');
    const rows = Object.keys(curMap).map(k => curMap[k].row);
    if (rows.length) F.vsh.getRangeList(rows.map(r => 'G' + r)).setValue(label);
    const c = col => RPT_SCOLS.indexOf(col) + 1, cell = (col, v) => F.ssh.getRange(st._row, c(col)).setNumberFormat('@').setValue(String(v));
    cell('status', label); cell('reviewed_at', now); cell('reviewed_by', who); cell('comment', accept ? '' : comment);
    cabLogAppend_(u, [{ lib: m, year: P.year, quarter: 0, field: RPT_TYPES[P.ptype] + ' ' + P.period + ' / Күйі', old: RPT_ST[st.status] || '',
                        val: label + (comment ? ': ' + comment : ''), action: label }]);
    rptClearCache_(P.year);
    return { ok: true, status: status };
  } finally { lock.releaseLock(); }
}

// ───────── Тізім, кезек, жиынтық ─────────
/** Кезең бойынша кітапханалар және есеп күйі (тапсырды / тапсырмады / мерзімі өтті) */
function rptList_(u, b) {
  const P = rptPeriod_(b.ptype, b.period), st = rptStatusAll_(P.year), today = rptToday_();
  const late = today > P.deadline;
  const libs = cabScopeLibs_(u).map(m => {
    const o = st[rptKey_(m.id, P.ptype, P.period)];
    const s = o ? o.status : '';
    return { id: m.id, name: m.name, region: m.region, district: m.district, st: m.st, unit: m.unit, lvl: m.lvl,
             status: s, overdue: late && s !== 'submitted' && s !== 'accepted', updated_at: o ? o.updated_at : '',
             updated_by: o ? o.updated_by : '', submitted_at: o ? o.submitted_at : '', comment: o ? o.comment : '', warnings: o ? o.warnings : '' };
  }).sort((a, c) => a.lvl - c.lvl || (a.district > c.district ? 1 : a.district < c.district ? -1 : 0) || (a.name > c.name ? 1 : -1));
  return { ok: true, ptype: P.ptype, period: P.period, label: P.label, deadline: P.deadline, today: today, libs: libs };
}
/** Қабылдауды күтіп тұрған есептер */
function rptQueue_(u) {
  const meta = cabLibMeta_(), cy = new Date().getFullYear(), rows = [];
  [cy, cy - 1].filter(y => y >= RPT.START_YEAR).forEach(y => {
    const st = rptStatusAll_(y);
    Object.keys(st).forEach(k => {
      const o = st[k];
      if (o.status !== 'submitted') return;
      const m = meta[String(o.lib_id)];
      if (!m || !rptCanApprove_(u, m)) return;
      rows.push({ id: m.id, name: m.name, region: m.region, district: m.district, ptype: o.period_type, period: o.period,
                  submitted_at: o.submitted_at, submitted_by: o.submitted_by, warnings: o.warnings });
    });
  });
  rows.sort((a, c) => (a.submitted_at > c.submitted_at ? 1 : -1));
  return { ok: true, rows: rows };
}
/** Кезеңнің барлық мәні: {lib_id: {status, v:{field: value}}} (жылдық есепте айлар да қосылады) */
function rptPeriodValues_(year, ptype, period) {
  const cache = CacheService.getScriptCache(), ver = cache.get('rpt_v_ver_' + year) || '0';
  const ck = 'rpt_v_' + ver + '_' + ptype + '_' + period;
  const hit = cacheBigGet_(cache, ck);
  if (hit) return hit;
  const F = rptFile_(year, false), out = { rep: {}, months: {} };
  if (F && F.vsh.getLastRow() >= 2) {
    const data = F.vsh.getRange(2, 1, F.vsh.getLastRow() - 1, 7).getDisplayValues();
    data.forEach(r => {
      if (r[2] === ptype && r[3] === period) {
        const o = out.rep[r[0]] = out.rep[r[0]] || {};
        o[r[4]] = r[5];
      } else if (ptype === 'year' && r[2] === 'month' && r[3].indexOf(year + '-') === 0 && RPT_ST_CODE[r[6]] === 'accepted'
                 && ['m_loans', 'm_visits', 'm_users_total'].indexOf(r[4]) > -1) {
        const mo = Number(r[3].slice(5)), L = out.months[r[0]] = out.months[r[0]] || {};
        (L[mo] = L[mo] || {})[r[4]] = r[5];
      }
    });
  }
  cacheBigPut_(cache, ck, out, 1800);
  return out;
}
/**
 * Жиынтық: b.unit бос болса – облыстар (республика деңгейі), облыс болса – аудандар/қалалар, аудан болса – кітапханалар.
 * Сандар тек қабылданған есептерден қосылады. Бос мән нөл деп саналмайды (n – мәні бар кітапханалар саны).
 */
function rptSummary_(u, b) {
  const P = rptPeriod_(b.ptype, b.period), st = rptStatusAll_(P.year), today = rptToday_(), late = today > P.deadline;
  let libs = cabScopeLibs_(u);
  const unit = String(b.unit || '');
  if (unit) libs = libs.filter(m => m.unit === unit || m.oblast === unit || (unit === 'KZ' && m.unit === 'KZ'));
  const by = !unit ? (cabFull_(u) ? 'oblast' : (u.role === 'oblast' || u.role === 'city' ? 'unit' : 'lib')) : (unit.indexOf('D:') === 0 || unit === 'KZ' ? 'lib' : 'unit');
  const PV = rptPeriodValues_(P.year, P.ptype, P.period);
  const numIds = rptFields_(P.ptype).filter(x => ['int', 'dec', 'cond'].indexOf(x.t) > -1).map(x => x.id);
  const groupOf = m => by === 'oblast' ? (m.oblast || 'KZ') : by === 'unit' ? m.unit : String(m.id);
  const nameOf = (m, g) => by === 'oblast' ? (g === 'KZ' ? 'Республикалық деңгей' : cabUnitName_(g)) : by === 'unit' ? (m.district || m.region || cabUnitName_(g)) : m.name;
  const blank = () => ({ libs: 0, accepted: 0, submitted: 0, draft: 0, none: 0, overdue: 0, sums: {}, n: {}, parts: { loans: 0, visits: 0, readers: 0, fund: 0, pop: 0, libr: 0 }, pn: {} });
  const groups = {}, total = blank(), rows = [];
  const addParts = (G, p) => {
    // қатынас тек екі құрамдас бөлігі де бар кітапханалар бойынша есептеледі
    [['loans', 'readers'], ['loans', 'fund'], ['visits', 'readers'], ['fund', 'readers'], ['readers', 'pop'], ['readers', 'libr']].forEach(pr => {
      if (p[pr[0]] === null || p[pr[1]] === null) return;
      const k = pr[0] + '/' + pr[1], o = G.pn[k] = G.pn[k] || [0, 0];
      o[0] += p[pr[0]]; o[1] += p[pr[1]];
    });
  };
  libs.forEach(m => {
    const g = groupOf(m), G = groups[g] = groups[g] || Object.assign(blank(), { id: g, name: nameOf(m, g) });
    const o = st[rptKey_(m.id, P.ptype, P.period)], s = o ? o.status : '';
    [G, total].forEach(T => {
      T.libs++;
      if (s === 'accepted') T.accepted++; else if (s === 'submitted') T.submitted++; else if (s) T.draft++; else T.none++;
      if (late && s !== 'submitted' && s !== 'accepted') T.overdue++;
    });
    const v = PV.rep[String(m.id)] || {};
    if (s === 'accepted') {
      numIds.forEach(id => {
        const n = cabNum_(v[id], true);
        if (n === null) return;
        [G, total].forEach(T => { T.sums[id] = (T.sums[id] || 0) + n; T.n[id] = (T.n[id] || 0) + 1; });
      });
      if (P.ptype === 'year') { const p = rptCalcParts_(PV.months[String(m.id)] || {}, v); addParts(G, p); addParts(total, p); }
    }
    rows.push({ id: m.id, name: m.name, region: m.region, district: m.district, st: m.st, status: s, updated_at: o ? o.updated_at : '',
                updated_by: o ? o.updated_by : '', reporter: o ? o.reporter : '', reviewed_by: o ? o.reviewed_by : '', bin: o ? o.library_bin : '',
                v: (s && s !== 'draft') ? v : {},
                calc: P.ptype === 'year' && s === 'accepted' ? rptCalcFrom_(rptCalcParts_(PV.months[String(m.id)] || {}, v)) : null });
  });
  const calcOf = G => {
    const r = k => (G.pn[k] && G.pn[k][1]) ? G.pn[k][0] / G.pn[k][1] : null, f = (x, k) => x === null ? '–' : String(Math.round(x * (k || 1) * 100) / 100);
    return { c_reading: f(r('loans/readers')), c_turnover: f(r('loans/fund')), c_attendance: f(r('visits/readers')),
             c_supply: f(r('fund/readers')), c_coverage: f(r('readers/pop'), 100), c_per_librarian: f(r('readers/libr')) };
  };
  const out = Object.keys(groups).map(k => groups[k]).sort((a, c) => (a.name > c.name ? 1 : -1));
  if (P.ptype === 'year') { out.forEach(G => { G.calc = calcOf(G); }); total.calc = calcOf(total); }
  out.forEach(G => { delete G.parts; delete G.pn; }); delete total.parts; delete total.pn;
  return { ok: true, ptype: P.ptype, period: P.period, label: P.label, deadline: P.deadline, today: today, by: by, unit: unit,
           groups: out, total: total, libs: b.withLibs ? rows : undefined };
}

// ───────── API ─────────
function rptMeta_() {
  return { forms: RPT_FORMS, types: RPT_TYPES, statuses: RPT_ST, calc: RPT_CALC, deadlines: rptDeadlines_(), start: RPT.START_YEAR, months: RPT_MONTHS };
}
function rptDispatch_(u, b, a) {
  switch (a) {
    case 'rptMeta': return Object.assign({ ok: true }, rptMeta_());
    case 'rptList': return rptList_(u, b);
    case 'rptGet': return rptGet_(u, b);
    case 'rptSave': return rptSave_(u, b);
    case 'rptReview': return rptReview_(u, b);
    case 'rptQueue': return rptQueue_(u);
    case 'rptSummary': return rptSummary_(u, b);
    case 'rptDeadlinesSave': return rptDeadlinesSave_(u, b);
    default: throw cabErr_('bad_action', 'Белгісіз әрекет');
  }
}
