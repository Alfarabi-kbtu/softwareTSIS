/*
 * app.js — language switching, navigation, reveal animations and the contact form.
 * No dependencies. Content lives in assets/js/i18n/{kk,ru,en}.js (window.SITE_I18N).
 *
 * Language resolution order: ?lang= URL parameter → saved choice (localStorage)
 * → browser language → English. Every failure path falls back to the English HTML.
 */
(function () {
  'use strict';

  var SUPPORTED = ['kk', 'ru', 'en'];
  var FALLBACK = 'en';
  var STORAGE_KEY = 'site.lang';
  var MSG_MIN = 10;
  var MSG_MAX = 1000;
  var NAME_MIN = 2;
  var NAME_MAX = 80;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var dict = window.SITE_I18N || {};
  var current = FALLBACK;
  var root = document.documentElement;

  /* ---------- small helpers ---------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode or disabled: ignore */ }
  }

  function isSupported(lang) { return SUPPORTED.indexOf(lang) !== -1 && !!dict[lang]; }

  /* Translate a key. Missing key → English → null (caller keeps existing text). */
  function t(key, vars) {
    var value = (dict[current] && dict[current][key]);
    if (value == null && dict[FALLBACK]) {
      value = dict[FALLBACK][key];
      if (value != null && window.console) { console.warn('[i18n] missing "' + key + '" in ' + current); }
    }
    if (value == null) { return null; }
    if (vars) {
      Object.keys(vars).forEach(function (k) { value = value.split('{' + k + '}').join(String(vars[k])); });
    }
    return value;
  }

  function readUrlLang() {
    try {
      var p = new URLSearchParams(window.location.search).get('lang');
      return p ? p.toLowerCase() : null;
    } catch (e) { return null; }
  }

  function browserLang() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i]).toLowerCase().split('-')[0];
      if (code === 'kz') { code = 'kk'; }
      if (isSupported(code)) { return code; }
    }
    return null;
  }

  function initialLang() {
    var candidates = [readUrlLang(), storageGet(STORAGE_KEY), browserLang(), FALLBACK];
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] && isSupported(candidates[i])) { return candidates[i]; }
    }
    return FALLBACK;
  }

  function syncUrl(lang) {
    try {
      var url = new URL(window.location.href);
      url.searchParams.set('lang', lang);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* file:// or old browser: keep URL unchanged */ }
  }

  /* ---------- i18n ---------- */
  function applyLanguage(lang, announce) {
    if (!isSupported(lang)) { lang = FALLBACK; }
    current = lang;
    root.setAttribute('lang', lang);

    $all('[data-i18n]').forEach(function (el) {
      var value = t(el.getAttribute('data-i18n'));
      if (value != null) { el.textContent = value; }
    });

    $all('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var parts = pair.split(':');
        if (parts.length !== 2) { return; }
        var value = t(parts[1].trim());
        if (value != null) { el.setAttribute(parts[0].trim(), value); }
      });
    });

    var title = t('meta.title');
    var desc = t('meta.description');
    if (title) {
      document.title = title;
      var ogTitle = $('meta[property="og:title"]');
      if (ogTitle) { ogTitle.setAttribute('content', title); }
    }
    if (desc) {
      var metaDesc = $('meta[name="description"]');
      if (metaDesc) { metaDesc.setAttribute('content', desc); }
      var ogDesc = $('meta[property="og:description"]');
      if (ogDesc) { ogDesc.setAttribute('content', desc); }
    }

    $all('.lang-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-lang') === lang ? 'true' : 'false');
    });

    refreshFormTexts();
    storageSet(STORAGE_KEY, lang);
    syncUrl(lang);

    if (announce) {
      var live = $('#live-status');
      if (live) { live.textContent = t('lang.switched') || ''; }
    }
  }

  function initLanguageSwitch() {
    $all('.lang-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyLanguage(btn.getAttribute('data-lang'), true);
      });
    });
  }

  /* ---------- navigation ---------- */
  function initNav() {
    var toggle = $('.nav-toggle');
    var nav = $('#site-nav');
    if (!toggle || !nav) { return; }

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      nav.classList.toggle('is-open', open);
    }
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    $all('a', nav).forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    /* Highlight the section currently in view. */
    if (!('IntersectionObserver' in window)) { return; }
    var links = {};
    $all('a[href^="#"]', nav).forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        Object.keys(links).forEach(function (id) {
          var active = id === entry.target.id;
          links[id].classList.toggle('is-active', active);
          if (active) { links[id].setAttribute('aria-current', 'true'); } else { links[id].removeAttribute('aria-current'); }
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) { observer.observe(section); }
    });
  }

  function initHeaderShadow() {
    var header = $('.site-header');
    if (!header) { return; }
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 4); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- reveal-on-scroll (respects reduced motion via CSS) ---------- */
  function initReveal() {
    var items = $all('.reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { observer.observe(el); });
  }

  /* ---------- email link (assembled at runtime to reduce scraping) ---------- */
  function emailAddress() {
    var a = $('.js-email');
    return a ? a.getAttribute('data-user') + '@' + a.getAttribute('data-domain') : '';
  }
  function initEmailLink() {
    var a = $('.js-email');
    if (!a) { return; }
    var address = emailAddress();
    a.setAttribute('href', 'mailto:' + address);
    a.textContent = address;
  }

  /* ---------- contact form ---------- */
  var form, fields, submitted = false;

  /* Strip control characters (CR/LF, NUL, …) so user input cannot inject extra
     mailto parameters or header lines; keep newlines only in the message body. */
  function clean(value, keepNewlines) {
    var re = keepNewlines ? /[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g;
    return String(value).replace(re, '').trim();
  }

  function validateField(name) {
    var value = fields[name].value.trim();
    var key = null;
    if (name === 'name') {
      if (!value) { key = 'form.err.nameRequired'; }
      else if (value.length < NAME_MIN || value.length > NAME_MAX) { key = 'form.err.nameLength'; }
    } else if (name === 'email') {
      if (!value) { key = 'form.err.emailRequired'; }
      else if (!EMAIL_RE.test(value)) { key = 'form.err.emailInvalid'; }
    } else if (name === 'message') {
      if (!value) { key = 'form.err.messageRequired'; }
      else if (value.length < MSG_MIN || value.length > MSG_MAX) { key = 'form.err.messageLength'; }
    }
    var input = fields[name];
    var err = document.getElementById(input.id + '-err');
    if (key) {
      input.setAttribute('aria-invalid', 'true');
      err.setAttribute('data-err-key', key);
      err.textContent = t(key) || '';
      err.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      err.removeAttribute('data-err-key');
      err.textContent = '';
      err.hidden = true;
    }
    return !key;
  }

  function updateCounter() {
    var counter = $('#f-message-count');
    if (!counter || !fields) { return; }
    counter.textContent = t('form.counter', { n: fields.message.value.length }) || '';
  }

  /* Re-translate any visible error/status text after a language switch. */
  function refreshFormTexts() {
    $all('.field-error[data-err-key]').forEach(function (el) { el.textContent = t(el.getAttribute('data-err-key')) || ''; });
    $all('[data-msg-key]').forEach(function (el) { el.textContent = t(el.getAttribute('data-msg-key')) || ''; });
    updateCounter();
  }

  function setMessage(el, key) {
    if (!el) { return; }
    if (key) {
      el.setAttribute('data-msg-key', key);
      el.textContent = t(key) || '';
      el.hidden = false;
    } else {
      el.removeAttribute('data-msg-key');
      el.textContent = '';
      if (el.id === 'form-summary') { el.hidden = true; }
    }
  }

  function openMailto(url) {
    /* Anchor click works in every browser and is easy to observe in automated tests. */
    var a = document.createElement('a');
    a.href = url;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function copyText(text, done) {
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        done(ok);
      } catch (e) { done(false); }
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, legacy);
    } else {
      legacy();
    }
  }

  function initForm() {
    form = $('#contact-form');
    if (!form) { return; }
    fields = { name: $('#f-name'), email: $('#f-email'), message: $('#f-message') };
    var status = $('#form-status');
    var summary = $('#form-summary');

    Object.keys(fields).forEach(function (name) {
      fields[name].addEventListener('blur', function () { if (submitted) { validateField(name); } });
      fields[name].addEventListener('input', function () {
        if (name === 'message') { updateCounter(); }
        if (submitted && fields[name].getAttribute('aria-invalid') === 'true') { validateField(name); }
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      submitted = true;
      setMessage(status, null);
      var results = ['name', 'email', 'message'].map(validateField);
      if (results.indexOf(false) !== -1) {
        setMessage(summary, 'form.err.summary');
        var firstBad = $('[aria-invalid="true"]', form);
        if (firstBad) { firstBad.focus(); }
        return;
      }
      setMessage(summary, null);
      var name = clean(fields.name.value, false);
      var email = clean(fields.email.value, false);
      var subject = (t('form.mailSubject') || 'Message') + ' — ' + name;
      var body = clean(fields.message.value, true) + '\n\n— ' + name + ' <' + email + '>';
      var url = 'mailto:' + emailAddress() + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      openMailto(url);
      setMessage(status, 'form.ok');
    });

    var copyBtn = $('#copy-email');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        copyText(emailAddress(), function (ok) { setMessage(status, ok ? 'form.copied' : 'form.copyFail'); });
      });
    }
    updateCounter();
  }

  /* ---------- start ---------- */
  function start() {
    try {
      initEmailLink();
      initForm();
      initLanguageSwitch();
      applyLanguage(initialLang(), false);
      initNav();
      initHeaderShadow();
      initReveal();
    } catch (err) {
      /* Never leave the page hidden or half-initialised: show English content. */
      if (window.console) { console.error('[app] init failed', err); }
      $all('.reveal').forEach(function (el) { el.classList.add('is-visible'); });
    } finally {
      root.className = root.className.replace(/\s*i18n-pending/g, '');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
