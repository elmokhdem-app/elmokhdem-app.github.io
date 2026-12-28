var map=L.map('m').setView([30.0444,31.2357],15);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(map);
setTimeout(function(){map.invalidateSize();},400);
