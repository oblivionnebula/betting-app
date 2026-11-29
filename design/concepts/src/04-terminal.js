(function () {
  // Example prices only (each with its break-even %). Arrows are decoration for the "live" feel; prices are made up.
  var TICKS = [['NE', '+155', '39.2%', 'up'], ['LAC', '−180', '64.3%', ''], ['Line', '−110', '52.4%', 'up'], ['Line', '+120', '45.5%', 'dn'], ['Line', '+150', '40.0%', 'up'], ['Line', '−200', '66.7%', 'dn']];
  var tickHTML = TICKS.map(function (t) {
    return '<span>' + t[0] + '<b>' + t[1] + '</b>' + t[2] + (t[3] ? ' <i class="' + t[3] + '">' + (t[3] === 'up' ? '▲' : '▼') + '</i>' : '') + '</span>';
  }).join('');
  var FADE = [{ opacity: 0 }, { opacity: 1 }];

  G.register({
    id: '04', slug: 'terminal', name: 'Terminal', tag: 'trading desk',
    why: ['Dense, live, serious; for people who like data.',
      'A ticker of example prices runs under the header, numbers count up, and a price line draws itself in.'],
    breaks: '',
    decorate: function (m, c) {
      c.$('.hd').insertAdjacentHTML('afterend', '<div class="ticker" aria-label="Example prices"><span class="tk-lbl">EXAMPLE PRICES</span><div class="tk-view"><div class="tk-track" aria-hidden="true">' + tickHTML + tickHTML + '</div></div></div>');
      var way = c.$('.pick .way');
      if (way) {
        way.insertAdjacentHTML('afterend', '<div class="spark" aria-hidden="true"><svg viewBox="0 0 300 36" preserveAspectRatio="none"><polyline fill="none" stroke="#A3FF12" stroke-width="2" vector-effect="non-scaling-stroke" points="0,30 30,28 55,29 80,24 110,25 140,19 165,21 190,15 215,16 240,10 270,11 300,6"/></svg><i class="spark-cover"></i><span class="spark-lbl">How this price moved (example)</span></div>');
      }
      c.$$('.pick-row').forEach(function (r) { r.insertAdjacentHTML('afterbegin', '<i class="blink" aria-hidden="true"></i>'); });
      var intro = c.$('.intro');
      if (intro) intro.querySelector('.intro-word').insertAdjacentHTML('afterend', '<p class="boot" aria-hidden="true"><span>&gt; loading example prices</span><br><span>&gt; practice mode <b>ON</b></span></p>');
    },
    play: {
      a: function (c) {
        var E = c.E;
        c.$('.ticker').style.opacity = '0';
        return c.intro(function (el) {
          c.anim(el.querySelector('.intro-mark'), [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: E.expo });
          c.anim(el.querySelector('.intro-word'), FADE, { duration: 250, delay: 250 });
          var lines = el.querySelectorAll('.boot span');
          c.anim(lines[0], FADE, { duration: 1, delay: 550, easing: E.snap });
          c.anim(lines[1], FADE, { duration: 1, delay: 850, easing: E.snap });
          return c.wait(1250);
        }).then(function () {
          var tk = c.$('.ticker'); tk.style.opacity = '';
          c.anim(c.$('.hd'), FADE, { duration: 200 });
          c.anim(tk, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 150, easing: E.expo });
          var items = [c.$('.ttl'), c.$('.hero'), c.$('.lessons'), c.$('.calc')];
          c.stagger(items, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 250, easing: E.expo }, 50);
          var pct = c.$('.calc-pct');
          c.prime(pct, '0%');
          return c.wait(450).then(function () { return c.count(pct, 0, 40, 600, function (v) { return Math.round(v) + '%'; }); });
        });
      },
      b: function (c) {
        var E = c.E;
        c.anim(c.$('.ttl'), FADE, { duration: 200 });
        c.anim(c.$('.pick'), [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 60, easing: E.expo });
        c.anim(c.$('.chip-pill'), [{ opacity: 0, transform: 'scaleX(.4)' }, { opacity: 1, transform: 'none' }], { duration: 250, delay: 400, easing: E.expo });
        c.anim(c.$('.spark-cover'), [{ transform: 'translateX(0)' }, { transform: 'translateX(101%)' }], { duration: 900, delay: 450, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
        var pct = c.$('.pick .way .pct');
        c.prime(pct, '0.0%');
        return c.wait(350).then(function () { return c.count(pct, 0, 64.3, 700, function (v) { return v.toFixed(1) + '%'; }); });
      },
      c: function (c) {
        c.anim(c.$('.ttl'), FADE, { duration: 200 });
        c.anim(c.$('.hint'), FADE, { duration: 200, delay: 60 });
        return c.anim(c.$('.game'), [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 100, easing: c.E.expo });
      }
    },
    add: function (c, btn) {
      var blink = btn.querySelector('.blink');
      return c.anim(blink, [{ opacity: 0 }, { opacity: .9, offset: .3 }, { opacity: 0 }], { duration: 260, easing: 'linear' }).then(function () {
        return c.fly(btn, { dur: 380 });
      }).then(function () {
        c.markAdded(btn); c.bump();
        var p = c.openSheet({ dur: 260, easing: c.E.expo });
        var sh = c.$('.sheet');
        sh.insertAdjacentHTML('beforeend', '<p class="order num">&gt; ' + c.frame.legs.length + ' practice leg' + (c.frame.legs.length === 1 ? '' : 's') + ' added</p>');
        c.anim(sh.querySelector('.order'), FADE, { duration: 1, delay: 300, easing: c.E.snap });
        return p;
      });
    }
  });
})();
