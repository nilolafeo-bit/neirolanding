/* Эврика · печатные материалы: кнопка «Сохранить в PDF» и нитяная графика на обложке.
   Обложка: <svg class="art" data-mult="2" data-n="180"></svg> — каждую точку k на окружности соединяем с точкой mult·k
   (2 — кардиоида, 3 — нефроида, 4 — эпициклоида с тремя остриями), как фон на главной странице сайта. */
(function(){
  document.querySelectorAll('[data-print]').forEach(function(b){ b.addEventListener('click', function(){ window.print(); }); });
  // на узком экране уменьшаем листы целиком, при печати print.css возвращает масштаб 1
  var fit = function(){ var w = document.documentElement.clientWidth - 24;
    document.querySelectorAll('.sheet').forEach(function(s){ s.style.zoom = ''; var k = Math.min(1, w / s.offsetWidth); if (k < 1) s.style.zoom = k.toFixed(3); }); };
  fit(); window.addEventListener('resize', fit);
  document.querySelectorAll('svg.art').forEach(function(svg){
    var mult = +svg.dataset.mult || 2, n = +svg.dataset.n || 180;
    var W = 210, H = 297, cx = +svg.dataset.cx || 140, cy = +svg.dataset.cy || 95, r = +svg.dataset.r || 88;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('aria-hidden', 'true');
    var ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'g');
    g.setAttribute('fill', 'none'); g.setAttribute('stroke-width', '0.22');
    var pt = function(k){ var a = 2 * Math.PI * k / n - Math.PI / 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    var c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', r);
    c.setAttribute('stroke', '#3a3940'); c.setAttribute('stroke-width', '0.4'); g.appendChild(c);
    for (var k = 0; k < n; k++){
      var a = pt(k), b = pt((k * mult) % n), l = document.createElementNS(ns, 'line');
      l.setAttribute('x1', a[0].toFixed(2)); l.setAttribute('y1', a[1].toFixed(2));
      l.setAttribute('x2', b[0].toFixed(2)); l.setAttribute('y2', b[1].toFixed(2));
      l.setAttribute('stroke', k % 3 ? '#f7d65a' : '#3fe0c5'); l.setAttribute('stroke-opacity', k % 3 ? '0.55' : '0.35');
      g.appendChild(l);
    }
    svg.appendChild(g);
  });
})();
