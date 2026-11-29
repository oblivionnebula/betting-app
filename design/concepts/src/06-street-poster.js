(function () {
  // Hard cuts: opacity jumps (no fade), and "slams" that land in 120ms with no soft ease.
  var CUT = [{ opacity: 0 }, { opacity: 1 }];
  function cut(c, el, delay) { return c.anim(el, CUT, { duration: 1, delay: delay || 0, easing: c.E.snap }); }
  function slam(c, el, delay) {
    return c.anim(el, [{ opacity: 0, transform: 'translateY(-24px)' }, { opacity: 1, offset: .01 }, { opacity: 1, transform: 'none' }], { duration: 120, delay: delay || 0, easing: 'linear' });
  }
  function shake(c, el) {
    return c.anim(el, [{ transform: 'none' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 160, easing: c.E.snap });
  }
  function stamp(c, host) {
    var s = document.createElement('span');
    s.className = 'stamp'; s.setAttribute('aria-hidden', 'true'); s.textContent = 'Added';
    host.appendChild(s);
    return c.anim(s, [{ opacity: 0, transform: 'rotate(-6deg) scale(1.6)' }, { opacity: 1, offset: .01 }, { opacity: 1, transform: 'rotate(-6deg) scale(1)' }], { duration: 100, easing: 'linear' });
  }

  G.register({
    id: '06', slug: 'street-poster', name: 'Street Poster', tag: 'brutalist',
    why: ['Loud and raw, like a poster pasted on a wall.',
      'Screens hard-cut in, cards slam down with a little shake, and your pick gets stamped “ADDED” into the slip.'],
    breaks: 'Hard square edges everywhere, and Barlow Condensed used far beyond the wordmark.',
    decorate: function (m, c) {
      var t = c.$('.ttl');
      t.insertAdjacentHTML('beforebegin', '<div class="ttl-wrap"></div>');
      t.previousElementSibling.appendChild(t);
      var intro = c.$('.intro');
      if (intro) intro.insertAdjacentHTML('afterbegin', '<div class="pf pf1" aria-hidden="true">' + c.H.flask + '</div><div class="pf pf2" aria-hidden="true"><span>For the<br>Streets<i>Betting Lab</i></span></div>');
    },
    play: {
      a: function (c) {
        return c.intro(function (el) {
          var f1 = el.querySelector('.pf1'), f2 = el.querySelector('.pf2');
          return c.wait(180).then(function () {
            f1.style.opacity = '0'; f2.style.opacity = '1';
            return c.wait(180);
          }).then(function () { el.style.visibility = 'hidden'; });
        }).then(function () {
          cut(c, c.$('.hd'));
          slam(c, c.$('.ttl-wrap'), 40);
          cut(c, c.$('.hero'), 160);
          c.$$('.lesson').forEach(function (l, i) { slam(c, l, 240 + i * 90); });
          return slam(c, c.$('.calc'), 240 + 3 * 90).then(function () { return shake(c, c.$('.calc')); });
        });
      },
      b: function (c) {
        slam(c, c.$('.ttl-wrap'));
        var pick = c.$('.pick');
        c.$$('.chip').forEach(function (ch, i) { cut(c, ch, 260 + i * 90); });
        c.anim(c.$('.chip-pill'), [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, offset: .01 }, { opacity: 1, transform: 'none' }], { duration: 100, delay: 560, easing: 'linear' });
        return slam(c, pick, 120).then(function () { return shake(c, pick); });
      },
      c: function (c) {
        slam(c, c.$('.ttl-wrap'));
        cut(c, c.$('.hint'), 90);
        var g = c.$('.game');
        c.$$('.pick-row').forEach(function (r, i) { cut(c, r, 260 + i * 90); });
        return slam(c, g, 140).then(function () { return shake(c, g); });
      }
    },
    // The pick is stamped where you tapped, then stamped again into the slip.
    add: function (c, btn) {
      c.markAdded(btn);
      var card = btn.closest('.card');
      return stamp(c, btn).then(function () {
        shake(c, card);
        return c.wait(220);
      }).then(function () {
        c.bump();
        var p = c.openSheet({ sheet: [{ transform: 'translateY(100%)' }, { transform: 'none' }], dim: [{ opacity: 0 }, { opacity: 1 }], dur: 120, easing: 'linear' });
        var legs = c.$$('.sheet .leg'), leg = legs[legs.length - 1];
        c.anim(leg, [{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1, transform: 'scale(1.4)', offset: .56 }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'linear' });
        return p.then(function () { return c.wait(110); }).then(function () {
          stamp(c, leg);
          return shake(c, c.$('.sheet'));
        });
      });
    }
  });
})();
