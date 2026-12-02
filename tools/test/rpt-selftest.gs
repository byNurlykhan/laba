/**
 * Есеп жүйесінің сынағы (Reports.gs). ТЕК «Лаба база» кестесінің СЫНАҚ КӨШІРМЕСІНДЕ іске қосыңыз.
 * Нақты пайдаланушы керек емес: облыстық және аудандық әдіскер рөлі уақытша объектімен жасалады.
 * Нәтиже Execution log-қа жазылады: ✓ – өтті, ✗ – өтпеді.
 * Әр іске қосу «СЫНАҚ ККАА-ссмм …» атауымен жаңа файлдар жасайды: бұрынғы деректер өшірілмейді.
 */
function rptSelfTest() {
  RPT.PREFIX = 'СЫНАҚ ' + Utilities.formatDate(new Date(), 'Asia/Almaty', 'MMdd-HHmm') + ' ';
  const res = [], ok = (name, cond, extra) => res.push((cond ? '✓ ' : '✗ ') + name + (extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 300) : ''));
  const tryErr = f => { try { return f(); } catch (e) { return { thrown: String(e.message || e) }; } };
  const admin = cabUsers_().find(x => x.role === 'admin');
  const meta = cabLibMeta_();
  const lib = Object.keys(meta).map(k => meta[k]).find(m => m.unit.indexOf('D:') === 0 && m.st === 'rural');
  const obl = Object.assign({}, admin, { role: 'oblast', unit_id: lib.oblast, full_name: 'Сынақ облыстық әдіскер', institution: 'Сынақ ОӘҒК', user_id: 'test_obl' });
  const dist = Object.assign({}, admin, { role: 'district', unit_id: lib.unit, full_name: 'Сынақ аудандық әдіскер', institution: 'Сынақ ОКЖ', user_id: 'test_dist' });
  ok('Сынақ кітапханасы: ' + lib.id + ' ' + lib.name + ' (' + lib.unit + ')', true);
  ok('аудандық әдіскер қабылдай алмайды', !rptCanApprove_(dist, lib));
  ok('облыстық әдіскер қабылдай алады', rptCanApprove_(obl, lib));

  // кезеңдер мен мерзімдер
  const pm = rptPeriod_('month', '2026-10');
  ok('айлық мерзім: келесі айдың 5-і', pm.deadline === '2026-11-05', pm.deadline);
  ok('тоқсандық мерзім: келесі айдың 10-ы', rptPeriod_('quarter', '2026-Q3').deadline === '2026-10-10');
  ok('жылдық мерзім: 15 қаңтар', rptPeriod_('year', '2026').deadline === '2027-01-15');
  ok('болашақ айға есеп енгізуге болмайды', !!tryErr(() => rptPeriod_('month', '2027-02')).thrown);
  ok('2025 жылға есеп енгізуге болмайды', !!tryErr(() => rptPeriod_('year', '2025')).thrown);

  // тексеру ережелері
  let v = rptValidate_('month', {}, true);
  ok('бос міндетті өріс – қате (жіберуде)', v.errors.m_users_total === 'Міндетті өріс');
  ok('міндетті емес өріс бос болса – қате жоқ', !v.errors.m_users_youth);
  ok('жобада бос өріс рұқсат', Object.keys(rptValidate_('month', {}, false).errors).length === 0);
  v = rptValidate_('month', { m_users_total: '10', m_users_children: '12' }, false);
  ok('«соның ішінде» жалпыдан асса – қате', !!v.errors.m_users_children, v.errors.m_users_children);
  v = rptValidate_('month', { m_users_total: '0', m_visits: '' }, false);
  ok('0 мен бос әртүрлі сақталады', v.vals.m_users_total === '0' && v.vals.m_visits === '');
  ok('теріс сан – қате', !!rptValidate_('month', { m_visits: '-5' }, false).errors.m_visits);
  ok('бүтін өрісте бөлшек – қате', !!rptValidate_('month', { m_visits: '2,5' }, false).errors.m_visits);
  ok('ақша өрісінде бөлшек рұқсат', rptValidate_('quarter', { q_exp_total: '1500,75' }, false).vals.q_exp_total === '1500.75');
  ok('БСН 12 сан болмаса – қате', !!rptValidate_('passport', { p_bin: '12345' }, false).errors.p_bin);
  ok('ӘАОЖ 9 сан болмаса – қате', !!rptValidate_('passport', { p_kato: '1234567890' }, false).errors.p_kato);
  ok('шартты өріс: «иә» болса сан міндетті', !!rptValidate_('year', { y_branches_has: 'иә' }, true).errors.y_branches);
  ok('шартты өріс: «жоқ» болса сан керек емес', !rptValidate_('year', { y_branches_has: 'жоқ' }, true).errors.y_branches);
  ok('қор түрлерінің қосындысы жалпы қордан аспауы керек',
     !!rptValidate_('year', { y_fund_total: '100', y_fund_books: '80', y_fund_periodicals: '30' }, false).errors.y_fund_books);
  ok('кітапханашылар IV тоқсандағы қызметкерден аспауы керек',
     !!rptValidate_('year', { y_staff_librarians: '5' }, false, { q4staff: '3' }).errors.y_staff_librarians);
  ok('51-жол 49-жолдан аспауы керек', !!rptValidate_('month', { m_events: '3', m_trainings: '4' }, false).errors.m_trainings);
  ok('52-жол 49-жолдан аспауы керек', !!rptValidate_('month', { m_events: '3', m_events_online: '4' }, false).errors.m_events_online);
  ok('63-жол 62-жолдан аспауы керек', !!rptValidate_('quarter', { q_exp_total: '100', q_exp_acquisition: '150,5' }, false).errors.q_exp_acquisition);
  ok('39-жол 34-жолдан аспауы керек', !!rptValidate_('quarter', { q_users_active: '50' }, false, { m34: '40' }).errors.q_users_active);
  ok('кітапхана түрі: «республикалық» бар', rptValidate_('passport', { p_type: 'республикалық' }, false).vals.p_type === 'республикалық');
  ok('кітапхана түрі: «жасөспірімдер» жоқ', !!rptValidate_('passport', { p_type: 'жасөспірімдер' }, false).errors.p_type);
  ok('72 көрсеткіштің бәрінде нөмір бар', Object.keys(RPT_FORMS).every(t => rptFields_(t).every(x => !!x.n)));

  // толық айлық есеп
  const month = (o) => Object.assign({ m_users_total: '1000', m_users_children: '400', m_users_new: '30', m_visits: '2000',
    m_loans: '3000', m_loans_kaz: '2500', m_events: '10', p_reporter: 'Сынақ Сынақұлы, 8 700 000 00 00' }, o || {});
  let r = rptSave_(dist, { id: lib.id, ptype: 'month', period: '2026-10', mode: 'draft', values: { m_users_total: '900' } });
  ok('жоба сақталды', r.ok && r.status === 'draft', r);
  r = rptSave_(dist, { id: lib.id, ptype: 'month', period: '2026-10', mode: 'submit', values: { m_users_total: '900' } });
  ok('толық емес есепті жіберуге болмайды', !r.ok && r.error === 'invalid', Object.keys(r.fields || {}));
  r = rptSave_(dist, { id: lib.id, ptype: 'month', period: '2026-10', mode: 'submit', values: month() });
  ok('аудандық әдіскер жібергенде – «Жіберілді»', r.ok && r.status === 'submitted', r);
  r = rptSave_(dist, { id: lib.id, ptype: 'month', period: '2026-10', mode: 'draft', values: month({ m_visits: '1' }) });
  ok('жіберілген есепті өзгертуге болмайды', !r.ok && r.error === 'locked', r.msg);
  ok('кезекте облыстық әдіскерге көрінеді', rptQueue_(obl).rows.some(x => x.id === lib.id && x.period === '2026-10'));
  r = rptReview_(obl, { id: lib.id, ptype: 'month', period: '2026-10', decision: 'return', comment: '' });
  ok('ескертусіз қайтаруға болмайды', !r.ok);
  r = rptReview_(obl, { id: lib.id, ptype: 'month', period: '2026-10', decision: 'return', comment: 'Келушілер санын тексеріңіз' });
  ok('ескертумен қайтарылды', r.ok && r.status === 'returned', r);
  r = rptSave_(dist, { id: lib.id, ptype: 'month', period: '2026-10', mode: 'submit', values: month({ m_visits: '2100' }) });
  ok('қайтарылған есепті түзетіп, қайта жіберуге болады', r.ok && r.status === 'submitted', r);
  r = rptReview_(obl, { id: lib.id, ptype: 'month', period: '2026-10', decision: 'accept' });
  ok('облыстық әдіскер қабылдады', r.ok && r.status === 'accepted', r);
  const got = rptGet_(dist, { id: lib.id, ptype: 'month', period: '2026-10' });
  ok('қабылданған есеп әдіскерге оқуға ғана ашық', got.status === 'accepted' && got.canEdit === false);
  ok('мәндер сақталды', got.values.m_visits === '2100' && got.values.m_users_total === '1000', got.values);
  const T10 = rptTab_(rptPeriod_('month', '2026-10'), false);
  ok('айлық файл, «Қазан» парағы', T10 && T10.sh.getName() === 'Қазан' && T10.sh.getParent().getName() === rptBookName_('month', 2026), T10 && T10.sh.getParent().getName());
  ok('2-жолда нөмірлі қазақша атау', String(T10.sh.getRange(2, T10.col.m_users_total + 1).getValue()).indexOf('34. Тіркелген оқырмандар') === 0);
  const ids10 = T10.sh.getRange(3, T10.col.lib_id + 1, T10.sh.getLastRow() - 2, 1).getValues().map(x => String(x[0])).filter(x => x === String(lib.id));
  ok('бір кітапхана = бір жол (бірнеше сақтаудан кейін де)', ids10.length === 1, ids10.length);
  ok('сан ұяшықта сан ретінде', typeof T10.sh.getRange(rptFindRow_(T10, lib.id), T10.col.m_visits + 1).getValue() === 'number');

  // 50% ескерту
  r = rptSave_(dist, { id: lib.id, ptype: 'month', period: '2026-11', mode: 'submit', values: month({ m_visits: '5000' }) });
  ok('50%-дан көп өзгеріс – ескерту, бірақ бұғаттамайды', r.ok && r.warnings.indexOf('m_visits') > -1, r.warnings);
  ok('жинақталған өріс өзгермесе – ескерту жоқ', r.warnings.indexOf('m_users_total') < 0);

  // тізім және мерзімі өткен есептер
  const L = rptList_(obl, { ptype: 'month', period: '2026-10' });
  const me = L.libs.find(x => x.id === lib.id);
  ok('тізімде мәртебе көрінеді', me && me.status === 'accepted' && !me.overdue, me);
  ok('тапсырмағандар «мерзімі өтті» деп белгіленеді', L.libs.filter(x => !x.status).every(x => x.overdue), L.libs.length);

  // паспорт және БСН
  r = rptSave_(dist, { id: lib.id, ptype: 'passport', period: '2026-Q4', mode: 'submit', values: {
    p_name: lib.name, p_bin: '123456789012', p_type: 'ауылдық', p_founder: 'Жергілікті атқарушы орган (әкімдік)',
    p_region: lib.region + ', ' + lib.district + ', сынақ ауылы', p_kato: '123456789', p_settlement: 'ауыл', p_address: 'Сынақ көшесі, 1',
    p_phone: '8 700 000 00 00', p_email: 'test@example.kz', p_head: 'Сынақ басшы, 8 700', p_reporter: 'Сынақ Сынақұлы' } });
  ok('паспорт жіберілді', r.ok && r.status === 'submitted', r);
  ok('БСН келесі есептерге беріледі', rptBinOf_(lib.id) === '123456789012', rptBinOf_(lib.id));

  // жылдық есеп және есептелетін көрсеткіштер
  r = rptSave_(dist, { id: lib.id, ptype: 'quarter', period: '2026-Q4', mode: 'submit', values: {
    q_acquired: '50', q_withdrawn: '5', q_staff_actual: '3', p_reporter: 'Сынақ' } });
  ok('IV тоқсан жіберілді', r.ok, r);
  r = rptSave_(dist, { id: lib.id, ptype: 'month', period: '2026-12', mode: 'submit', values: month({ m_users_total: '1200', m_loans: '6000', m_loans_kaz: '5000' }) });
  rptReview_(obl, { id: lib.id, ptype: 'month', period: '2026-12', decision: 'accept' });
  rptReview_(obl, { id: lib.id, ptype: 'month', period: '2026-11', decision: 'accept' });
  r = rptSave_(obl, { id: lib.id, ptype: 'quarter', period: '2026-Q4', mode: 'submit', values: { q_users_active: '1500' } });
  ok('белсенді оқырман желтоқсандағы оқырманнан (1200) көп болса – қате', !r.ok && r.fields && !!r.fields.q_users_active, r.fields);
  const year = { y_population: '4000', y_branches_has: 'жоқ', y_mobile_has: 'иә', y_mobile: '1', y_e_library: 'иә', y_area_total: '120,5',
    y_building_status: 'меншік / жақсы', y_seats: '20', y_pc_public: '3', y_internet: 'иә', y_wifi: 'жоқ', y_hours_week: '40',
    y_fund_total: '12000', y_fund_kaz: '9000', y_fund_books: '11000', y_fund_periodicals: '500', y_staff_units: '2,5',
    y_staff_librarians: '5', p_reporter: 'Сынақ' };
  r = rptSave_(dist, { id: lib.id, ptype: 'year', period: '2026', mode: 'submit', values: year });
  ok('кітапханашылар IV тоқсаннан көп болса – жіберуге болмайды', !r.ok && r.fields && !!r.fields.y_staff_librarians, r.fields);
  year.y_staff_librarians = '2';
  r = rptSave_(dist, { id: lib.id, ptype: 'year', period: '2026', mode: 'submit', values: year });
  ok('жылдық есеп жіберілді', r.ok && r.status === 'submitted', r);
  rptReview_(obl, { id: lib.id, ptype: 'year', period: '2026', decision: 'accept' });
  const gy = rptGet_(obl, { id: lib.id, ptype: 'year', period: '2026' });
  // кітап беру: 3000 (қаз.) + 3000 (қар.) + 6000 (жел.) = 12000; оқырмандар (желтоқсан) = 1200
  ok('оқылу = 12000 / 1200 = 10', gy.calc.c_reading === '10', gy.calc);
  ok('айналымдылық = 12000 / 12000 = 1', gy.calc.c_turnover === '1');
  ok('тұрғындарды қамту = 1200 / 4000 × 100 = 30', gy.calc.c_coverage === '30');
  ok('бір кітапханашыға = 1200 / 2 = 600', gy.calc.c_per_librarian === '600');

  // жиынтық
  const sm = rptSummary_(obl, { ptype: 'month', period: '2026-10' });
  ok('облыс жиынтығы: аудандар бойынша', sm.by === 'unit' && sm.groups.length > 0, { groups: sm.groups.length, total: sm.total.libs });
  ok('жиынтықта қабылданған есептің мәні қосылды', sm.total.sums.m_visits === 2100 && sm.total.n.m_visits === 1, sm.total.sums);
  const sy = rptSummary_(obl, { ptype: 'year', period: '2026', withLibs: true });
  ok('жылдық жиынтықта есептелетін көрсеткіштер бар', sy.total.calc && sy.total.calc.c_reading === '10', sy.total.calc);
  ok('экспортқа кітапханалар бойынша жолдар келеді', (sy.libs || []).some(x => x.id === lib.id && x.v.y_population === '4000'));
  const sa = rptSummary_(admin, { ptype: 'month', period: '2026-10' });
  ok('республика жиынтығы: облыстар бойынша', sa.by === 'oblast' && sa.groups.length >= 17, sa.groups.length);

  // мерзімдерді баптау
  r = rptDeadlinesSave_(admin, { month_day: 7, quarter_day: 12, year_date: '01-20' });
  ok('мерзімдер өзгертілді', r.ok && rptPeriod_('month', '2026-10').deadline === '2026-11-07', r.deadlines);
  rptDeadlinesSave_(admin, { month_day: 5, quarter_day: 10, year_date: '01-15' });
  ok('рұқсатсыз мерзім өзгертуге болмайды', !!tryErr(() => rptDeadlinesSave_(dist, { month_day: 1, quarter_day: 1, year_date: '01-01' })).thrown);

  // кітапхана паспорты (9 блок)
  const cd = rptCard_(obl, { id: lib.id, year: 2026 });
  ok('паспорт: айлық есеп – соңғы кезең (желтоқсан)', cd.src.month && cd.src.month.period === '2026-12', cd.src.month);
  ok('паспорт: тұрақты мәліметтер мен жылдық мәндер', cd.values.passport.p_bin === '123456789012' && cd.values.year.y_population === '4000');
  ok('паспорт: есептелетін көрсеткіштер', cd.calc && cd.calc.c_reading === '10', cd.calc);

  ['month', 'quarter', 'year', 'passport'].forEach(t => { const b = rptBook_(t, 2026, false); ok('файл: ' + (b ? b.getName() + ' (' + b.getId() + ')' : t + ' жоқ'), !!b); });
  const failed = res.filter(x => x[0] === '✗').length;
  res.push(failed ? '══ ӨТПЕДІ: ' + failed + ' / ' + res.length : '══ БАРЛЫҒЫ ӨТТІ: ' + res.length);
  Logger.log(res.join('\n'));
  return res.join('\n');
}
