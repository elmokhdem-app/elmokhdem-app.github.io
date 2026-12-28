/* خريطة الطلبات/التحديد — ملف خارجي بدل سكربت مدمج.
   سبب وجوده: سياسة أمان المحتوى على النطاق بتمنع السكربت المدمج ومكتبة من CDN،
   فالمكتبة والسكربت بقوا من نفس الموقع، والإعدادات بتوصل من data-* على وسم السكربت. */
(function () {
  var tag = document.currentScript;
  var d = (tag && tag.dataset) || {};
  var cfg = {};
  try { cfg = JSON.parse(d.cfg || '{}'); } catch (e) { cfg = {}; }

  var mode = cfg.mode || 'pick';
  var lat = Number(cfg.lat);
  var lng = Number(cfg.lng);
  if (!isFinite(lat) || !isFinite(lng)) { lat = 30.0444; lng = 31.2357; }
  var zoom = Number(cfg.zoom) || 12;
  var readonly = cfg.readonly === true;
  var approx = cfg.approx === true;
  var zoomControl = cfg.zoomControl !== false;
  var LB = cfg.labels || {};

  function post(o) {
    var s = JSON.stringify(o);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else if (window.parent !== window) window.parent.postMessage(s, '*');
  }

  var homeMode = mode === 'home';
  var map = L.map('m', homeMode
    ? { zoomControl: false, attributionControl: true, dragging: true, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: true }
    : { zoomControl: zoomControl, scrollWheelZoom: true }).setView([lat, lng], zoom);

  // الإطار بيدخل بحجمه النهائي بعد أول رسم، فبنبلّغ ليفلت بحجمه الصح بدل ما يفضل مرسوم على مقاس صغير
  function resize() { try { map.invalidateSize(); } catch (e) { /* بلا */ } }
  setTimeout(resize, 60);
  setTimeout(resize, 500);
  setTimeout(resize, 1500);
  window.addEventListener('resize', resize);
  try {
    if (window.ResizeObserver) new ResizeObserver(resize).observe(document.getElementById('m'));
  } catch (e) { /* بلا */ }

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);

  if (homeMode) {
    var pins = cfg.pins || [];
    var here = cfg.here !== false;
    function send(m) { post(m); }
    function el(p) {
      var d = document.createElement('div');
      d.className = 'pin' + (p.sel ? ' sel' : '');
      var dot = document.createElement('span'); dot.className = 'dot';
      var t = document.createElement('span'); t.textContent = p.label;
      d.appendChild(dot); d.appendChild(t);
      return d;
    }
    pins.forEach(function (p) {
      if (!isFinite(p.lat) || !isFinite(p.lng)) return;
      var icon = L.divIcon({ className: '', html: '', iconSize: [0, 0] });
      var mk = L.marker([p.lat, p.lng], { icon: icon, interactive: true, keyboard: false });
      var node = el(p);
      mk.on('add', function () {
        var px = mk._icon; if (!px) return;
        px.style.pointerEvents = 'auto';
        px.appendChild(node);
        node.onclick = function () { send({ type: 'pin', id: p.id }); };
      });
      mk.addTo(map);
    });
    if (here) {
      L.marker([lat, lng], {
        icon: L.divIcon({ className: '', html: '<div class="here"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }),
        interactive: false,
      }).addTo(map);
    }
    window.addEventListener('message', function (ev) {
      var m = ev.data;
      try { if (typeof m === 'string') m = JSON.parse(m); } catch (e) { return; }
      if (m && m.type === 'center' && typeof m.lat === 'number') {
        map.setView([m.lat, m.lng], Math.max(map.getZoom(), 14));
      }
    });
    post({ type: 'ready' });
  } else if (mode === 'jobs') {
    var layer = L.layerGroup().addTo(map);
    var meDot = null;

    function popupFor(m) {
      var el = document.createElement('div');
      el.className = 'pp';
      var t = document.createElement('div'); t.className = 't'; t.textContent = m.title || ''; el.appendChild(t);
      if (m.meta) { var s = document.createElement('div'); s.className = 's'; s.textContent = m.meta; el.appendChild(s); }
      if (m.price) { var p = document.createElement('div'); p.className = 'p'; p.textContent = m.price; el.appendChild(p); }
      if (m.sub) { var q = document.createElement('div'); q.className = 's'; q.textContent = m.sub; el.appendChild(q); }
      if (m.approx) { var a = document.createElement('div'); a.className = 's'; a.textContent = LB.approx || ''; el.appendChild(a); }
      if (m.id) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'b'; b.textContent = LB.open || 'Details';
        b.onclick = function () { post({ type: 'open', id: m.id }); };
        el.appendChild(b);
      }
      return el;
    }

    function setJobs(list) {
      layer.clearLayers();
      var pts = [];
      (list || []).forEach(function (m) {
        if (!m || typeof m.lat !== 'number' || typeof m.lng !== 'number') return;
        var mk = L.circleMarker([m.lat, m.lng], {
          radius: 9, weight: 2, color: '#FFFFFF',
          fillColor: m.section === 'ikram' ? '#5A4B8C' : '#1F6F5C', fillOpacity: 0.95,
        });
        mk.bindPopup(popupFor(m), { maxWidth: 250, minWidth: 170 });
        mk.on('click', function () { post({ type: 'select', id: m.id }); });
        mk.addTo(layer);
        pts.push([m.lat, m.lng]);
      });
      if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 13));
      else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [38, 38], maxZoom: 14 });
      return pts.length;
    }

    function setMe(a, b) {
      if (meDot) { map.removeLayer(meDot); meDot = null; }
      if (typeof a !== 'number' || typeof b !== 'number') return;
      meDot = L.circleMarker([a, b], { radius: 8, weight: 3, color: '#FFFFFF', fillColor: '#2E6BE6', fillOpacity: 1 })
        .addTo(map).bindPopup(LB.here || '');
      meDot.openPopup();
      map.setView([a, b], Math.max(map.getZoom(), 15));
    }

    window.addEventListener('message', function (ev) {
      var m = ev.data;
      try { if (typeof m === 'string') m = JSON.parse(m); } catch (e) { return; }
      if (!m) return;
      if (m.type === 'jobs') setJobs(m.markers);
      else if (m.type === 'me') setMe(m.lat, m.lng);
      else if (m.type === 'fit') {
        var pts = [];
        layer.eachLayer(function (l) { var p = l.getLatLng(); pts.push([p.lat, p.lng]); });
        if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [38, 38], maxZoom: 14 });
        else if (pts.length === 1) map.setView(pts[0], 13);
      }
    });

    post({ type: 'ready' });
  } else {
    // وضع التحديد: دبوس يتحرك، والضغط على الخريطة ينقل الدبوس ويبلّغ الصفحة الأم
    var mk = L.marker([lat, lng], { draggable: !readonly }).addTo(map);
    if (approx) L.circle([lat, lng], { radius: 600, color: '#2E9C98', fillOpacity: 0.15 }).addTo(map);
    if (readonly) {
      map.dragging.disable(); map.scrollWheelZoom.disable(); map.doubleClickZoom.disable();
      map.touchZoom.disable(); map.boxZoom.disable(); map.keyboard.disable();
    }
    function sendPick(p) { post({ type: 'pick', lat: p.lat, lng: p.lng }); }
    mk.on('dragend', function () { sendPick(mk.getLatLng()); });
    if (!readonly) map.on('click', function (e) { mk.setLatLng(e.latlng); sendPick(e.latlng); });
    window.addEventListener('message', function (ev) {
      var m = ev.data;
      try { if (typeof m === 'string') m = JSON.parse(m); } catch (e) { return; }
      if (m && m.type === 'set' && typeof m.lat === 'number' && typeof m.lng === 'number') {
        mk.setLatLng([m.lat, m.lng]);
        map.setView([m.lat, m.lng], Math.max(map.getZoom(), 15));
      }
    });
  }
})();
