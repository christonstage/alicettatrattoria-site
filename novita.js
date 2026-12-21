/* Riquadro “Novità” del sito alicettatrattoria.it.
   Solo lettura: non invia dati al Worker e non usa cookie. */
(function () {
  'use strict';

  var ENDPOINT = 'https://alicetta-ai-proxy.overunitmachine.workers.dev/api/sito';
  var TIMEOUT_MS = 4000;
  var CACHE_MS = 5 * 60 * 1000;
  var CACHE_KEY = 'cbbSitoNovitaV1';
  var MAX_AVVISI = 3;
  var MAX_POST = 5;

  var strip = document.getElementById('novitaAvvisi');
  var stripList = document.getElementById('novitaAvvisiLista');
  var section = document.getElementById('novita');
  var postList = document.getElementById('novitaPost');
  if (!strip || !stripList || !section || !postList) return;

  function testo(v) {
    return (v == null ? '' : String(v)).trim();
  }

  function scadenzaAttiva(s) {
    var t = testo(s);
    if (!t) return true;
    var fine;
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) fine = new Date(t + 'T23:59:59').getTime();
    else fine = Date.parse(t);
    return Number.isFinite(fine) && Date.now() <= fine;
  }

  function fotoValida(raw) {
    var t = testo(raw);
    if (!t) return '';
    try {
      var u = new URL(t);
      if (u.protocol !== 'https:') return '';
      if (u.username || u.password) return '';
      return u.href;
    } catch (e) {
      return '';
    }
  }

  function leggiCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var box = JSON.parse(raw);
      if (!box || typeof box.t !== 'number' || Date.now() - box.t > CACHE_MS) return null;
      return box.d;
    } catch (e) {
      return null;
    }
  }

  function itData(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : v;
  }

  function scriviCache(data) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: data }));
    } catch (e) {}
  }

  function svuota(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function creaAvviso(a) {
    var box = document.createElement('div');
    box.className = 'novita-avviso';
    var titolo = document.createElement('strong');
    titolo.textContent = testo(a && a.titolo);
    var corpo = document.createElement('span');
    corpo.textContent = testo(a && a.testo);
    box.appendChild(titolo);
    if (corpo.textContent) box.appendChild(corpo);
    var scad = testo(a && a.scadenza);
    if (scad) {
      var s = document.createElement('span');
      s.className = 'novita-scad';
      s.textContent = 'Fino al ' + itData(scad);
      box.appendChild(s);
    }
    return box;
  }

  function creaPost(p) {
    var card = document.createElement('article');
    card.className = 'novita-post';
    var foto = fotoValida(p && p.foto);
    if (foto) {
      var img = document.createElement('img');
      img.src = foto;
      img.alt = testo(p && p.titolo) || 'Foto della novità';
      img.width = 800;
      img.height = 450;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      card.appendChild(img);
    }
    var body = document.createElement('div');
    body.className = 'novita-post-body';
    var h3 = document.createElement('h3');
    h3.textContent = testo(p && p.titolo) || 'Novità';
    body.appendChild(h3);
    var txt = testo(p && p.testo);
    if (txt) {
      var par = document.createElement('p');
      par.textContent = txt;
      body.appendChild(par);
    }
    var data = testo(p && p.data);
    if (data) {
      var time = document.createElement('time');
      time.textContent = itData(data);
      if (/^\d{4}-\d{2}-\d{2}$/.test(data)) time.dateTime = data;
      body.appendChild(time);
    }
    card.appendChild(body);
    return card;
  }

  function render(data) {
    var avvisi = Array.isArray(data && data.avvisi) ? data.avvisi.filter(function (a) {
      return a && testo(a.titolo) && scadenzaAttiva(a.scadenza);
    }).slice(0, MAX_AVVISI) : [];
    var post = Array.isArray(data && data.post) ? data.post.filter(function (p) {
      return p && testo(p.titolo);
    }).slice(0, MAX_POST) : [];

    svuota(stripList);
    if (avvisi.length) {
      avvisi.forEach(function (a) { stripList.appendChild(creaAvviso(a)); });
      strip.hidden = false;
    } else {
      strip.hidden = true;
    }

    svuota(postList);
    if (post.length) {
      post.forEach(function (p) { postList.appendChild(creaPost(p)); });
      section.hidden = false;
    } else {
      section.hidden = true;
    }
  }

  function carica() {
    var cached = leggiCache();
    if (cached) {
      render(cached);
      return;
    }

    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    fetch(ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'omit',
      signal: ctrl.signal
    }).then(function (resp) {
      if (!resp.ok) return null;
      return resp.json();
    }).then(function (data) {
      if (!data || typeof data !== 'object') return;
      scriviCache(data);
      render(data);
    }).catch(function () {
      /* endpoint spento, lento, errore o JSON non valido: il sito resta com'è */
    }).then(function () {
      clearTimeout(timer);
    });
  }

  carica();
})();
