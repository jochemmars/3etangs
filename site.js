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
    'html.menu-open .lang-btn{display:inline-flex!important;align-items:center}}';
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

  /* verblijf alvast kiezen via Boeken.dc.html?verblijf=... */
  (function () {
    var m = /[?&]verblijf=([^&]+)/.exec(location.search);
    if (!m) return;
    var wens = decodeURIComponent(m[1]), n = 0;
    var t = setInterval(function () {
      var sel = document.querySelector('select[name="verblijf"]');
      if (sel) {
        for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === wens) sel.selectedIndex = i;
        clearInterval(t);
      } else if (++n > 50) clearInterval(t);
    }, 100);
  })();

  function start() { if (taal !== 'nl') laad(); else alles(); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
