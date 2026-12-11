// ui/details.js — Mini-pages de détail ouvertes depuis les vignettes.
import { DOWL, FEEL, TYPE_LABELS } from '../config.js';
import { act, db, getA, isRest, sportOf, status, typeOf, ui } from '../state.js';
import { periodLabel, periodRange } from '../domain/period.js';
import { avgGap, exoIndex, exoKg, pstats, sessSummary, streak, weekdayCounts } from '../domain/stats.js';
import { fm, gapTxt, goBtn, KP, nodata, SEC, shortY, TBL, TR } from './blocks.js';
import { actRow } from './cards.js';
import { bindBars, bindCharts, bindDist, chartStore } from './charts.js';
import { CH, curveBody, curveCtl, cx } from './curves.js';
import { IC } from './icons.js';
import { openModal } from './modal.js';
import { miniLine, roseSvg, sparkBars } from './svg.js';
import { addDays, dn, makeBuckets, parse, shortDate, startOfWeek, today } from '../utils/date.js';
import { esc, fmtClock, fmtDur, fmtPace, nf } from '../utils/format.js';

const PER = () => { const { unit, anchor } = ui.per, [rs, re] = periodRange(unit, anchor); return { unit, anchor, rs, re, ss: db.sessions.filter(s => s.date >= rs && s.date <= re && !isRest(s)) }; };

function detailSpec(k, v) {
  const { unit, anchor, rs, re, ss } = PER(), c = pstats(rs, re), lbl = periodLabel(unit, anchor);
  const done = ss.filter(s => s.done && s.result), dist = done.filter(s => typeOf(s.actId) === 'distance');
  const weeks = Math.max(1, (dn(re < today() ? re : today()) - dn(rs) + 1) / 7);
  const bks = makeBuckets(rs, re, unit).slice(-16), spark = fn => `<div class="pbox">${sparkBars(bks.map(b => fn(pstats(b.s, b.e))), 'sparkp') || '<p class="hint">Pas assez de données.</p>'}</div>`;
  const perTxt = unit === 'week' ? 'par jour' : 'par semaine';

  if (k === 'sess') {
    const past = c.done + c.missed, rate = past ? Math.round(c.done / past * 100) : null;
    const cnt = weekdayCounts(ss), tot = cnt.map(a => a.reduce((t, x) => t + x.v, 0)), best = tot.indexOf(Math.max(...tot));
    const rows = [...c.byAct].sort((a, b) => b[1] - a[1]).map(([id, n]) => actRow(id, n, c.done, `${n} réalisée${n > 1 ? 's' : ''}`)).join('');
    const miss = ss.filter(s => status(s) === 'missed').sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 6);
    return { t: 'Séances réalisées', s: lbl, ic: 'check',
      body: KP([['Réalisées', c.done], ['Prévues', c.n, `${c.todo} à venir`], ['Tenues', rate != null ? rate + ' %' : '–', 'sur les séances passées'], ['Non réalisées', c.missed]]) +
        (c.done ? SEC('Quand t’entraînes-tu ?', `<div class="two pbox"><div>${roseSvg(cnt)}</div><div class="sec"><p>Jour le plus actif : <b>${DOWL[best]}</b> (${tot[best]} séance${tot[best] > 1 ? 's' : ''}).</p><p class="hint">Fréquence : ${fm(c.done / weeks)} séance${c.done / weeks >= 1.5 ? 's' : ''} par semaine.</p></div></div>`) + SEC('Par activité (touche pour détailler)', `<div class="alist">${rows}</div>`) : nodata('Aucune séance réalisée sur cette période.')) +
        (miss.length ? SEC('Séances non réalisées', TBL('1fr 1.4fr', ['Date', 'Activité'], miss.map(s => TR([esc(shortY(s.date)), esc(act(s.actId).name)], s.date)))) : ''),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="dist"') + goBtn('Calendrier', 'data-p="calendar"') };
  }
  if (k === 'km') {
    const km = dist.reduce((t, s) => t + (s.result.km || 0), 0), withKm = dist.filter(s => s.result.km), top = withKm.slice().sort((a, b) => b.result.km - a.result.km);
    const pk = dist.filter(s => s.result.km && s.result.time && sportOf(s.actId) === 'run'), pace = pk.length ? fmtPace(pk.reduce((t, s) => t + s.result.km, 0), pk.reduce((t, s) => t + s.result.time, 0)) : '–';
    const kmBy = { run: 0, bike: 0 }; dist.forEach(s => { const sp = sportOf(s.actId); if (sp in kmBy) kmBy[sp] += s.result.km || 0; });
    const both = kmBy.run > 0 && kmBy.bike > 0;
    return { t: 'Kilomètres', s: lbl, ic: 'route',
      body: KP([['Total', fm(km), 'km parcourus'], ['Sorties', withKm.length], ['Moyenne', withKm.length ? fm(km / withKm.length) : '–', 'km par sortie'], ['Plus longue', top[0] ? fm(top[0].result.km) : '–', 'km'], ['Allure moyenne', pace, '/km · course'], ['Rythme', fm(km / weeks), 'km par semaine']].concat(both ? [['Course à pied', fm(kmBy.run), 'km'], ['Vélo', fm(kmBy.bike), 'km']] : [])) +
        SEC(`Évolution ${perTxt}`, spark(s => s.km)) +
        (top.length ? SEC('Plus longues sorties', TBL('1.2fr 1fr 1fr 1fr', ['Date', 'Distance', 'Temps', 'Allure'], top.slice(0, 6).map(s => TR([esc(shortY(s.date)), fm(s.result.km) + ' km', s.result.time ? fmtClock(s.result.time) : '–', s.result.time && sportOf(s.actId) === 'run' ? fmtPace(s.result.km, s.result.time) : '–'], s.date)))) : nodata('Aucune sortie chronométrée sur cette période.')),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="km"') + goBtn('Allure', 'data-p="curves" data-f="pace"') };
  }
  if (k === 'time') {
    const withT = dist.filter(s => s.result.time), tot = withT.reduce((t, s) => t + s.result.time, 0), top = withT.slice().sort((a, b) => b.result.time - a.result.time);
    const by = new Map(); withT.forEach(s => by.set(s.actId, (by.get(s.actId) || 0) + s.result.time));
    return { t: 'Temps chronométré', s: lbl, ic: 'clock',
      body: KP([['Total', tot ? fmtDur(tot) : '0 min'], ['Séances', withT.length, 'avec un temps'], ['Moyenne', withT.length ? fmtDur(tot / withT.length) : '–', 'par séance'], ['Plus longue', top[0] ? fmtDur(top[0].result.time) : '–']]) +
        SEC(`Évolution ${perTxt}`, spark(s => s.time)) +
        (by.size ? SEC('Par activité', `<div class="alist">${[...by].sort((a, b) => b[1] - a[1]).map(([id, t]) => actRow(id, t, tot, fmtDur(t))).join('')}</div>`) : '') +
        (top.length ? SEC('Séances les plus longues', TBL('1.2fr 1fr 1fr', ['Date', 'Durée', 'Distance'], top.slice(0, 5).map(s => TR([esc(shortY(s.date)), fmtClock(s.result.time), s.result.km ? fm(s.result.km) + ' km' : '–'], s.date)))) : nodata('Aucun temps enregistré sur cette période.')),
      foot: goBtn('Voir les courbes', 'data-p="curves" data-f="pace"') };
  }
  if (k === 'dplus') {
    const withD = dist.filter(s => s.result.dplus > 0), tot = withD.reduce((t, s) => t + s.result.dplus, 0), top = withD.slice().sort((a, b) => b.result.dplus - a.result.dplus);
    const kmD = withD.reduce((t, s) => t + (s.result.km || 0), 0);
    return { t: 'Dénivelé positif', s: lbl, ic: 'mountain',
      body: KP([['Total', nf(Math.round(tot)), 'm de D+'], ['Sorties avec D+', withD.length], ['Moyenne', withD.length ? nf(Math.round(tot / withD.length)) : '–', 'm par sortie'], ['Record', top[0] ? nf(top[0].result.dplus) : '–', 'm'], ['Pente moyenne', kmD ? fm(tot / kmD) : '–', 'm de D+ par km']]) +
        SEC(`Évolution ${perTxt}`, spark(s => s.dplus)) +
        (top.length ? SEC('Plus gros dénivelés', TBL('1.2fr 1fr 1fr 1fr', ['Date', 'D+', 'Distance', 'D+ / km'], top.slice(0, 6).map(s => TR([esc(shortY(s.date)), nf(s.result.dplus) + ' m', s.result.km ? fm(s.result.km) + ' km' : '–', s.result.km ? fm(s.result.dplus / s.result.km) : '–'], s.date)))) : nodata('Aucun dénivelé enregistré sur cette période.')),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="dplus"') + goBtn('Records de D+', 'data-p="pr"') };
  }
  if (k === 'kg') {
    const ex = new Map();
    done.filter(s => typeOf(s.actId) === 'perf').forEach(s => (s.result.exos || []).forEach(e => {
      if (!e.n) return; const key = e.n.trim().toLowerCase(), o = ex.get(key) || { n: e.n.trim(), vol: 0, max: 0, sets: 0, days: new Set() };
      o.vol += exoKg(e); o.max = Math.max(o.max, e.k || 0); o.sets += e.s || (e.r ? 1 : 0); o.days.add(s.date); ex.set(key, o);
    }));
    const rows = [...ex].filter(([, o]) => o.vol > 0 || o.max > 0).sort((a, b) => b[1].vol - a[1].vol), nsess = done.filter(s => typeOf(s.actId) === 'perf').length;
    return { t: 'Charges soulevées', s: lbl, ic: 'dumbbell',
      body: KP([['Volume total', nf(Math.round(c.kg)), 'kg (séries × reps × kg)'], ['Séances de force', nsess], ['Moyenne', nsess ? nf(Math.round(c.kg / nsess)) : '–', 'kg par séance'], ['Exercices', rows.length]]) +
        SEC(`Évolution ${perTxt}`, spark(s => s.kg)) +
        (rows.length ? SEC('Par exercice (touche pour détailler)', `<div class="tbl" style="--cols:1.4fr 1fr 1fr .8fr"><div class="tr th"><span>Exercice</span><span>Volume</span><span>Charge max</span><span>Séries</span></div>${rows.map(([key, o]) => `<div class="tr lnkrow" role="button" tabindex="0" data-a="detail" data-k="exo" data-v="${esc(key)}"><span><b>${esc(o.n)}</b></span><span>${nf(Math.round(o.vol))} kg</span><span>${o.max ? nf(o.max) + ' kg' : '–'}</span><span>${o.sets}</span></div>`).join('')}</div>`) : nodata('Aucune charge saisie sur cette période.')),
      foot: goBtn('Progression des charges', 'data-p="curves" data-f="load"') + goBtn('Records de charge', 'data-p="pr"') };
  }
  if (k === 'streak') {
    const sk = streak(), th = startOfWeek(today()), cells = [];
    for (let i = 15; i >= 0; i--) { const w = addDays(th, -7 * i); cells.push(`<i class="${sk.wk.has(w) ? 'on' : ''} ${i === 0 ? 'cur' : ''}" title="Semaine du ${esc(shortDate(w))}">${parse(w).getDate()}</i>`); }
    const thisWeek = db.sessions.filter(s => s.done && s.date >= th && s.date <= addDays(th, 6)).length;
    return { t: 'Série de semaines', s: 'Au moins une séance validée par semaine', ic: 'flame',
      body: KP([['Série en cours', sk.cur, 'semaines'], ['Record', sk.best, 'semaines'], ['Semaines actives', sk.wk.size, 'au total'], ['Cette semaine', thisWeek, 'séance' + (thisWeek > 1 ? 's' : '') + ' validée' + (thisWeek > 1 ? 's' : '')]]) +
        SEC('16 dernières semaines (jour du lundi)', `<div class="pbox"><div class="wk">${cells.join('')}</div></div>`) +
        `<p class="${thisWeek ? 'mute' : ''}">${thisWeek ? 'La série est assurée pour cette semaine.' : 'Aucune séance validée cette semaine : valide-en une avant dimanche pour prolonger ta série.'}</p>`,
      foot: goBtn('Valider une séance', `data-p="today" data-d="${today()}"`, 'pri') };
  }
  if (k === 'feel') {
    const fs = done.filter(s => s.result.feeling), h = [0, 0, 0, 0, 0]; fs.forEach(s => h[s.result.feeling - 1]++);
    const mx = Math.max(1, ...h), by = new Map(); fs.forEach(s => { const o = by.get(s.actId) || { t: 0, n: 0 }; o.t += s.result.feeling; o.n++; by.set(s.actId, o); });
    return { t: 'Ressenti', s: lbl, ic: 'face',
      body: KP([['Moyenne', c.fn ? fm(c.fs / c.fn) : '–', 'sur 5'], ['Avis saisis', c.fn], ['Séances difficiles', h[0] + h[1], 'ressenti 1 ou 2'], ['Séances au top', h[3] + h[4], 'ressenti 4 ou 5']]) +
        (fs.length ? SEC('Répartition', `<div class="pbox"><div class="hist">${h.map((n, i) => `<div><em style="font-style:normal">${n}</em><i style="height:${n / mx * 85}%"></i><span>${FEEL[i][0]}</span></div>`).join('')}</div></div>`) +
          SEC('Moyenne par activité', `<div class="alist">${[...by].map(([id, o]) => actRow(id, o.t / o.n, 5, fm(o.t / o.n) + ' / 5')).join('')}</div>`) +
          SEC('Derniers avis', TBL('1.1fr 1.2fr 1fr', ['Date', 'Activité', 'Ressenti'], fs.slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 6).map(s => TR([esc(shortY(s.date)), esc(act(s.actId).name), `${FEEL[s.result.feeling - 1][0]} ${FEEL[s.result.feeling - 1][1]}`], s.date)))) : nodata('Aucun ressenti saisi sur cette période.')),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="feel"') };
  }
  if (k === 'act') {
    const a = getA(v); if (!a) return { t: 'Activité supprimée', s: '', ic: 'stats', body: nodata('Cette activité n’existe plus.') };
    const all = db.sessions.filter(s => s.actId === a.id), alld = all.filter(s => s.done), inP = ss.filter(s => s.actId === a.id), td = today();
    const next = all.filter(s => !s.done && s.date >= td).sort((x, y) => x.date < y.date ? -1 : 1)[0], last = alld.slice().sort((x, y) => x.date < y.date ? 1 : -1)[0];
    const kp = [['Réalisées', inP.filter(s => s.done).length, `sur ${inP.length} prévues · ${lbl}`], ['Au total', alld.length, 'séances validées'], ['Fréquence', gapTxt(avgGap(alld.map(s => s.date))), 'entre deux séances'], ['Dernière', last ? shortDate(last.date) : '–', next ? 'prochaine : ' + shortDate(next.date) : 'rien de prévu']];
    if (a.type === 'distance') { const t = pstats(rs, re); kp.push(['Km sur la période', fm(t.km), 'km'], ...(sportOf(a.id) === 'run' ? [['Allure moyenne', t.pk ? fmtPace(t.pk, t.pt) : '–', '/km']] : [])); }
    if (a.type === 'perf') { let kg = 0; inP.filter(s => s.done && s.result).forEach(s => (s.result.exos || []).forEach(e => kg += exoKg(e))); kp.push(['Volume sur la période', nf(Math.round(kg)), 'kg']); }
    if (a.type === 'qty') kp.push(['Quantité sur la période', nf(inP.filter(s => s.done && s.result).reduce((t, s) => t + (s.result.qty || 0), 0))]);
    const cnt = weekdayCounts(alld);
    return { t: a.name, s: `${TYPE_LABELS[a.type]} · toute la période d’utilisation`, ic: a.type === 'perf' ? 'dumbbell' : a.type === 'distance' ? 'route' : 'check',
      body: KP(kp) + (alld.length ? SEC('Jours habituels', `<div class="pbox"><div class="two"><div>${roseSvg(cnt)}</div><p class="hint">Plus le secteur est long, plus tu fais cette activité ce jour-là.</p></div></div>`) +
        SEC('Dernières séances', TBL('1fr 2fr', ['Date', 'Résultat'], alld.slice().sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 8).map(s => TR([esc(shortY(s.date)), esc(sessSummary(s))], s.date)))) : nodata('Aucune séance validée pour cette activité.')),
      foot: `<button class="btn ghost" data-a="editAct" data-id="${a.id}">Modifier l’activité</button>` + goBtn('Calendrier', 'data-p="calendar"') };
  }
  if (k === 'exo') {
    const ex = exoIndex().get(v); if (!ex) return { t: 'Exercice', s: '', ic: 'dumbbell', body: nodata('Aucune donnée pour cet exercice.') };
    const by = new Map();
    ex.rows.forEach(r => { const o = by.get(r.date) || { max: 0, vol: 0 }; o.max = Math.max(o.max, r.e.k); o.vol += exoKg(r.e); by.set(r.date, o); });
    const dates = [...by.keys()].sort(), pts = dates.map(d => ({ d, v: by.get(d).max })), ks = ex.rows.map(r => r.e.k);
    const maxRow = ex.rows.slice().sort((a, b) => b.e.k - a.e.k || (b.e.r || 0) - (a.e.r || 0))[0], vol = ex.rows.reduce((t, r) => t + exoKg(r.e), 0), g = avgGap(dates);
    const rm = Math.max(...ex.rows.map(r => r.e.k * (1 + (r.e.r || 1) / 30)));
    const delta_ = pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : null;
    return { t: ex.name, s: `${dates.length} séance${dates.length > 1 ? 's' : ''} · du ${shortY(dates[0])} au ${shortY(dates[dates.length - 1])}`, ic: 'dumbbell',
      body: KP([['Charge max', nf(maxRow.e.k), `kg · ${shortY(maxRow.date)}`], ['Charge moyenne', fm(ks.reduce((t, x) => t + x, 0) / ks.length), 'kg'], ['1RM estimé', fm(rm), 'kg (Epley)'], ['Volume total', nf(Math.round(vol)), 'kg'], ['Fréquence', gapTxt(g), `entre deux séances (${dates.length} au total)`], ['Évolution', delta_ == null ? '–' : (delta_ > 0 ? '+' : '') + fm(delta_), 'kg depuis la 1re séance']]) +
        SEC('Charge max par séance', `<div class="pbox">${miniLine(pts, x => nf(x) + ' kg')}</div>`) +
        SEC('Toutes les séries', TBL('1.1fr 1fr 1fr 1fr', ['Date', 'Séries × reps', 'Charge', 'Volume'], ex.rows.slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 14).map(r => TR([esc(shortY(r.date)), r.e.r != null ? `${r.e.s || 1} × ${r.e.r}` : '–', nf(r.e.k) + ' kg', nf(Math.round(exoKg(r.e))) + ' kg'], r.date)))),
      foot: goBtn('Voir la courbe', `data-p="curves" data-f="load" data-ex="${esc(v)}"`, 'pri') };
  }
  if (k === 'pr') {
    const [aid, T] = String(v).split('|'), a = act(aid), mine = db.sessions.filter(s => s.done && s.result && s.actId === aid);
    if (T === 'dp') {
      const top = mine.filter(s => s.result.dplus > 0).sort((x, y) => y.result.dplus - x.result.dplus);
      return { t: 'Record de dénivelé', s: a.name, ic: 'mountain',
        body: top.length ? KP([['Record', nf(top[0].result.dplus), `m · ${shortY(top[0].date)}`], ['Sorties avec D+', top.length], ['Moyenne', nf(Math.round(top.reduce((t, s) => t + s.result.dplus, 0) / top.length)), 'm']]) +
          SEC('Classement', TBL('.6fr 1.2fr 1fr 1fr', ['#', 'Date', 'D+', 'Distance'], top.slice(0, 10).map((s, i) => TR([i + 1, esc(shortY(s.date)), nf(s.result.dplus) + ' m', s.result.km ? fm(s.result.km) + ' km' : '–'], s.date)))) : nodata('Aucun dénivelé enregistré.'),
        foot: goBtn('Voir la courbe', 'data-p="curves" data-f="dplus"') };
    }
    const t = +T, q = mine.filter(s => s.result.km >= t && s.result.km <= t * 1.1 && s.result.time).map(s => ({ s, eq: s.result.time * t / s.result.km })).sort((x, y) => x.eq - y.eq);
    return { t: `Record ${t} km`, s: a.name, ic: 'pr',
      body: q.length ? KP([['Record', fmtClock(q[0].eq), `${fmtPace(t, q[0].eq)} /km`], ['Sorties qualifiées', q.length], ['Date du record', shortDate(q[0].s.date), String(parse(q[0].s.date).getFullYear())], ['Progression', q.length > 1 ? fmtClock(Math.abs(q[q.length - 1].eq - q[0].eq)) : '–', q.length > 1 ? 'entre ta pire et ta meilleure' : '']]) +
        SEC('Classement des sorties', TBL('.5fr 1.1fr 1fr 1fr 1fr', ['#', 'Date', 'Distance', 'Temps', 'Pour ' + t + ' km'], q.slice(0, 10).map((o, i) => TR([i + 1, esc(shortY(o.s.date)), fm(o.s.result.km) + ' km', fmtClock(o.s.result.time), fmtClock(o.eq)], o.s.date)))) +
        SEC('Évolution des temps', `<div class="pbox">${miniLine(q.slice().sort((x, y) => x.s.date < y.s.date ? -1 : 1).map(o => ({ d: o.s.date, v: o.eq })), x => fmtClock(x))}</div>`) +
        '<p class="hint">Une sortie compte si sa distance est comprise entre le palier et +10 % ; le temps est ramené au palier au prorata.</p>' : nodata(`Aucune sortie chronométrée entre ${t} et ${fm(t * 1.1)} km pour le moment.`),
      foot: goBtn('Voir l’allure', 'data-p="curves" data-f="pace"') };
  }
  if (k === 'chart') {
    const meta = CH.find(x => x[0] === v); if (!meta) return { t: 'Courbe', s: '', ic: 'curves', body: '' };
    const body = curveBody(v, 'p-'), st = chartStore['p-' + v];
    let stats = '';
    if (st) stats = SEC('Chiffres clés de la courbe', TBL('1.4fr 1fr 1fr 1fr 1fr', ['Série', 'Min', 'Max', 'Moyenne', 'Évolution'], st.series.filter(s => !s.dashed).map(s => {
      const vs = s.pts.map(p => p.v), a = vs[0], b = vs[vs.length - 1], ev = vs.length > 1 && a ? Math.round((b - a) / Math.abs(a) * 100) : null;
      return TR([`<i class="dot" style="--c:${s.color}"></i> ${esc(s.name)}`, st.fmt(Math.min(...vs)), st.fmt(Math.max(...vs)), st.fmt(vs.reduce((t, x) => t + x, 0) / vs.length), ev == null ? '–' : `${ev > 0 ? '↗ +' : ev < 0 ? '↘ −' : ''}${Math.abs(ev)} %`]);
    }))) + `<p class="hint">${st.bar ? 'Survole ou touche une barre pour voir le détail.' : 'Touche un point de la courbe pour ouvrir le jour correspondant.'}</p>`;
    return { t: meta[1](cx().per), s: lbl, ic: 'curves', body: `<div class="ctl chart-h" style="justify-content:flex-start">${curveCtl(v)}</div><div class="pbox">${body}</div>${stats}`,
      foot: goBtn('Voir les chiffres', 'data-p="stats"') + goBtn('Ouvrir dans Courbes', `data-p="curves" data-f="${v}"`, 'pri') };
  }
  return { t: 'Détail', s: '', ic: 'stats', body: '' };
}

function detailModal(k, v) {
  return {
    build() {
      const d = detailSpec(k, v);
      return `<div class="mh"><div class="gl">${IC[d.ic] || IC.stats}</div><div><h2>${esc(d.t)}</h2><p>${esc(d.s)}</p></div><button class="icon-btn" data-a="close" aria-label="Fermer">${IC.x}</button></div>${d.body}${d.foot ? `<div class="mfoot">${d.foot}</div>` : ''}`;
    },
    mount(sheet) { bindCharts(sheet); bindDist(sheet); bindBars(sheet); }
  };
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  detail: t => openModal(detailModal(t.dataset.k, t.dataset.v))
};
