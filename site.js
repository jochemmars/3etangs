/* Taalkeuze (NL, FR, EN) en het mobiele menu voor alle pagina's. */
(function () {
  'use strict';

  var TALEN = { nl: 'Nederlands', fr: 'Français', en: 'English' };
  var taal = 'nl';
  try { taal = localStorage.getItem('taal') || 'nl'; } catch (e) { /* geen opslag */ }
  if (!TALEN[taal]) taal = 'nl';

  var index = null;          // Nederlandse tekst -> plek in de lijst
  var lijst = null;          // { nl: [...], fr: [...], en: [...] }
  var origineel = new WeakMap();  // tekstknoop -> Nederlandse tekst
  var gezet = new WeakMap();      // tekstknoop -> tekst die wij erin zetten
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

  var REGELS = [
    [/^Toeristenbelasting \((.+)\)$/, { fr: 'Taxe de séjour ($1)', en: 'Tourist tax ($1)' }],
    [/^Beddengoed \((\d+) bedden\)$/, { fr: 'Linge de lit ($1 lits)', en: 'Bed linen ($1 beds)' }],
    [/^Huur (\d+) nachten$/, { fr: 'Location $1 nuits', en: 'Rent $1 nights' }],
    [/^Huur 1 week$/, { fr: 'Location 1 semaine', en: 'Rent 1 week' }],
    [/^Max\. (\d+) in (.+)$/, { fr: 'Max. $1 à $2', en: 'Max. $1 in $2' }]
  ];

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  function vertaal(nl) {
    if (taal === 'nl' || !lijst) return nl;
    var kern = norm(nl);
    if (!kern) return nl;
    var uit = null;
    var i = index.get(kern);
    if (i !== undefined && lijst[taal][i]) {
      uit = lijst[taal][i];
    } else {
      for (var r = 0; r < REGELS.length && uit === null; r++) {
        if (REGELS[r][0].test(kern)) uit = kern.replace(REGELS[r][0], REGELS[r][1][taal]);
      }
      if (uit === null) {
        var m = /^(.+) · (\d+) personen$/.exec(kern);
        if (m) uit = vertaal(m[1]) + ' · ' + m[2] + (taal === 'fr' ? ' personnes' : ' people');
      }
    }
    if (uit === null) return nl;
    var voor = /^\s*/.exec(nl)[0];
    var na = /\s*$/.exec(nl)[0];
    return voor + uit + na;
  }

  function knoop(n) {
    var nu = n.nodeValue;
    if (gezet.get(n) !== nu) origineel.set(n, nu);   // nieuw of door de pagina gewijzigd
    var nl = origineel.get(n);
    var doel = vertaal(nl);
    if (doel !== nu) { gezet.set(n, doel); n.nodeValue = doel; } else { gezet.set(n, nu); }
  }

  function element(el) {
    for (var a = 0; a < ATTRS.length; a++) {
      var naam = ATTRS[a];
      if (!el.hasAttribute(naam)) continue;
      var sleutel = 'data-nl-' + naam;
      var nu = el.getAttribute(naam);
      if (!el.hasAttribute(sleutel) || el.getAttribute('data-zet-' + naam) !== nu) el.setAttribute(sleutel, nu);
      var doel = vertaal(el.getAttribute(sleutel));
      el.setAttribute('data-zet-' + naam, doel);
      if (doel !== nu) el.setAttribute(naam, doel);
    }
  }

  function loop(wortel) {
    if (!wortel) return;
    if (wortel.nodeType === 3) { knoop(wortel); return; }
    if (wortel.nodeType !== 1) return;
    var tag = wortel.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || wortel.id === 'taalmenu') return;
    element(wortel);
    var w = document.createTreeWalker(wortel, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 1 && (n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.id === 'taalmenu')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) knoop(n); else element(n); }
  }

  var kijker = new MutationObserver(function (muts) {
    kijker.disconnect();
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'characterData') loop(m.target);
      else if (m.type === 'attributes') { if (m.target.nodeType === 1) element(m.target); }
      else for (var j = 0; j < m.addedNodes.length; j++) loop(m.addedNodes[j]);
    }
    kijk();
  });
  function kijk() {
    if (document.body) kijker.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function alles() {
    kijker.disconnect();
    document.documentElement.lang = taal;
    tekenAlle();
    loop(document.body);
    kijk();
  }

  function kies(t) {
    taal = t;
    try { localStorage.setItem('taal', t); } catch (e) { /* geen opslag */ }
    sluitMenu();
    if (t !== 'nl' && !lijst) laad(); else alles();
  }

  function laad() {
    fetch('i18n.json').then(function (r) { return r.json(); }).then(function (d) {
      lijst = d; index = new Map();
      for (var i = 0; i < d.nl.length; i++) index.set(norm(d.nl[i]), i);
      alles();
    }).catch(function () { /* zonder vertalingen blijft de pagina Nederlands */ });
  }

  /* ---- taalmenu ---- */
  function sluitMenu() { var m = document.getElementById('taalmenu'); if (m) m.remove(); }
  function openMenu(knop) {
    sluitMenu();
    var r = knop.getBoundingClientRect();
    var m = document.createElement('div');
    m.id = 'taalmenu'; m.setAttribute('role', 'menu');
    m.style.cssText = 'position:fixed;z-index:1000;top:' + (r.bottom + 6) + 'px;left:' + Math.max(8, Math.min(r.left, window.innerWidth - 176)) + 'px;width:168px;background:#FFFFFF;border:1px solid #E6DCCB;border-radius:14px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.14)';
    Object.keys(TALEN).forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', t === taal ? 'true' : 'false');
      b.textContent = TALEN[t]; b.lang = t;
      b.style.cssText = 'display:block;width:100%;min-height:44px;text-align:left;padding:0 14px;border:0;border-radius:10px;font:500 15px Inter,sans-serif;cursor:pointer;background:' + (t === taal ? '#286F94' : 'transparent') + ';color:' + (t === taal ? '#FFFFFF' : '#252525');
      b.addEventListener('click', function (e) { e.stopPropagation(); kies(t); });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var eerste = m.querySelector('[aria-checked="true"]'); if (eerste) eerste.focus();
  }

  /* ---- mobiel menu ---- */
  var stijl = document.createElement('style');
  stijl.textContent = '@media (max-width:1100px){' +
    'html.menu-open .nav-main{display:flex!important;order:5;flex:1 1 100%!important;flex-direction:column;padding:4px 0 12px;border-top:1px solid #E6DCCB}' +
    'html.menu-open .nav-main a{padding:13px 0!important;font-size:17px!important}' +
    'html.menu-open .lang-btn{display:inline-flex!important;align-items:center}' +
    'footer a{display:inline-block;padding:7px 0}}';
  stijl.textContent += '[data-kalender],[data-kalender-form]{min-width:0}' +
    '.kal-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}' +
    '.kal-wat{font-weight:600;font-size:16px;text-align:center}' +
    '.kal-knop{flex:0 0 44px;width:44px;height:44px;border:1px solid #C5CCD1;border-radius:999px;background:#FFFFFF;font-size:18px;color:#252525;cursor:pointer}' +
    '.kal-knop:disabled{opacity:.35;cursor:default}' +
    '.kal-maanden{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:20px 28px}' +
    '.kal-titel{margin:0 0 8px;font-weight:600;font-size:16px;text-transform:capitalize}' +
    '.kal-rooster{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}' +
    '.kal-kop{text-align:center;font-size:12px;color:#4F5B63;padding:4px 0;text-transform:lowercase}' +
    '.kal-dag{position:relative;min-height:40px;aspect-ratio:1;border:1px solid #D9DEE2;border-radius:10px;background:#FFFFFF;color:#252525;font:500 14px Inter,sans-serif;padding:0;cursor:pointer}' +
    '.kal-dag.kal-wissel{border:2px solid #286F94;font-weight:700;color:#1D5573}' +
    '.kal-dag.kal-bezet{background:#E4DED3;border-color:#E4DED3;color:#6B655B;text-decoration:line-through}' +
    '.kal-dag.kal-dicht{background:transparent;border-color:transparent;color:#A9A398}' +
    '.kal-dag.kal-dof{opacity:.45}' +
    '.kal-dag.kal-tussen{background:#D5E6EF;border-color:#D5E6EF;opacity:1}' +
    '.kal-dag.kal-eind{background:#286F94;border-color:#286F94;color:#FFFFFF;opacity:1;text-decoration:none}' +
    '.kal-dag:disabled{cursor:default}' +
    '.kal-dag:focus-visible,.kal-knop:focus-visible{outline:3px solid #D3B175;outline-offset:2px}' +
    '.kal-legenda{display:flex;flex-wrap:wrap;gap:8px 18px;margin:16px 0 0;font-size:14px;color:#33393E}' +
    '.kal-leg{display:inline-flex;align-items:center;gap:8px}' +
    '.kal-staal{display:inline-flex;align-items:center;justify-content:center;width:26px;min-height:26px;height:26px;border-radius:7px;font-size:12px;cursor:default}' +
    '.kal-status{margin:14px 0 0;padding:12px 14px;background:#F2EADC;border-radius:12px;font-size:15px;line-height:1.5}' +
    '.kal-fout{color:#8A3A1E;font-weight:600}' +
    '.kal-uitleg{margin:10px 0 0;font-size:14px;line-height:1.55;color:#4F5B63}' +
    '.kal-bij{margin:8px 0 0;font-size:13px;color:#4F5B63}' +
    '.kal-vraag{display:inline-flex;align-items:center;min-height:48px;margin-top:16px;padding:0 22px;border-radius:999px;background:#286F94;color:#FFFFFF!important;text-decoration:none;font-weight:600}';
  document.head.appendChild(stijl);

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target : e.target.parentElement;
    if (!el) return;
    var menuKnop = el.closest('.menu-btn');
    if (menuKnop) {
      var open = document.documentElement.classList.toggle('menu-open');
      menuKnop.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    var taalKnop = el.closest('.lang-btn');
    if (taalKnop) {
      if (document.getElementById('taalmenu')) sluitMenu(); else openMenu(taalKnop);
      return;
    }
    if (!el.closest('#taalmenu')) sluitMenu();
    if (el.closest('.nav-main a')) document.documentElement.classList.remove('menu-open');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { sluitMenu(); document.documentElement.classList.remove('menu-open'); }
  });
  window.addEventListener('resize', sluitMenu);
  window.addEventListener('scroll', sluitMenu, true);

  /* ---- formulieren ----
     Zonder FORM_ENDPOINT opent het mailprogramma van de bezoeker met een ingevuld bericht.
     Met een adres van een formulierdienst (die JSON aanneemt) gaat het bericht direct door. */
  var FORM_MAIL = 'info@3etangs.com';
  var FORM_ENDPOINT = '';

  function meld(form, tekst) {
    var s = form.querySelector('[data-form-status]');
    if (!s) return;
    s.textContent = tekst; s.style.display = 'block';
  }
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || !f.matches || !f.matches('form[data-form]')) return;
    e.preventDefault();
    var velden = f.querySelectorAll('[name]'), regels = [], data = {};
    for (var i = 0; i < velden.length; i++) {
      var v = velden[i].value.trim();
      if (!v) continue;
      data[velden[i].name] = v;
      regels.push(velden[i].getAttribute('data-label') + ': ' + v);
    }
    var boeking = f.getAttribute('data-form') === 'boeking';
    var onderwerp = boeking ? 'Aanvraag verblijf: ' + (data.verblijf || '') : 'Vraag via de website';
    var kalEl = f.querySelector('[data-kalender-form]');
    if (kalEl && kalData && kalData.verblijven[data.verblijf] && !(data.aankomst && data.vertrek)) {
      meld(f, 'Kies eerst je aankomst en vertrek in de kalender.'); kalEl.scrollIntoView({ block: 'center' }); return;
    }
    if (data.aankomst && data.vertrek && data.vertrek <= data.aankomst) {
      meld(f, 'De vertrekdatum moet na de aankomstdatum liggen.'); return;
    }
    if (FORM_ENDPOINT) {
      data.onderwerp = onderwerp; data.taal = taal;
      fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { if (!r.ok) throw new Error(); f.reset(); meld(f, 'Bedankt! Je bericht is verstuurd. We nemen snel contact met je op.'); })
        .catch(function () { meld(f, 'Versturen lukte niet. Mail ons op info@3etangs.com.'); });
      return;
    }
    meld(f, 'Je mailprogramma opent met je bericht. Verstuur de mail om hem bij ons te krijgen. Lukt dat niet? Mail dan naar info@3etangs.com.');
    window.location.href = 'mailto:' + FORM_MAIL + '?subject=' + encodeURIComponent(onderwerp) + '&body=' + encodeURIComponent(regels.join('\n'));
  });

  /* ---- beschikbaarheid ----
     beschikbaarheid.json bevat per verblijf de bezette en gesloten nachten.
     Een kalender staat op <div data-kalender="La Faine"> (pagina van een huisje)
     of op <div data-kalender-form> (aanvraagformulier, volgt de keuze bij Verblijf). */
  var kalData = null, kalBezig = false, kalenders = [];
  var DAG = 86400000;

  function isoVan(d) { return d.toISOString().slice(0, 10); }
  function datum(iso) { return new Date(iso + 'T00:00:00Z'); }
  function plus(iso, n) { return isoVan(new Date(datum(iso).getTime() + n * DAG)); }
  function weekdag(iso) { return datum(iso).getUTCDay(); }
  function vandaag() { var n = new Date(); return isoVan(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()))); }
  function inReeks(lijst, iso) {
    for (var i = 0; lijst && i < lijst.length; i++) if (iso >= lijst[i][0] && iso <= lijst[i][1]) return true;
    return false;
  }
  function inHoog(iso) { var h = kalData.hoogseizoen; return !!h && iso >= h[0] && iso <= h[1]; }
  function wisseldag(iso) { var w = weekdag(iso); return inHoog(iso) ? w === 6 : (w === 1 || w === 5 || w === 6); }
  /* status van een nacht: vrij, bezet of dicht (ook verleden en buiten de bekende periode) */
  function nacht(naam, iso) {
    var v = kalData.verblijven[naam];
    if (!v || iso < vandaag() || iso < kalData.van || iso > kalData.tot) return 'dicht';
    if (inReeks(v.dicht, iso)) return 'dicht';
    if (inReeks(v.bezet, iso)) return 'bezet';
    return 'vrij';
  }
  function kanAankomst(naam, iso) { return nacht(naam, iso) === 'vrij' && wisseldag(iso); }
  function kanVertrek(naam, a, iso) {
    if (!a || iso <= a || !wisseldag(iso) || iso > plus(kalData.tot, 1)) return false;
    var n = Math.round((datum(iso) - datum(a)) / DAG);
    if (n < (kalData.minNachten || 1) || n > 28) return false;
    for (var d = a; d < iso; d = plus(d, 1)) if (nacht(naam, d) !== 'vrij') return false;
    return true;
  }
  function fmt(iso, opties) {
    opties.timeZone = 'UTC';
    try { return new Intl.DateTimeFormat(taal, opties).format(datum(iso)); } catch (e) { return iso; }
  }
  function maak(tag, klasse, tekst) {
    var e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (tekst != null) e.textContent = tekst;
    return e;
  }

  function eersteMaand(naam) {
    var d = vandaag() > kalData.van ? vandaag() : kalData.van;
    for (var i = 0; i < 400; i++, d = plus(d, 1)) if (kanAankomst(naam, d)) return d.slice(0, 7);
    return vandaag().slice(0, 7);
  }
  function maandPlus(ym, n) {
    var j = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n;
    return isoVan(new Date(Date.UTC(j, m, 1))).slice(0, 7);
  }

  function tekenMaand(k, ym) {
    var doos = maak('div', 'kal-maand');
    doos.appendChild(maak('p', 'kal-titel', fmt(ym + '-01', { month: 'long', year: 'numeric' })));
    var rooster = maak('div', 'kal-rooster');
    for (var w = 0; w < 7; w++) rooster.appendChild(maak('span', 'kal-kop', fmt(plus('2024-01-01', w), { weekday: 'short' }).slice(0, 2)));
    var eerste = ym + '-01', leeg = (weekdag(eerste) + 6) % 7;
    for (var l = 0; l < leeg; l++) rooster.appendChild(maak('span'));
    for (var d = eerste; d.slice(0, 7) === ym; d = plus(d, 1)) {
      var st = nacht(k.naam, d), b = maak('button', 'kal-dag', String(+d.slice(8)));
      b.type = 'button'; b.setAttribute('data-dag', d);
      var kies = k.aankomst && !k.vertrek ? kanVertrek(k.naam, k.aankomst, d) : false;
      var start = kanAankomst(k.naam, d);
      if (st !== 'vrij') b.classList.add('kal-' + st);
      if (start || kies) b.classList.add('kal-wissel');
      if (k.aankomst && !k.vertrek && !kies && d !== k.aankomst) b.classList.add('kal-dof');
      if (d === k.aankomst || d === k.vertrek) b.classList.add('kal-eind');
      else if (k.aankomst && k.vertrek && d > k.aankomst && d < k.vertrek) b.classList.add('kal-tussen');
      if (kies) b.classList.remove('kal-bezet');
      if (!start && !kies && st !== 'vrij') b.disabled = true;
      b.setAttribute('aria-label', fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }) + (st === 'vrij' || kies ? '' : ' ✕'));
      if (d === k.aankomst || d === k.vertrek) b.setAttribute('aria-pressed', 'true');
      rooster.appendChild(b);
    }
    doos.appendChild(rooster);
    return doos;
  }

  function teken(k) {
    var el = k.el;
    while (el.firstChild) el.removeChild(el.firstChild);
    el.__kal = k;
    if (!kalData) return;
    if (k.wens) {
      if (kanAankomst(k.naam, k.wens[0]) && kanVertrek(k.naam, k.wens[0], k.wens[1])) { k.aankomst = k.wens[0]; k.vertrek = k.wens[1]; k.maand = k.aankomst.slice(0, 7); }
      k.wens = null;
    }
    var huisje = !!kalData.verblijven[k.naam];
    if (k.form) {
      var a = k.form.querySelector('[name="aankomst"]'), v = k.form.querySelector('[name="vertrek"]');
      if (a && v) {
        a.readOnly = v.readOnly = huisje;
        a.style.background = v.style.background = huisje ? '#F6F1E7' : '#FFFFFF';
        if (huisje) { a.value = k.aankomst || ''; v.value = k.vertrek || ''; }
      }
    }
    if (!huisje) {
      if (k.form) el.appendChild(maak('p', 'kal-uitleg', 'Voor de camping en de yoga-wandelweek vul je hieronder zelf je data in.'));
      return;
    }
    if (!k.maand) k.maand = eersteMaand(k.naam);
    var kop = maak('div', 'kal-nav');
    var vorige = maak('button', 'kal-knop', '←'), volgende = maak('button', 'kal-knop', '→');
    vorige.type = volgende.type = 'button';
    vorige.setAttribute('aria-label', 'Vorige maand'); volgende.setAttribute('aria-label', 'Volgende maand');
    vorige.setAttribute('data-stap', '-1'); volgende.setAttribute('data-stap', '1');
    if (k.maand <= vandaag().slice(0, 7)) vorige.disabled = true;
    if (maandPlus(k.maand, 1) >= kalData.tot.slice(0, 7)) volgende.disabled = true;
    kop.appendChild(vorige); kop.appendChild(maak('span', 'kal-wat', k.form ? 'Kies je aankomst en vertrek' : k.naam)); kop.appendChild(volgende);
    el.appendChild(kop);
    var maanden = maak('div', 'kal-maanden');
    maanden.appendChild(tekenMaand(k, k.maand));
    maanden.appendChild(tekenMaand(k, maandPlus(k.maand, 1)));
    el.appendChild(maanden);

    var leg = maak('div', 'kal-legenda');
    [['kal-wissel', 'Aankomst of vertrek mogelijk'], ['', 'Vrij'], ['kal-bezet', 'Bezet'], ['kal-eind', 'Jouw keuze']].forEach(function (r) {
      var item = maak('span', 'kal-leg');
      var blok = maak('span', 'kal-dag kal-staal ' + r[0], r[0] === 'kal-wissel' ? '6' : '');
      blok.setAttribute('aria-hidden', 'true');
      item.appendChild(blok); item.appendChild(maak('span', null, r[1]));
      leg.appendChild(item);
    });
    el.appendChild(leg);

    var status = maak('p', 'kal-status'); status.setAttribute('role', 'status');
    if (k.melding) status.appendChild(maak('span', 'kal-fout', k.melding));
    else if (k.aankomst) {
      var lang = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      status.appendChild(maak('span', null, 'Aankomst:')); status.appendChild(maak('strong', null, ' ' + fmt(k.aankomst, lang) + ' '));
      if (k.vertrek) {
        status.appendChild(maak('span', null, 'Vertrek:')); status.appendChild(maak('strong', null, ' ' + fmt(k.vertrek, lang) + ' '));
        status.appendChild(maak('span', 'kal-nachten', '(' + Math.round((datum(k.vertrek) - datum(k.aankomst)) / DAG) + ' '));
        status.lastChild.appendChild(maak('span', null, 'nachten')); status.lastChild.appendChild(document.createTextNode(')'));
      } else status.appendChild(maak('span', null, 'Kies nu je vertrekdag.'));
    } else status.appendChild(maak('span', null, 'Kies eerst je aankomstdag.'));
    el.appendChild(status);
    el.appendChild(maak('p', 'kal-uitleg', 'In het hoogseizoen (26 juni tot 28 augustus) kies je hele weken van zaterdag tot zaterdag. Daarbuiten kan ook een weekend (vrijdag tot maandag) of een midweek (maandag tot vrijdag).'));
    if (!k.form) {
      var link = maak('a', 'kal-vraag', k.aankomst && k.vertrek ? 'Vraag deze periode aan' : 'Vraag een verblijf aan');
      link.href = 'Boeken.dc.html?verblijf=' + encodeURIComponent(k.naam) + (k.aankomst && k.vertrek ? '&aankomst=' + k.aankomst + '&vertrek=' + k.vertrek : '');
      el.appendChild(link);
    }
    el.appendChild(maak('p', 'kal-bij', 'Stand van de kalender:'));
    el.lastChild.appendChild(document.createTextNode(' ' + fmt(kalData.bijgewerkt, { day: 'numeric', month: 'long', year: 'numeric' })));
  }

  function klikDag(k, d) {
    k.melding = '';
    if (k.aankomst && !k.vertrek && kanVertrek(k.naam, k.aankomst, d)) k.vertrek = d;
    else if (kanAankomst(k.naam, d)) { k.aankomst = d; k.vertrek = ''; }
    else if (nacht(k.naam, d) !== 'vrij') k.melding = 'Deze dag is niet vrij.';
    else if (k.aankomst && !k.vertrek && d > k.aankomst && wisseldag(d)) k.melding = 'Deze periode kan niet: te kort of er zit een bezette nacht tussen.';
    else k.melding = inHoog(d) ? 'In het hoogseizoen kun je alleen op zaterdag aankomen en vertrekken.' : 'Aankomen en vertrekken kan op maandag, vrijdag en zaterdag.';
    teken(k);
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('.kal-dag[data-dag], .kal-knop') : null;
    if (!t) return;
    var el = t.closest('[data-kalender], [data-kalender-form]');
    var k = el && el.__kal;
    if (!k || !kalData) return;
    if (t.hasAttribute('data-stap')) { k.maand = maandPlus(k.maand, +t.getAttribute('data-stap')); teken(k); }
    else klikDag(k, t.getAttribute('data-dag'));
    var terug = el.querySelector(t.hasAttribute('data-stap') ? '[data-stap="' + t.getAttribute('data-stap') + '"]' : '[data-dag="' + t.getAttribute('data-dag') + '"]');
    if (terug && !terug.disabled) terug.focus({ preventScroll: true });
  });
  document.addEventListener('change', function (e) {
    var s = e.target;
    if (!s || s.name !== 'verblijf' || !s.form) return;
    var el = s.form.querySelector('[data-kalender-form]');
    if (!el || !el.__kal) return;
    var k = el.__kal;
    k.naam = s.value; k.aankomst = k.vertrek = k.melding = ''; k.maand = '';
    teken(k);
  });

  function zoekKalenders() {
    var els = document.querySelectorAll('[data-kalender], [data-kalender-form]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.__kal && (el.firstChild || !kalData)) continue;
      var k = el.__kal || { el: el, naam: el.getAttribute('data-kalender') || '', aankomst: '', vertrek: '', melding: '', maand: '' };
      if (!el.__kal && el.hasAttribute('data-kalender-form')) {
        k.form = el.closest('form');
        var sel = k.form && k.form.querySelector('select[name="verblijf"]');
        if (!sel) continue;
        var q = function (n) { var m = new RegExp('[?&]' + n + '=([^&]+)').exec(location.search); return m ? decodeURIComponent(m[1]) : ''; };
        var wens = q('verblijf');
        for (var o = 0; wens && o < sel.options.length; o++) if (sel.options[o].value === wens) sel.selectedIndex = o;
        k.naam = sel.value;
        var a = q('aankomst'), v = q('vertrek');
        if (/^\d{4}-\d\d-\d\d$/.test(a) && /^\d{4}-\d\d-\d\d$/.test(v)) k.wens = [a, v];
      }
      if (kalenders.indexOf(k) < 0) kalenders.push(k);
      if (kalData) teken(k); else el.__kal = k;
    }
    if (els.length && !kalData && !kalBezig) {
      kalBezig = true;
      fetch('beschikbaarheid.json').then(function (r) { return r.json(); }).then(function (d) { kalData = d; zoekKalenders(); })
        .catch(function () { kalBezig = false; });
    }
  }
  function tekenAlle() { for (var i = 0; i < kalenders.length; i++) if (kalenders[i].el.isConnected && kalData) teken(kalenders[i]); }
  setInterval(zoekKalenders, 400);

  function start() { if (taal !== 'nl') laad(); else alles(); zoekKalenders(); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
