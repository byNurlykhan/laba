/**
 * ═══════════════════════════════════════════════════════════════
 *  LABA: айлық, тоқсандық, жылдық есеп және паспорт (2026)
 *  Код.gs-тегі кабинет көмекшілерін қолданады (рұқсат, журнал, кэш).
 *
 *  Есептер 72 көрсеткіштен тұрады, олар 9 блокқа бөлінген
 *  («Кітапханалар паспортына енгізілетін есептер тізімі», 2026 жылғы 2 желтоқсан).
 *
 *  Сақтау:
 *   • «Лаба база» кестесіндегі «Мерзімдер» парағы: тапсыру мерзімдері (әкімші баптайды).
 *   • Әр есеп түріне әр жылға жеке файл:
 *       «Лаба айлық есептер ЖЖЖЖ»     – әр айға бір парақ (Қаңтар … Желтоқсан);
 *       «Лаба тоқсандық есептер ЖЖЖЖ» – I, II, III, IV тоқсан парақтары;
 *       «Лаба жылдық есептер ЖЖЖЖ»    – бір парақ;
 *       «Лаба паспорттар ЖЖЖЖ»        – әр тоқсанға бір парақ (паспорт тоқсан сайын расталады).
 *   • Бір жол = бір кітапхананың бір есебі. 1-жол – жүйелік кодтар, 2-жол – қазақша атаулар,
 *     деректер 3-жолдан басталады. Бағандар кодпен табылады: жаңа көрсеткіш соңына қосылады,
 *     бар бағандар жылжымайды, аты өзгермейді.
 *  Кітапхана тұрақты ішкі №-мен (lib_id) танылады, БСН әр жолда жеке сақталады.
 *  Бос мән «мәлімет жоқ» дегенді білдіреді, 0 – «нөл». Бос мән жиынтықта нөл деп саналмайды.
 * ═══════════════════════════════════════════════════════════════
 */
const RPT = { SH_DEADLINES: 'Мерзімдер', START_YEAR: 2026, MAX: 1e12, WARN: 0.5, ROWS: 4500, PREFIX: null };
const RPT_BOOKS = { month: 'Лаба айлық есептер ', quarter: 'Лаба тоқсандық есептер ', year: 'Лаба жылдық есептер ', passport: 'Лаба паспорттар ' };
const RPT_META = [
  ['lib_id', 'Кітапхана №'], ['library_bin', 'БСН'], ['lib_name', 'Кітапхана атауы'], ['region', 'Облыс / қала'], ['district', 'Аудан'],
  ['status', 'Күйі'], ['created_at', 'Құрылған'], ['updated_at', 'Соңғы өзгеріс'], ['updated_by', 'Өзгерткен'],
  ['submitted_at', 'Жіберілген'], ['submitted_by', 'Жіберген'], ['reviewed_at', 'Қаралған'], ['reviewed_by', 'Қараған'],
  ['comment', 'Ескерту'], ['warnings', '50%-дан көп өзгерген өрістер']];
const RPT_META_IX = {}; RPT_META.forEach((c, i) => { RPT_META_IX[c[0]] = i; });
const RPT_ST = { draft: 'Жоба', submitted: 'Жіберілді', accepted: 'Қабылданды', returned: 'Қайтарылды (ескертумен)' };
const RPT_ST_CODE = {}; Object.keys(RPT_ST).forEach(k => { RPT_ST_CODE[RPT_ST[k]] = k; });
const RPT_TYPES = { passport: 'Паспорт', month: 'Айлық есеп', quarter: 'Тоқсандық есеп', year: 'Жылдық есеп' };
const RPT_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const RPT_DEADLINE_DEFAULT = [
  ['month_day', '5', 'Айлық есеп: келесі айдың осы күніне дейін'],
  ['quarter_day', '10', 'Тоқсандық есеп және паспорт: тоқсаннан кейінгі айдың осы күніне дейін'],
  ['year_date', '01-15', 'Жылдық есеп: келесі жылдың осы күніне дейін (АА-КК)']
];
/** 9 блок (құжаттағы атаулар) */
const RPT_BLOCKS = { 1: 'Паспорт: тұрақты мәліметтер', 2: 'Үй-жай және жабдық', 3: 'Кітапхана қоры', 4: 'Оқырмандар',
  5: 'Кітапхананы пайдалану', 6: 'Іс-шаралар', 7: 'Қызметкерлер', 8: 'Қаржы', 9: 'Есептелетін көрсеткіштер' };

/**
 * Өрістер. n – құжаттағы нөмір, t – түрі: text, bin (12 сан), kato (9 сан), email, url, year, sel, multi,
 *   pair (екі тізім), yn (иә/жоқ), int (бүтін сан), dec (бөлшек сан: аудан, ақша), cond (алдымен иә/жоқ, «иә» болса сан міндетті).
 * req: 1 – міндетті, 0 – міндетті емес. of: «соның ішінде» – қай өрістен аспауы керек.
 * h: айлық есепте cum – жыл басынан жинақталған сан, mon – тек сол айдың саны.
 * Бөлім: b – блок нөмірі, t – атауы, d – қысқа түсініктеме.
 */
const RPT_REPORTER = { id: 'p_reporter', n: '9.1', l: 'Есепті толтырған адамның аты-жөні мен телефоны', u: 'мәтін', t: 'text', req: 1 };
const RPT_FORMS = {
  passport: [
    { b: 1, t: RPT_BLOCKS[1], d: 'Бір рет толтырылады, өзгерген кезде ғана жаңартылады. Әдіскер тоқсан сайын қарап, растайды.', f: [
      { id: 'p_name', n: '1', l: 'Ресми атауы', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_bin', n: '2', l: 'БСН', u: '12 сан', t: 'bin', req: 1 },
      { id: 'p_type', n: '3', l: 'Кітапхана түрі', u: 'тізім', t: 'sel', req: 1,
        opt: ['республикалық', 'облыстық', 'аудандық', 'қалалық', 'ауылдық', 'балалар', 'мектеп', 'ЖОО', 'арнайы'] },
      { id: 'p_founder', n: '4', l: 'Құрылтайшысы, ведомстволық тиесілігі', u: 'тізім', t: 'sel', req: 1,
        opt: ['Жергілікті атқарушы орган (әкімдік)', 'ҚР Мәдениет және ақпарат министрлігі', 'ҚР Оқу-ағарту министрлігі',
          'ҚР Ғылым және жоғары білім министрлігі', 'ҚР Денсаулық сақтау министрлігі', 'Басқа мемлекеттік орган', 'Жеке меншік'] },
      { id: 'p_region', n: '5', l: 'Облыс, аудан, елді мекен', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_kato', n: '5', l: 'ӘАОЖ (КАТО) коды', u: '9 сан', t: 'kato', req: 1 },
      { id: 'p_settlement', n: '6', l: 'Елді мекен түрі', u: 'тізім', t: 'sel', req: 1, opt: ['қала', 'ауыл'] },
      { id: 'p_address', n: '8', l: 'Мекенжай', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_phone', n: '8', l: 'Телефон', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_email', n: '8', l: 'E-mail', u: 'мәтін', t: 'email', req: 1 },
      { id: 'p_website', n: '8.1', l: 'Сайт', u: 'сілтеме', t: 'url', req: 0 },
      { id: 'p_social', n: '8.1', l: 'Әлеуметтік желі сілтемелері', u: 'сілтеме', t: 'url', req: 0 },
      { id: 'p_head', n: '9', l: 'Басшының аты-жөні мен байланысы', u: 'мәтін', t: 'text', req: 1 },
      { id: 'p_year_founded', n: '10', l: 'Ашылған жылы', u: 'жыл', t: 'year', req: 0 }] }
  ],
  month: [
    { b: 4, t: RPT_BLOCKS[4], d: 'Оқырман саны жыл басынан бергі жинақталған санмен жазылады. Айларды қосуға болмайды. Жаңа тіркелгендер ғана осы айдың санымен жазылады.', f: [
      { id: 'm_users_total', n: '34', l: 'Тіркелген оқырмандар, барлығы', u: 'адам', t: 'int', req: 1, h: 'cum' },
      { id: 'm_users_children', n: '35', l: 'соның ішінде балалар', u: 'адам', t: 'int', req: 1, of: 'm_users_total', h: 'cum' },
      { id: 'm_users_youth', n: '36', l: 'соның ішінде жасөспірімдер мен жастар', u: 'адам', t: 'int', req: 0, of: 'm_users_total', h: 'cum' },
      { id: 'm_users_60plus', n: '37', l: 'соның ішінде 60 жастан асқандар', u: 'адам', t: 'int', req: 0, of: 'm_users_total', h: 'cum' },
      { id: 'm_users_new', n: '38', l: 'Жаңа тіркелгендер (осы айда)', u: 'адам', t: 'int', req: 1, h: 'mon' },
      { id: 'm_users_remote', n: '40', l: 'Қашықтан пайдаланушылар (сайт, электрондық кітапхана)', u: 'адам', t: 'int', req: 0, h: 'cum' }] },
    { b: 5, t: RPT_BLOCKS[5], d: 'Тек осы айдың саны. Жылдық жиынтықты платформа өзі қосып шығарады.', f: [
      { id: 'm_visits', n: '41', l: 'Келушілер саны, барлығы', u: 'рет', t: 'int', req: 1, h: 'mon' },
      { id: 'm_visits_events', n: '42', l: 'соның ішінде іс-шараларға келгендер', u: 'рет', t: 'int', req: 0, of: 'm_visits', h: 'mon' },
      { id: 'm_web_visits', n: '43', l: 'Сайтқа және электрондық каталогқа кіру', u: 'сеанс', t: 'int', req: 0, h: 'mon' },
      { id: 'm_loans', n: '44', l: 'Кітап беру (құжат беру), барлығы', u: 'дана', t: 'int', req: 1, h: 'mon' },
      { id: 'm_loans_kaz', n: '45', l: 'соның ішінде мемлекеттік тілде', u: 'дана', t: 'int', req: 1, of: 'm_loans', h: 'mon' },
      { id: 'm_e_use', n: '46', l: 'Электрондық ресурстарды ашу, жүктеу', u: 'рет', t: 'int', req: 0, h: 'mon' },
      { id: 'm_reference', n: '48', l: 'Анықтамалар мен кеңестер', u: 'бірлік', t: 'int', req: 0, h: 'mon' }] },
    { b: 6, t: RPT_BLOCKS[6], d: 'Осы айда өткен іс-шаралардың саны.', f: [
      { id: 'm_events', n: '49', l: 'Іс-шаралар саны, барлығы', u: 'бірлік', t: 'int', req: 1, h: 'mon' },
      { id: 'm_events_children', n: '50', l: 'соның ішінде балалар мен жасөспірімдерге', u: 'бірлік', t: 'int', req: 0, of: 'm_events', h: 'mon' },
      { id: 'm_trainings', n: '51', l: 'Кітапхананы пайдалануға үйрету, сауаттылық сабақтары', u: 'бірлік', t: 'int', req: 0, of: 'm_events', h: 'mon' },
      { id: 'm_events_online', n: '52', l: 'Онлайн іс-шаралар', u: 'бірлік', t: 'int', req: 0, of: 'm_events', h: 'mon' },
      { id: 'm_events_online_views', n: '52.1', l: 'Онлайн іс-шаралардың қаралымы', u: 'рет', t: 'int', req: 0, h: 'mon' },
      { id: 'm_exhibitions', n: '53', l: 'Кітап көрмелері', u: 'бірлік', t: 'int', req: 0, h: 'mon' },
      { id: 'm_social_followers', n: '54', l: 'Әлеуметтік желідегі жазылушылар', u: 'адам', t: 'int', req: 0, h: 'cum' },
      { id: 'm_social_posts', n: '54.1', l: 'Әлеуметтік желідегі жарияланымдар', u: 'бірлік', t: 'int', req: 0, h: 'mon' }] }
  ],
  quarter: [
    { b: 3, t: RPT_BLOCKS[3], d: 'Қордың қозғалысы: осы тоқсанда түскені мен шығарылғаны.', f: [
      { id: 'q_acquired', n: '27', l: 'Жаңа түскен құжаттар', u: 'дана', t: 'int', req: 1 },
      { id: 'q_acquired_gift', n: '28', l: 'соның ішінде сыйға берілгені', u: 'дана', t: 'int', req: 0, of: 'q_acquired' },
      { id: 'q_withdrawn', n: '29', l: 'Есептен шығарылған құжаттар', u: 'дана', t: 'int', req: 1 },
      { id: 'q_catalog_records', n: '32', l: 'Электрондық каталогқа қосылған жазбалар', u: 'жазба', t: 'int', req: 0 },
      { id: 'q_digitized', n: '33', l: 'Цифрландырылған құжаттар', u: 'дана', t: 'int', req: 0 }] },
    { b: 4, t: RPT_BLOCKS[4], f: [
      { id: 'q_users_active', n: '39', l: 'Белсенді оқырмандар (кемінде бір рет кітап алғандар)', u: 'адам', t: 'int', req: 0 }] },
    { b: 5, t: RPT_BLOCKS[5], f: [
      { id: 'q_ill', n: '47', l: 'Кітапханааралық абонемент және ЭҚЖ', u: 'дана', t: 'int', req: 0 }] },
    { b: 6, t: RPT_BLOCKS[6], f: [
      { id: 'q_national_projects', n: '55', l: 'Ұлттық жобаларға қатысу («Кітап оқитын ұлт» т.б.): саны', u: 'бірлік', t: 'int', req: 0 },
      { id: 'q_national_projects_desc', n: '55', l: 'Ұлттық жобаларға қатысудың қысқа сипаттамасы', u: 'мәтін', t: 'text', req: 0 }] },
    { b: 7, t: RPT_BLOCKS[7], f: [
      { id: 'q_staff_actual', n: '57', l: 'Нақты жұмыс істейтін қызметкерлер', u: 'адам', t: 'int', req: 1 },
      { id: 'q_staff_trained', n: '60', l: 'Біліктілігін арттырғандар', u: 'адам', t: 'int', req: 0 }] },
    { b: 8, t: RPT_BLOCKS[8], d: 'Қаржы блогының барлық есебі міндетті емес. Сомалар теңгемен жазылады.', f: [
      { id: 'q_exp_total', n: '62', l: 'Жалпы шығыс', u: 'теңге', t: 'dec', req: 0 },
      { id: 'q_exp_acquisition', n: '63', l: 'Қор толықтыруға шығыс (сатып алу, жазылым, лицензия)', u: 'теңге', t: 'dec', req: 0, of: 'q_exp_total' },
      { id: 'q_income_paid', n: '65', l: 'Ақылы қызметтен түскен табыс', u: 'теңге', t: 'dec', req: 0 }] }
  ],
  year: [
    { b: 1, t: 'Паспорт: жылдық көрсеткіштер', f: [
      { id: 'y_population', n: '7', l: 'Қызмет көрсетілетін тұрғындар саны', u: 'адам', t: 'int', req: 1 },
      { id: 'y_branches', n: '11', l: 'Филиалдар (қызмет көрсету пункттері) саны', u: 'бірлік', t: 'cond', req: 1 },
      { id: 'y_mobile', n: '12', l: 'Жылжымалы пункттер, кітапхана көлігі', u: 'бірлік', t: 'cond', req: 1 },
      { id: 'y_e_library', n: '13', l: 'Электрондық кітапхана бар ма', u: 'иә/жоқ', t: 'yn', req: 1 }] },
    { b: 2, t: RPT_BLOCKS[2], d: 'Жылына бір рет, 31 желтоқсандағы жағдай бойынша толтырылады.', f: [
      { id: 'y_area_total', n: '14', l: 'Ғимараттың жалпы ауданы', u: 'м²', t: 'dec', req: 1 },
      { id: 'y_area_public', n: '15', l: 'Оқырманға ашық аудан', u: 'м²', t: 'dec', req: 0 },
      { id: 'y_building_status', n: '16', l: 'Ғимарат: меншік түрі және жағдайы', u: 'тізім', t: 'pair', req: 1,
        opt: [['меншік', 'жалға'], ['жақсы', 'жөндеуді қажет етеді', 'апатты']] },
      { id: 'y_seats', n: '17', l: 'Оқу орындарының саны', u: 'орын', t: 'int', req: 1 },
      { id: 'y_pc_public', n: '18', l: 'Оқырмандарға арналған компьютерлер', u: 'бірлік', t: 'int', req: 1 },
      { id: 'y_internet', n: '19', l: 'Интернет бар ма', u: 'иә/жоқ', t: 'yn', req: 1 },
      { id: 'y_wifi', n: '19.1', l: 'Wi-Fi бар ма', u: 'иә/жоқ', t: 'yn', req: 1 },
      { id: 'y_internet_speed', n: '19.2', l: 'Интернет жылдамдығы', u: 'Мбит/с', t: 'dec', req: 0 },
      { id: 'y_accessibility', n: '20', l: 'Ерекше қажеттілігі бар оқырмандарға жағдай', u: 'тізім', t: 'multi', req: 0,
        opt: ['пандус', 'Брайль кітаптары', 'аудиокітаптар', 'үлкейткіш құрылғылар', 'экран оқитын бағдарлама', 'бейімделген дәретхана', 'басқа'] },
      { id: 'y_hours_week', n: '21', l: 'Апталық жұмыс сағаттары', u: 'сағат', t: 'dec', req: 1 },
      { id: 'y_open_days', n: '22', l: 'Жылына жұмыс істеген күндер', u: 'күн', t: 'int', req: 0 }] },
    { b: 3, t: RPT_BLOCKS[3], d: 'Қор көлемі жыл соңындағы (31 желтоқсан) жағдаймен жазылады.', f: [
      { id: 'y_fund_total', n: '23', l: 'Қор көлемі, барлығы', u: 'дана', t: 'int', req: 1 },
      { id: 'y_fund_kaz', n: '24', l: 'соның ішінде мемлекеттік тілде', u: 'дана', t: 'int', req: 1, of: 'y_fund_total' },
      { id: 'y_fund_children', n: '25', l: 'соның ішінде балалар әдебиеті', u: 'дана', t: 'int', req: 0, of: 'y_fund_total' },
      { id: 'y_fund_books', n: '26', l: 'Түрлері бойынша: кітаптар', u: 'дана', t: 'int', req: 1 },
      { id: 'y_fund_periodicals', n: '26.1', l: 'мерзімді басылымдар', u: 'дана', t: 'int', req: 1 },
      { id: 'y_fund_av', n: '26.2', l: 'аудио-бейне материалдар', u: 'дана', t: 'int', req: 0 },
      { id: 'y_fund_electronic', n: '26.3', l: 'электрондық тасымалдағыштар', u: 'дана', t: 'int', req: 0 },
      { id: 'y_subscriptions', n: '30', l: 'Жазылған газет-журнал атаулары', u: 'атау', t: 'int', req: 0 },
      { id: 'y_e_resources', n: '31', l: 'Электрондық ресурстар (деректер қоры, электрондық кітаптар)', u: 'атау', t: 'int', req: 0 }] },
    { b: 7, t: RPT_BLOCKS[7], d: 'Штат пен білім туралы дерек жылына бір рет жазылады.', f: [
      { id: 'y_staff_units', n: '56', l: 'Штат бірліктері (штат кестесі бойынша)', u: 'бірлік', t: 'dec', req: 1 },
      { id: 'y_staff_librarians', n: '58', l: 'соның ішінде кітапханашы мамандар', u: 'адам', t: 'int', req: 1 },
      { id: 'y_staff_educated', n: '59', l: 'Кітапханалық білімі барлар (жоғары, арнаулы)', u: 'адам', t: 'int', req: 0 },
      { id: 'y_volunteers', n: '61', l: 'Еріктілер саны', u: 'адам', t: 'int', req: 0 },
      { id: 'y_volunteer_hours', n: '61.1', l: 'Еріктілердің жұмыс сағаттары', u: 'сағат', t: 'dec', req: 0 }] },
    { b: 8, t: RPT_BLOCKS[8], d: 'Қаржы блогының барлық есебі міндетті емес. Сомалар теңгемен жазылады.', f: [
      { id: 'y_payroll', n: '64', l: 'Еңбекақы қоры', u: 'теңге', t: 'dec', req: 0 },
      { id: 'y_sponsorship', n: '66', l: 'Демеушілік және гранттар', u: 'теңге', t: 'dec', req: 0 }] }
  ]
};
Object.keys(RPT_FORMS).forEach(k => { RPT_FORMS[k].push({ b: 0, t: 'Есепті толтырған', f: [RPT_REPORTER] }); });
/** Есептелетін көрсеткіштер (9-блок): бөлгіш бос немесе 0 болса «–» */
const RPT_CALC = [
  { id: 'c_reading', n: '67', l: 'Оқылу', d: 'кітап беру (44) / оқырман (34)', u: 'коэффициент' },
  { id: 'c_turnover', n: '68', l: 'Айналымдылық', d: 'кітап беру (44) / қор (23)', u: 'коэффициент' },
  { id: 'c_attendance', n: '69', l: 'Келу', d: 'келушілер (41) / оқырман (34)', u: 'коэффициент' },
  { id: 'c_supply', n: '70', l: 'Кітаппен қамтамасыз ету', d: 'қор (23) / оқырман (34)', u: 'коэффициент' },
  { id: 'c_coverage', n: '71', l: 'Тұрғындарды қамту', d: 'оқырман (34) / тұрғын (7) × 100', u: '%' },
  { id: 'c_per_librarian', n: '72', l: 'Бір кітапханашыға келетін оқырман', d: 'оқырман (34) / кітапханашы (58)', u: 'адам' }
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
/** Кезеңді тексеру: {ptype, period, year, month|quarter, label, prev, deadline (yyyy-MM-dd)} */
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
/** Кезең жарамсыз болса (2026-дан ерте, болашақ) – null */
function rptPeriodOr_(ptype, period) { try { return rptPeriod_(ptype, period); } catch (e) { return null; } }
/** Бір жылдың енгізуге болатын барлық кезеңі (ескісі басында) */
function rptAllPeriods_(ptype, year) {
  const p2 = n => ('0' + n).slice(-2);
  const list = ptype === 'month' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => year + '-' + p2(m))
    : ptype === 'year' ? [String(year)] : [1, 2, 3, 4].map(q => year + '-Q' + q);
  return list.map(p => rptPeriodOr_(ptype, p)).filter(Boolean);
}
function rptKey_(lib, ptype, period) { return lib + '|' + ptype + '|' + period; }
function rptToday_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Almaty', 'yyyy-MM-dd'); }

// ───────── Файлдар мен парақтар ─────────
const RPT_SS = {}, RPT_TABS = {};
/** Файл атауының алдындағы белгі: нақты жүйеде бос, сынақ көшірмесінде «СЫНАҚ » (RPT_PREFIX баптауы) */
function rptPrefix_() {
  if (RPT.PREFIX == null) RPT.PREFIX = PropertiesService.getScriptProperties().getProperty('RPT_PREFIX') || '';
  return RPT.PREFIX;
}
function rptBookName_(ptype, year) { return rptPrefix_() + RPT_BOOKS[ptype] + year; }
/** Есеп түрі мен жылдың файлы (create=false болса және жоқ болса – null) */
function rptBook_(ptype, year, create) {
  const name = rptBookName_(ptype, year), key = 'rpt_b_' + name;
  if (RPT_SS[key]) return RPT_SS[key];
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty(key), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    if (!create) return null;
    ss = SpreadsheetApp.create(name);
    props.setProperty(key, ss.getId());
  }
  return (RPT_SS[key] = ss);
}
function rptSheetName_(P) {
  if (P.ptype === 'month') { const s = RPT_MONTHS[P.month - 1]; return s.charAt(0).toUpperCase() + s.slice(1); }
  if (P.ptype === 'year') return P.year + ' жыл';
  return Q_ROMAN[P.quarter] + ' тоқсан';
}
/** Жаңа парақтың орны: айлар мен тоқсандар ретімен тұрады */
function rptSheetPos_(ss, P) {
  const all = P.ptype === 'month' ? RPT_MONTHS.map((s, i) => rptSheetName_({ ptype: 'month', month: i + 1 }))
    : P.ptype === 'year' ? [] : [1, 2, 3, 4].map(q => rptSheetName_({ ptype: 'quarter', quarter: q }));
  const me = all.indexOf(rptSheetName_(P));
  return ss.getSheets().filter(s => { const i = all.indexOf(s.getName()); return i > -1 && i < me; }).length;
}
function rptCodes_(ptype) { return RPT_META.map(c => c[0]).concat(rptStoreIds_(ptype)); }
function rptLabels_(ptype) {
  const o = {};
  RPT_META.forEach(c => { o[c[0]] = c[1]; });
  rptFields_(ptype).forEach(x => {
    const pre = x.n ? x.n + '. ' : '';
    if (x.t === 'cond') o[x.id + '_has'] = pre + x.l + ': бар ма';
    o[x.id] = pre + x.l + (x.u && ['text', 'url', 'email'].indexOf(x.t) < 0 ? ' (' + x.u + ')' : '');
  });
  return o;
}
/** Сандық бағандардың пішімі (қалғаны – мәтін, БСН мен кодтардағы алдыңғы нөл сақталады) */
function rptFmts_(ptype) {
  const o = {};
  rptFields_(ptype).forEach(x => { if (x.t === 'int' || x.t === 'cond') o[x.id] = '#,##0'; else if (x.t === 'dec') o[x.id] = '#,##0.00'; });
  return o;
}
/** Тақырып жолдарын жазу (жаңа парақ немесе соңына қосылған бағандар) */
function rptHead_(sh, ptype, start, codes, fresh) {
  const n = start + codes.length;
  if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
  if (fresh && sh.getMaxRows() < RPT.ROWS) sh.insertRowsAfter(sh.getMaxRows(), RPT.ROWS - sh.getMaxRows());
  const lab = rptLabels_(ptype), fmt = rptFmts_(ptype);
  sh.getRange(1, start + 1, 2, codes.length).setNumberFormat('@').setValues([codes, codes.map(c => lab[c] || c)]);
  sh.getRange(1, start + 1, 1, codes.length).setFontSize(8).setFontColor('#94A3B8');
  sh.getRange(2, start + 1, 1, codes.length).setFontWeight('bold').setBackground('#0A5BFF').setFontColor('#FFFFFF')
    .setWrap(true).setVerticalAlignment('middle');
  // бірдей пішімді көрші бағандарды бір рет баптау
  let i = 0;
  while (i < codes.length) {
    const f = fmt[codes[i]] || '@'; let j = i;
    while (j + 1 < codes.length && (fmt[codes[j + 1]] || '@') === f) j++;
    sh.getRange(3, start + i + 1, sh.getMaxRows() - 2, j - i + 1).setNumberFormat(f);
    i = j + 1;
  }
  sh.setColumnWidths(start + 1, codes.length, 150);
  if (fresh) {
    sh.setColumnWidth(1, 90); sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 320);
    sh.setFrozenRows(2); sh.setFrozenColumns(3); sh.setRowHeight(2, 60);
    sh.protect().setDescription('LABA: деректерді жүйе жазады. Қолмен өзгертпеңіз.').setWarningOnly(true);
  }
  rptFilter_(sh, n);
}
function rptFilter_(sh, ncols) {
  const f = sh.getFilter(); if (f) f.remove();
  sh.getRange(2, 1, sh.getMaxRows() - 1, ncols).createFilter();
}
/** Кезеңнің парағы: {sh, codes, col:{code: index}, ptype}. create=false болса және жоқ болса – null */
function rptTab_(P, create) {
  const ss = rptBook_(P.ptype, P.year, create);
  if (!ss) return null;
  const name = rptSheetName_(P), ck = ss.getId() + '|' + name;
  if (RPT_TABS[ck]) return RPT_TABS[ck];
  let sh = ss.getSheetByName(name), fresh = false;
  if (!sh) {
    if (!create) return null;
    const blank = ss.getSheets().find(s => s.getLastRow() === 0 && /^(Sheet|Лист|Парақ)\s?1$/.test(s.getName()));
    sh = blank ? blank.setName(name) : ss.insertSheet(name, rptSheetPos_(ss, P));
    fresh = true;
  }
  let have = fresh ? [] : sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(c => String(c).trim());
  while (have.length && !have[have.length - 1]) have.pop();
  const missing = rptCodes_(P.ptype).filter(c => have.indexOf(c) < 0);
  if (missing.length) { rptHead_(sh, P.ptype, have.length, missing, fresh); have = have.concat(missing); }
  const col = {};
  have.forEach((c, i) => { if (c && col[c] == null) col[c] = i; });
  return (RPT_TABS[ck] = { sh: sh, codes: have, col: col, ptype: P.ptype });
}
/** Ұяшық мәні → мәтін (сан, күн, бос) */
function rptCell_(v) {
  if (v instanceof Date) return cabFmt_(v);
  if (typeof v === 'number') return String(Math.round(v * 100) / 100);
  return v == null ? '' : String(v).trim();
}
/** Бір жолды оқу: {lib_id, status (код), ...мета, reporter, v:{өріс: мән}, _row} */
function rptRowRead_(T, row) {
  const r = T.sh.getRange(row, 1, 1, T.codes.length).getValues()[0], o = { v: {}, _row: row };
  T.codes.forEach((c, i) => { if (!c) return; const s = rptCell_(r[i]); if (RPT_META_IX[c] != null) o[c] = s; else o.v[c] = s; });
  o.status = RPT_ST_CODE[o.status] || o.status || '';
  o.reporter = o.v.p_reporter || '';
  return o;
}
/** Кітапхананың жолын тікелей іздеу (кэшсіз; парақ қолмен сұрыпталса да дұрыс табады) */
function rptFindRow_(T, libId) {
  const last = T.sh.getLastRow();
  if (last < 3) return 0;
  const ids = T.sh.getRange(3, (T.col.lib_id || 0) + 1, last - 2, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === String(libId)) return i + 3;
  return 0;
}
/** Жолға жазылатын мәндер: мета + өрістер (сандық өрістер сан ретінде) */
function rptRowArr_(T, meta, vals) {
  const fmt = rptFmts_(T.ptype);
  return T.codes.map(c => {
    if (!c) return '';
    if (RPT_META_IX[c] != null) return meta[c] == null ? '' : String(meta[c]);
    const v = vals[c] == null ? '' : String(vals[c]);
    return v !== '' && fmt[c] && isFinite(Number(v)) ? Number(v) : v;
  });
}
function rptWrite_(T, row, arr) {
  const sh = T.sh;
  if (sh.getMaxRows() < row) {
    sh.insertRowsAfter(sh.getMaxRows(), Math.max(row - sh.getMaxRows(), 200));
    rptFilter_(sh, T.codes.length);
  }
  const fmt = rptFmts_(T.ptype);
  sh.getRange(row, 1, 1, arr.length).setNumberFormats([T.codes.map(c => fmt[c] || '@')]).setValues([arr]);
}

// ───────── Оқу (кэшпен) ─────────
const rptCk_ = (k, P) => 'rpt' + k + '_' + rptPrefix_() + P.ptype + '_' + P.period;
/** Кезеңнің барлық есебінің күйі: {lib_id: {status, ...мета, reporter, _row}} */
function rptStatusP_(P) {
  const cache = CacheService.getScriptCache(), ck = rptCk_('s', P);
  const hit = cacheBigGet_(cache, ck);
  if (hit) return hit;
  const T = rptTab_(P, false), out = {};
  if (T && T.sh.getLastRow() >= 3) {
    const n = T.sh.getLastRow() - 2;
    const metaCols = RPT_META.map(c => T.col[c[0]]).filter(i => i != null);
    const w = Math.max.apply(null, metaCols) + 1;
    const data = T.sh.getRange(3, 1, n, w).getValues();
    const rep = T.col.p_reporter != null ? T.sh.getRange(3, T.col.p_reporter + 1, n, 1).getValues() : null;
    data.forEach((r, i) => {
      const id = rptCell_(r[T.col.lib_id]);
      if (!id) return;
      const o = { _row: i + 3 };
      RPT_META.forEach(c => { const j = T.col[c[0]]; o[c[0]] = j == null ? '' : rptCell_(r[j]); });
      o.lib_id = id;
      o.status = RPT_ST_CODE[o.status] || o.status;
      o.reporter = rep ? rptCell_(rep[i][0]) : '';
      out[id] = o;
    });
  }
  cacheBigPut_(cache, ck, out, 1800);
  return out;
}
/** Бір кітапхананың бір кезеңдегі есебі (жоқ болса – null) */
function rptRec_(P, libId) {
  const s = rptStatusP_(P)[String(libId)];
  if (!s) return null;
  const T = rptTab_(P, false);
  if (!T) return null;
  let o = rptRowRead_(T, s._row);
  if (String(o.lib_id) !== String(libId)) {           // парақ қолмен сұрыпталған болса
    const row = rptFindRow_(T, libId);
    if (!row) return null;
    o = rptRowRead_(T, row);
  }
  return o;
}
/** Кезеңнің барлық мәні: {lib_id: {өріс: мән}} (жиынтық пен экспорт үшін) */
function rptPeriodAll_(P) {
  const cache = CacheService.getScriptCache(), ck = rptCk_('a', P);
  const hit = cacheBigGet_(cache, ck);
  if (hit) return hit;
  const T = rptTab_(P, false), out = {};
  if (T && T.sh.getLastRow() >= 3) {
    T.sh.getRange(3, 1, T.sh.getLastRow() - 2, T.codes.length).getValues().forEach(r => {
      const id = rptCell_(r[T.col.lib_id]);
      if (!id) return;
      const v = {};
      T.codes.forEach((c, i) => { if (c && RPT_META_IX[c] == null) v[c] = rptCell_(r[i]); });
      out[id] = v;
    });
  }
  cacheBigPut_(cache, ck, out, 1800);
  return out;
}
/** Жылдың қабылданған айлық есептерінен: {lib_id: {ай: {m_loans, m_visits, m_users_total}}} */
function rptMonthsAgg_(year) {
  const cache = CacheService.getScriptCache(), ck = 'rptm_' + rptPrefix_() + year;
  const hit = cacheBigGet_(cache, ck);
  if (hit) return hit;
  const out = {}, need = ['lib_id', 'status', 'm_loans', 'm_visits', 'm_users_total'];
  rptAllPeriods_('month', year).forEach(P => {
    const T = rptTab_(P, false);
    if (!T || T.sh.getLastRow() < 3) return;
    const n = T.sh.getLastRow() - 2, cols = {};
    need.forEach(c => { cols[c] = T.col[c] != null ? T.sh.getRange(3, T.col[c] + 1, n, 1).getValues() : null; });
    for (let i = 0; i < n; i++) {
      const id = rptCell_(cols.lib_id[i][0]);
      if (!id || RPT_ST_CODE[rptCell_(cols.status[i][0])] !== 'accepted') continue;
      const L = out[id] = out[id] || {};
      L[P.month] = { m_loans: cols.m_loans ? rptCell_(cols.m_loans[i][0]) : '', m_visits: cols.m_visits ? rptCell_(cols.m_visits[i][0]) : '',
                     m_users_total: cols.m_users_total ? rptCell_(cols.m_users_total[i][0]) : '' };
    }
  });
  cacheBigPut_(cache, ck, out, 1800);
  return out;
}
function rptClearCache_(P) {
  const c = CacheService.getScriptCache();
  c.removeAll([rptCk_('s', P) + '_n', rptCk_('a', P) + '_n', 'rpt_bin_' + rptPrefix_() + '_n', 'rptm_' + rptPrefix_() + P.year + '_n']);
}
/** Кітапхананың соңғы белгілі БСН-ы (паспорт есептерінен) */
function rptBinOf_(libId) {
  const cache = CacheService.getScriptCache(), map = cacheBigGet_(cache, 'rpt_bin_' + rptPrefix_());
  if (map && map[libId] !== undefined) return map[libId];
  const all = {}, cy = new Date().getFullYear();
  for (let y = RPT.START_YEAR; y <= cy; y++) {
    rptAllPeriods_('passport', y).forEach(P => {               // ескісінен жаңасына: соңғысы басым
      const st = rptStatusP_(P);
      Object.keys(st).forEach(k => { if (st[k].library_bin) all[k] = st[k].library_bin; });
    });
  }
  if (all[libId] === undefined) all[libId] = '';
  cacheBigPut_(cache, 'rpt_bin_' + rptPrefix_(), all, 21600);
  return all[libId];
}

// ───────── Тексеру ─────────
const rptEmpty_ = v => v == null || String(v).trim() === '';
/**
 * Мәндерді тексеру → {vals, errors}. submit=true – міндетті өрістер толтырылуы керек.
 * ctx.q4staff – IV тоқсандағы нақты қызметкерлер (жылдық есеп, 58 ≤ 57);
 * ctx.m34 – тоқсанның соңғы айындағы тіркелген оқырмандар (тоқсандық есеп, 39 ≤ 34).
 */
function rptValidate_(ptype, values, submit, ctx) {
  const vals = {}, errors = {}, src = values || {};
  const cy = new Date().getFullYear();
  rptFields_(ptype).forEach(x => {
    const raw = String(src[x.id] == null ? '' : src[x.id]).replace(/\u00a0/g, ' ').trim();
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
    if (!rptEmpty_(q4) && !rptEmpty_(vals.y_staff_librarians) && !errors.y_staff_librarians && Number(vals.y_staff_librarians) > Number(q4))
      errors.y_staff_librarians = 'Кітапханашы мамандар IV тоқсандағы нақты қызметкерлер санынан (' + q4 + ') аспауы керек';
  }
  if (ptype === 'quarter') {
    const m34 = ctx && ctx.m34;
    if (!rptEmpty_(m34) && !rptEmpty_(vals.q_users_active) && !errors.q_users_active && Number(vals.q_users_active) > Number(m34))
      errors.q_users_active = 'Белсенді оқырмандар тоқсанның соңғы айындағы тіркелген оқырмандар санынан (' + m34 + ') аспауы керек';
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
/** Басқа есептерге қатысты тексеру деректері */
function rptCtx_(P, libId) {
  if (P.ptype === 'year') return rptYearCtx_(libId, P.year);
  if (P.ptype === 'quarter') {
    const MP = rptPeriodOr_('month', P.year + '-' + ('0' + P.quarter * 3).slice(-2));
    const r = MP ? rptRec_(MP, libId) : null;
    return { m34: r && r.status !== 'draft' ? (r.v.m_users_total || '') : '' };
  }
  return null;
}
/** Жылдық есеп үшін: 12 айдың қабылданған мәндері, IV тоқсандағы қызметкерлер */
function rptYearCtx_(libId, year) {
  const out = { months: rptMonthsAgg_(year)[String(libId)] || {}, q4staff: '' };
  const QP = rptPeriodOr_('quarter', year + '-Q4'), q4 = QP ? rptRec_(QP, libId) : null;
  if (q4 && q4.status !== 'draft') out.q4staff = q4.v.q_staff_actual || '';
  return out;
}
function rptPrevVals_(P, libId) {
  const PP = rptPeriodOr_(P.ptype, P.prev), r = PP ? rptRec_(PP, libId) : null;
  return { st: r, vals: r ? r.v : null };
}
function rptPrefill_(m, P) {
  if (P.ptype !== 'passport') return {};
  // алдыңғы тоқсандардағы ең соңғы паспорт
  for (let y = P.year; y >= RPT.START_YEAR; y--) {
    const ps = rptAllPeriods_('passport', y).filter(x => x.period < P.period).reverse();
    for (let i = 0; i < ps.length; i++) { const r = rptRec_(ps[i], m.id); if (r) return r.v; }
  }
  // «Тізімнен» бастапқы мәндер
  const p = passportById_(m.id), f = p && p.f ? p.f : {};
  const typeOf = { rep: 'республикалық', obl: 'облыстық', dist: 'аудандық', city: 'қалалық', rcity: 'қалалық', rural: 'ауылдық' }[m.st] || '';
  const cat = String(m.cat || '').toLowerCase();
  const yr = String(f['2.1'] || '').match(/\d{4}/);
  return { p_name: f['1.1'] || m.name, p_address: f['1.3'] || '', p_phone: f['1.4'] || '', p_email: String(f['1.5'] || '').split(/[\s\/,;]+/)[0] || '',
           p_website: f['1.6'] || '', p_head: f['5.2'] || '', p_year_founded: yr ? yr[0] : '',
           p_region: [m.region, m.district].filter(Boolean).join(', '),
           p_type: m.st !== 'rep' && cat.indexOf('балалар') > -1 ? 'балалар' : typeOf,
           p_settlement: m.st === 'rural' ? 'ауыл' : (['obl', 'city', 'rcity', 'rep'].indexOf(m.st) > -1 ? 'қала' : ''),
           p_founder: m.st === 'rep' ? 'ҚР Мәдениет және ақпарат министрлігі' : 'Жергілікті атқарушы орган (әкімдік)' };
}
function rptGet_(u, b) {
  const m = cabLibOr403_(u, b.id), P = rptPeriod_(b.ptype, b.period);
  const st = rptRec_(P, m.id), cur = st ? st.v : {};
  const pv = rptPrevVals_(P, m.id);
  const canAp = rptCanApprove_(u, m), status = st ? st.status : '';
  const out = { ok: true, lib: m, ptype: P.ptype, period: P.period, label: P.label, deadline: P.deadline, today: rptToday_(),
    status: status, meta: st ? rptPubSt_(st) : null, values: cur, prev: pv.vals, prevPeriod: P.prev, prevStatus: pv.st ? pv.st.status : '',
    prefill: st ? {} : rptPrefill_(m, P), bin: rptBinOf_(m.id),
    canApprove: canAp, canEdit: !st || status === 'draft' || status === 'returned' || canAp };
  const ctx = rptCtx_(P, m.id);
  if (P.ptype === 'year') {
    out.q4staff = ctx.q4staff;
    out.calc = rptCalcLib_(ctx, cur);
    out.months = ctx.months;
  }
  if (P.ptype === 'quarter') out.m34 = ctx.m34;
  return out;
}
function rptPubSt_(o) {
  return { status: o.status, reporter: o.reporter, created_at: o.created_at, updated_at: o.updated_at, updated_by: o.updated_by,
           submitted_at: o.submitted_at, submitted_by: o.submitted_by, reviewed_at: o.reviewed_at, reviewed_by: o.reviewed_by,
           comment: o.comment, warnings: o.warnings, bin: o.library_bin };
}
/** Есептелетін көрсеткіштер (тек қабылданған айлар; оқырмандар – желтоқсан) */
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
const rptWho_ = u => u.full_name + (u.institution ? ', ' + u.institution : '');
function rptSave_(u, b) {
  const m = cabLibOr403_(u, b.id), P = rptPeriod_(b.ptype, b.period);
  const op = String(b.op || ''), cache = CacheService.getScriptCache();
  if (op && cache.get('op_' + op)) return { ok: true, duplicate: true };
  const submit = b.mode !== 'draft';
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const T = rptTab_(P, true), row0 = rptFindRow_(T, m.id);
    const st = row0 ? rptRowRead_(T, row0) : null, cur = st ? st.v : {};
    const canAp = rptCanApprove_(u, m), prevStatus = st ? st.status : '';
    if (st && (prevStatus === 'submitted' || prevStatus === 'accepted') && !canAp)
      return { ok: false, error: 'locked', msg: 'Жіберілген есепті өзгертуге болмайды. Әдіскер қайтарған соң түзете аласыз.' };
    const ctx = rptCtx_(P, m.id);
    const chk = rptValidate_(P.ptype, Object.assign({}, cur, b.values || {}), submit, ctx);
    if (Object.keys(chk.errors).length) return { ok: false, error: 'invalid', fields: chk.errors, msg: 'Өрістерді тексеріңіз' };
    const status = submit ? (canAp ? 'accepted' : 'submitted') : 'draft';
    const warns = rptWarn_(P.ptype, chk.vals, rptPrevVals_(P, m.id).vals, P.ptype === 'month' && P.month === 1);
    const now = cabNow_(), who = rptWho_(u), label = RPT_ST[status];
    const bin = P.ptype === 'passport' ? (chk.vals.p_bin || rptBinOf_(m.id)) : rptBinOf_(m.id);
    const byId = {};
    rptFields_(P.ptype).forEach(x => { byId[x.id] = x; if (x.t === 'cond') byId[x.id + '_has'] = { n: x.n, l: x.l + ' (иә/жоқ)' }; });
    const changes = [];
    rptStoreIds_(P.ptype).forEach(id => {
      const v = chk.vals[id] == null ? '' : chk.vals[id], old = cur[id] == null ? '' : cur[id];
      if (v !== old) changes.push({ lib: m, year: P.year, quarter: 0, field: RPT_TYPES[P.ptype] + ' ' + P.period + ' / ' + (byId[id].n || '') + '. ' + byId[id].l,
                                    old: old, val: v, action: (st ? 'Өзгертілді' : 'Жаңа есеп') + ' / ' + label });
    });
    if (!changes.length && prevStatus === status) return { ok: true, nochange: true, status: status };
    if (!changes.length) changes.push({ lib: m, year: P.year, quarter: 0, field: RPT_TYPES[P.ptype] + ' ' + P.period + ' / Күйі', old: RPT_ST[prevStatus] || '', val: label, action: label });
    const meta = {};
    RPT_META.forEach(c => { meta[c[0]] = st ? (c[0] === 'status' ? RPT_ST[prevStatus] || prevStatus : st[c[0]]) : ''; });
    Object.assign(meta, { lib_id: String(m.id), library_bin: bin, lib_name: m.name, region: m.region || '', district: m.district || '',
                          status: label, updated_at: now, updated_by: who, warnings: warns.join(', ') });
    if (!st) meta.created_at = now;
    if (submit) { meta.submitted_at = now; meta.submitted_by = who; meta.comment = ''; }
    if (status === 'accepted') { meta.reviewed_at = now; meta.reviewed_by = who; }
    else if (status === 'draft') { meta.reviewed_at = ''; meta.reviewed_by = ''; }
    const vals = Object.assign({}, cur, chk.vals);                 // формада жоқ ескі бағандардың мәні сақталады
    rptWrite_(T, row0 || Math.max(T.sh.getLastRow() + 1, 3), rptRowArr_(T, meta, vals));
    cabLogAppend_(u, changes.slice(0, 200), op);
    if (op) cache.put('op_' + op, '1', 21600);
    rptClearCache_(P);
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
    const T = rptTab_(P, false), row = T ? rptFindRow_(T, m.id) : 0;
    if (!row) throw cabErr_('not_found', 'Бұл кезеңге есеп жоқ');
    const st = rptRowRead_(T, row);
    if (accept && st.status === 'accepted') return { ok: true, nochange: true, status: 'accepted' };
    if (accept && st.status !== 'submitted') return { ok: false, error: 'invalid', msg: 'Тек жіберілген есепті қабылдауға болады' };
    if (!accept && st.status !== 'submitted' && st.status !== 'accepted') return { ok: false, error: 'invalid', msg: 'Тек жіберілген немесе қабылданған есепті қайтаруға болады' };
    if (accept) {
      const chk = rptValidate_(P.ptype, st.v, true, rptCtx_(P, m.id));
      if (Object.keys(chk.errors).length) return { ok: false, error: 'invalid', fields: chk.errors, msg: 'Есеп толық емес: қабылдауға болмайды' };
    }
    const status = accept ? 'accepted' : 'returned', label = RPT_ST[status], now = cabNow_(), who = rptWho_(u);
    const meta = {};
    RPT_META.forEach(c => { meta[c[0]] = st[c[0]]; });
    Object.assign(meta, { status: label, reviewed_at: now, reviewed_by: who, comment: accept ? '' : comment });
    rptWrite_(T, row, rptRowArr_(T, meta, st.v));
    cabLogAppend_(u, [{ lib: m, year: P.year, quarter: 0, field: RPT_TYPES[P.ptype] + ' ' + P.period + ' / Күйі', old: RPT_ST[st.status] || '',
                        val: label + (comment ? ': ' + comment : ''), action: label }]);
    rptClearCache_(P);
    return { ok: true, status: status };
  } finally { lock.releaseLock(); }
}

// ───────── Тізім, кезек, жиынтық, кітапхана паспорты ─────────
/** Кезең бойынша кітапханалар және есеп күйі (тапсырды / тапсырмады / мерзімі өтті) */
function rptList_(u, b) {
  const P = rptPeriod_(b.ptype, b.period), st = rptStatusP_(P), today = rptToday_();
  const late = today > P.deadline;
  const libs = cabScopeLibs_(u).map(m => {
    const o = st[String(m.id)];
    const s = o ? o.status : '';
    return { id: m.id, name: m.name, region: m.region, district: m.district, st: m.st, unit: m.unit, lvl: m.lvl,
             status: s, overdue: late && s !== 'submitted' && s !== 'accepted', updated_at: o ? o.updated_at : '',
             updated_by: o ? o.updated_by : '', submitted_at: o ? o.submitted_at : '', comment: o ? o.comment : '', warnings: o ? o.warnings : '' };
  }).sort((a, c) => a.lvl - c.lvl || (a.district > c.district ? 1 : a.district < c.district ? -1 : 0) || (a.name > c.name ? 1 : -1));
  return { ok: true, ptype: P.ptype, period: P.period, label: P.label, deadline: P.deadline, today: today, libs: libs };
}
/** Қабылдауды күтіп тұрған есептер (биылғы және өткен жыл) */
function rptQueue_(u) {
  const meta = cabLibMeta_(), cy = new Date().getFullYear(), rows = [];
  [cy, cy - 1].filter(y => y >= RPT.START_YEAR).forEach(y => {
    Object.keys(RPT_FORMS).forEach(t => {
      rptAllPeriods_(t, y).forEach(P => {
        const st = rptStatusP_(P);
        Object.keys(st).forEach(k => {
          const o = st[k];
          if (o.status !== 'submitted') return;
          const m = meta[k];
          if (!m || !rptCanApprove_(u, m)) return;
          rows.push({ id: m.id, name: m.name, region: m.region, district: m.district, ptype: P.ptype, period: P.period,
                      submitted_at: o.submitted_at, submitted_by: o.submitted_by, warnings: o.warnings });
        });
      });
    });
  });
  rows.sort((a, c) => (a.submitted_at > c.submitted_at ? 1 : -1));
  return { ok: true, rows: rows };
}
/**
 * Жиынтық: b.unit бос болса – облыстар (республика деңгейі), облыс болса – аудандар/қалалар, аудан болса – кітапханалар.
 * Сандар тек қабылданған есептерден қосылады. Бос мән нөл деп саналмайды (n – мәні бар кітапханалар саны).
 */
function rptSummary_(u, b) {
  const P = rptPeriod_(b.ptype, b.period), st = rptStatusP_(P), today = rptToday_(), late = today > P.deadline;
  let libs = cabScopeLibs_(u);
  const unit = String(b.unit || '');
  if (unit) libs = libs.filter(m => m.unit === unit || m.oblast === unit || (unit === 'KZ' && m.unit === 'KZ'));
  const by = !unit ? (cabFull_(u) ? 'oblast' : (u.role === 'oblast' || u.role === 'city' ? 'unit' : 'lib')) : (unit.indexOf('D:') === 0 || unit === 'KZ' ? 'lib' : 'unit');
  const PV = rptPeriodAll_(P), MA = P.ptype === 'year' ? rptMonthsAgg_(P.year) : {};
  const numIds = rptFields_(P.ptype).filter(x => ['int', 'dec', 'cond'].indexOf(x.t) > -1).map(x => x.id);
  const groupOf = m => by === 'oblast' ? (m.oblast || 'KZ') : by === 'unit' ? m.unit : String(m.id);
  const nameOf = (m, g) => by === 'oblast' ? (g === 'KZ' ? 'Республикалық деңгей' : cabUnitName_(g)) : by === 'unit' ? (m.district || m.region || cabUnitName_(g)) : m.name;
  const blank = () => ({ libs: 0, accepted: 0, submitted: 0, draft: 0, none: 0, overdue: 0, sums: {}, n: {}, pn: {} });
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
    const o = st[String(m.id)], s = o ? o.status : '';
    [G, total].forEach(T => {
      T.libs++;
      if (s === 'accepted') T.accepted++; else if (s === 'submitted') T.submitted++; else if (s) T.draft++; else T.none++;
      if (late && s !== 'submitted' && s !== 'accepted') T.overdue++;
    });
    const v = PV[String(m.id)] || {};
    if (s === 'accepted') {
      numIds.forEach(id => {
        const n = cabNum_(v[id], true);
        if (n === null) return;
        [G, total].forEach(T => { T.sums[id] = (T.sums[id] || 0) + n; T.n[id] = (T.n[id] || 0) + 1; });
      });
      if (P.ptype === 'year') { const p = rptCalcParts_(MA[String(m.id)] || {}, v); addParts(G, p); addParts(total, p); }
    }
    rows.push({ id: m.id, name: m.name, region: m.region, district: m.district, st: m.st, status: s, updated_at: o ? o.updated_at : '',
                updated_by: o ? o.updated_by : '', reporter: o ? o.reporter : '', reviewed_by: o ? o.reviewed_by : '', bin: o ? o.library_bin : '',
                v: (s && s !== 'draft') ? v : {},
                calc: P.ptype === 'year' && s === 'accepted' ? rptCalcFrom_(rptCalcParts_(MA[String(m.id)] || {}, v)) : null });
  });
  const calcOf = G => {
    const r = k => (G.pn[k] && G.pn[k][1]) ? G.pn[k][0] / G.pn[k][1] : null, f = (x, k) => x === null ? '–' : String(Math.round(x * (k || 1) * 100) / 100);
    return { c_reading: f(r('loans/readers')), c_turnover: f(r('loans/fund')), c_attendance: f(r('visits/readers')),
             c_supply: f(r('fund/readers')), c_coverage: f(r('readers/pop'), 100), c_per_librarian: f(r('readers/libr')) };
  };
  const out = Object.keys(groups).map(k => groups[k]).sort((a, c) => (a.name > c.name ? 1 : -1));
  if (P.ptype === 'year') { out.forEach(G => { G.calc = calcOf(G); }); total.calc = calcOf(total); }
  out.forEach(G => { delete G.pn; }); delete total.pn;
  return { ok: true, ptype: P.ptype, period: P.period, label: P.label, deadline: P.deadline, today: today, by: by, unit: unit,
           groups: out, total: total, libs: b.withLibs ? rows : undefined };
}
/**
 * Кітапхана паспорты: 72 көрсеткіштің 9 блок бойынша соңғы мәндері.
 * Әр есеп түрінен таңдалған жылдан бастап кері қарай ең соңғы есеп алынады
 * (жобадан гөрі жіберілген, қайтарылған немесе қабылданған есеп басым).
 */
function rptCard_(u, b) {
  const m = cabLibOr403_(u, b.id), cy = new Date().getFullYear();
  const y0 = Math.min(cy, Math.max(RPT.START_YEAR, Number(b.year) || cy));
  const latest = ptype => {
    let draft = null;
    for (let y = y0; y >= RPT.START_YEAR; y--) {
      const ps = rptAllPeriods_(ptype, y).reverse();
      for (let i = 0; i < ps.length; i++) {
        const s = rptStatusP_(ps[i])[String(m.id)];
        if (!s) continue;
        if (s.status !== 'draft') return ps[i];
        if (!draft) draft = ps[i];
      }
    }
    return draft;
  };
  const src = {}, values = {};
  ['passport', 'year', 'quarter', 'month'].forEach(t => {
    const P = latest(t), r = P ? rptRec_(P, m.id) : null;
    if (!r) return;
    src[t] = { period: P.period, label: P.label, status: r.status, updated_at: r.updated_at, updated_by: r.updated_by };
    values[t] = r.v;
  });
  let calc = null;
  if (src.year) calc = rptCalcLib_({ months: rptMonthsAgg_(Number(src.year.period))[String(m.id)] || {} }, values.year);
  return { ok: true, lib: m, year: y0, src: src, values: values, calc: calc, bin: rptBinOf_(m.id), canApprove: rptCanApprove_(u, m) };
}

// ───────── API ─────────
function rptMeta_() {
  return { forms: RPT_FORMS, types: RPT_TYPES, statuses: RPT_ST, calc: RPT_CALC, blocks: RPT_BLOCKS, deadlines: rptDeadlines_(),
           start: RPT.START_YEAR, months: RPT_MONTHS };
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
    case 'rptCard': return rptCard_(u, b);
    case 'rptDeadlinesSave': return rptDeadlinesSave_(u, b);
    default: throw cabErr_('bad_action', 'Белгісіз әрекет');
  }
}
