document.addEventListener('DOMContentLoaded',function(){
  var f=document.getElementById('f');
  f.srcdoc='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'
   +'<link rel="stylesheet" href="/preview/leaflet/leaflet.css">'
   +'<style>html,body,#m{height:100%;margin:0;background:#fff}</style></head><body><div id="m"></div>'
   +'<script src="/preview/leaflet/leaflet.js"><\/script>'
   +'<script src="/preview/maptest.js"><\/script></body></html>';
});
