/* MarketPulse tracking script for the demonstration website.
   Sends visitor activity to POST /api/activities on the MarketPulse backend.
   Visitors are identified through a simulated "browsing as" bar (educational scope). */
(function () {
  var API = location.origin + '/api';
  var store = {
    get: function (k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } },
    set: function (k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} },
  };
  var uid = function () {
    return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2);
  };

  var visitorId = store.get('mp_visitor') || uid(); store.set('mp_visitor', visitorId);
  var sessionId = store.get('mp_session', true) || uid(); store.set('mp_session', sessionId, true);
  var params = new URLSearchParams(location.search);
  if (params.get('campaign')) store.set('mp_campaign', params.get('campaign'), true);
  var campaignId = store.get('mp_campaign', true);

  function company() {
    try { return JSON.parse(store.get('mp_company')); } catch (e) { return null; }
  }

  function send(eventType, eventId, metadata) {
    var c = company();
    if (!c) return Promise.resolve(null);
    return fetch(API + '/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        companyId: c.id, eventType: eventType, page: location.pathname, sessionId: sessionId,
        eventId: eventId, visitorId: visitorId, campaignId: campaignId, metadata: metadata || {},
      }),
    }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }

  function trackPageView() {
    var c = company();
    if (!c) return;
    var map = { home: 'homepage_visit', product: 'product_page_visit', pricing: 'pricing_page_visit' };
    var type = map[document.body.getAttribute('data-track')];
    // returning visitor: record one repeated_visit per session
    var seenKey = 'mp_seen_' + c.id;
    if (store.get(seenKey) && !store.get('mp_repeat_' + c.id, true)) {
      store.set('mp_repeat_' + c.id, '1', true);
      send('repeated_visit', sessionId + '-repeat-' + c.id);
    }
    store.set(seenKey, '1');
    // eventId is stable per session+page, so a page refresh never double counts
    if (type) send(type, sessionId + '-' + c.id + '-' + type);
  }

  // ---- "Browsing as" bar (simulated company identity) ----
  function buildBar() {
    var bar = document.createElement('div');
    bar.id = 'mp-bar';
    document.body.insertBefore(bar, document.body.firstChild);
    var c = company();
    if (c) {
      bar.innerHTML = 'Browsing as <strong></strong> <a id="mp-change">change</a>';
      bar.querySelector('strong').textContent = c.name;
      bar.querySelector('#mp-change').onclick = function () { store.set('mp_company', ''); location.reload(); };
      return;
    }
    bar.textContent = 'Demo: choose the company you are visiting as ';
    var sel = document.createElement('select');
    sel.innerHTML = '<option value="">Loading companies...</option>';
    var btn = document.createElement('button');
    btn.textContent = 'Continue';
    bar.appendChild(sel); bar.appendChild(btn);
    fetch(API + '/public/demo-companies').then(function (r) { return r.json(); }).then(function (res) {
      sel.innerHTML = '<option value="">Select a company</option>' +
        res.data.map(function (x) { return '<option value="' + x._id + '">' + x.name.replace(/</g, '&lt;') + '</option>'; }).join('');
    }).catch(function () { sel.innerHTML = '<option value="">Could not load companies</option>'; });
    btn.onclick = function () {
      if (!sel.value) return;
      store.set('mp_company', JSON.stringify({ id: sel.value, name: sel.options[sel.selectedIndex].text }));
      location.reload();
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    buildBar();
    trackPageView();

    // Brochure download
    document.querySelectorAll('[data-brochure]').forEach(function (a) {
      a.addEventListener('click', function () {
        var c = company();
        if (c) send('brochure_download', sessionId + '-' + c.id + '-brochure', { file: 'brochure.txt' });
      });
    });

    // Contact form -> enquiry (also creates a lead in MarketPulse)
    var form = document.getElementById('enquiry-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var out = document.getElementById('enquiry-result');
        var btn = form.querySelector('button[type=submit]');
        if (!company()) { out.className = 'err'; out.textContent = 'Please choose a company in the bar at the top first.'; return; }
        btn.disabled = true;
        var fd = new FormData(form);
        send('contact_form_submission', uid(), {
          name: fd.get('name'), email: fd.get('email'), phone: fd.get('phone'), message: fd.get('message'),
        }).then(function (res) {
          if (res && res.success) { out.className = 'ok'; out.textContent = 'Thanks! Our team will contact you shortly.'; form.reset(); }
          else { out.className = 'err'; out.textContent = 'Something went wrong. Please try again.'; }
          btn.disabled = false;
        });
      });
    }
  });
})();
