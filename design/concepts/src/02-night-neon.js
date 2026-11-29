(function () {
  // Light flicker: opacity 0 -> .6 -> .2 -> 1 (SPEC: "powers on").
  var FLICKER = [{ opacity: 0 }, { opacity: .6, offset: .18 }, { opacity: .6, offset: .34 }, { opacity: .2, offset: .4 }, { opacity: .2, offset: .62 }, { opacity: 1, offset: .7 }, { opacity: 1 }];
  function glowFlicker(peak) { return FLICKER.map(function (k) { var o = Object.assign({}, k); o.opacity = k.opacity * peak; return o; }); }

  G.register({
    id: '02', slug: 'night-neon', name: 'Night Neon', tag: 'Vegas night, tasteful',
    why: ['It feels like walking into a lit room at night, but only lime glows.',
      'The logo flickers on like a neon sign, the chance chips light up in turn, and your pick leaves a light trail.'],
    breaks: 'glow (DESIGN.md says no glow), and Barlow Condensed beyond the wordmark.',
    decorate: function (m, c) {
      var flask = c.H.flask;
      c.$('.brand').insertAdjacentHTML('afterbegin', flask.replace('class="flask"', 'class="flask fglow" aria-hidden="true"'));
      c.$('.body').insertAdjacentHTML('afterbegin', '<i class="room" aria-hidden="true"></i>');
      c.$('.badge').insertAdjacentHTML('afterend', '<i class="bglow" aria-hidden="true"></i>');
      c.$$('.chip').forEach(function (ch) { ch.insertAdjacentHTML('beforeend', '<span class="lit" aria-hidden="true">' + ch.textContent + '</span>'); });
      var mark = c.$('.intro-mark');
      if (mark) mark.insertAdjacentHTML('afterbegin', flask.replace('class="flask"', 'class="flask iglow" aria-hidden="true"'));
    },
    play: {
      a: function (c) {
        return c.intro(function (el) {
          var svgs = el.querySelectorAll('.intro-mark svg');
          c.anim(svgs[1], FLICKER, { duration: 500, delay: 150, easing: 'linear' });
          c.anim(svgs[0], glowFlicker(.35), { duration: 500, delay: 150, easing: 'linear' });
          c.anim(svgs[0], [{ opacity: .35 }, { opacity: .95, offset: .45 }, { opacity: .35 }], { duration: 800, delay: 650, easing: 'ease-in-out', fill: 'none' });
          c.anim(el.querySelector('.intro-word'), FLICKER, { duration: 420, delay: 520, easing: 'linear' });
          c.anim(el.querySelector('.skip'), [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 300 });
          return c.wait(1300);
        }).then(function () {
          c.anim(c.$('.room'), FLICKER, { duration: 520, easing: 'linear' });
          c.anim(c.$('.hd'), [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
          c.anim(c.$('.fglow'), glowFlicker(.55), { duration: 520, easing: 'linear' });
          var items = [c.$('.ttl'), c.$('.hero')].concat(c.$$('.lesson'), [c.$('.calc')]);
          return c.stagger(items, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 160, easing: c.E.expo }, 70);
        });
      },
      b: function (c) {
        c.anim(c.$('.room'), FLICKER, { duration: 480, easing: 'linear' });
        c.anim(c.$('.ttl'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
        c.anim(c.$('.pick'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 80, easing: c.E.expo });
        var lits = c.$$('.chip .lit'), t0 = 560;
        // Left to right, 120ms each; Medium stays lit.
        c.anim(lits[0], [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 200, delay: t0, fill: 'none' });
        c.anim(lits[1], [{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: t0 + 120 });
        c.anim(lits[1], [{ opacity: 1 }, { opacity: .35, offset: .5 }, { opacity: 1 }], { duration: 300, delay: t0 + 420, fill: 'none' });
        return c.anim(lits[2], [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 200, delay: t0 + 240, fill: 'none' });
      },
      c: function (c) {
        c.anim(c.$('.room'), FLICKER, { duration: 480, easing: 'linear' });
        c.anim(c.$('.ttl'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
        c.anim(c.$('.hint'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 80 });
        return c.anim(c.$('.game'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 120, easing: c.E.expo });
      }
    },
    add: function (c, btn) {
      return c.fly(btn, { dur: 560, ghosts: [{ delay: 30, op: .4 }, { delay: 60, op: .25 }, { delay: 90, op: .1 }] }).then(function () {
        c.markAdded(btn); c.bump();
        c.anim(c.$('.bglow'), [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: .35 }], { duration: 700, easing: 'ease-out' });
        return c.openSheet({ dur: 420, easing: c.E.expo });
      });
    }
  });
})();
