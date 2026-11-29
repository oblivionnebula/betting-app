(function () {
  var POP = [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }];
  // 12 lime/white squares burst from a point (transform/opacity only, 700ms).
  function confetti(c, x, y) {
    var fx = c.$('.fx'), all = [];
    for (var i = 0; i < 12; i++) {
      var p = document.createElement('i');
      p.className = 'confetti';
      p.style.left = (x - 4) + 'px'; p.style.top = (y - 4) + 'px';
      p.style.background = i % 3 === 2 ? '#F2F2F2' : '#A3FF12';
      fx.appendChild(p);
      var ang = (i / 12) * Math.PI * 2 + (i % 2 ? .2 : -.15), dist = 34 + (i * 37 % 30);
      var dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist + 6;
      all.push(c.anim(p, [
        { transform: 'translate(0,0) rotate(0deg) scale(.6)', opacity: 1 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (i * 47 % 360) + 'deg) scale(1)', opacity: 1, offset: .55 },
        { transform: 'translate(' + dx * 1.15 + 'px,' + (dy + 26) + 'px) rotate(' + (i * 83 % 360) + 'deg) scale(.8)', opacity: 0 }
      ], { duration: 700, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }));
    }
    return Promise.all(all).then(function () { fx.querySelectorAll('.confetti').forEach(function (n) { n.remove(); }); });
  }

  G.register({
    id: '05', slug: 'arcade', name: 'Arcade', tag: 'playful',
    why: ['Learning feels like a game you’re winning.',
      'The logo bounces in, chance chips drop like tokens, and your pick tosses into the slip with a burst of confetti.'],
    breaks: 'solid button edges and card shadows (DESIGN.md says no heavy shadows).',
    play: {
      a: function (c) {
        var E = c.E;
        return c.intro(function (el) {
          c.anim(el.querySelector('.intro-mark'), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 600, easing: E.spring });
          c.anim(el.querySelector('.intro-word'), [{ opacity: 0, transform: 'scale(.7) rotate(-4deg)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 380, easing: E.spring });
          c.anim(el.querySelector('.skip'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300 });
          return c.wait(1250);
        }).then(function () {
          c.anim(c.$('.hd'), [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: E.spring });
          c.stagger([c.$('.ttl'), c.$('.hero')], [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 60, easing: E.expo }, 60);
          c.stagger(c.$$('.lesson .n'), [{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'none' }], { duration: 500, delay: 300, easing: E.spring }, 80);
          return c.stagger(c.$$('.lesson').concat([c.$('.calc')]), POP, { duration: 500, delay: 200, easing: E.spring }, 80);
        });
      },
      b: function (c) {
        var E = c.E, drop = [{ opacity: 0, transform: 'translateY(-90px)' }, { opacity: 1, offset: .3 }, { opacity: 1, transform: 'none' }];
        c.anim(c.$('.ttl'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: E.expo });
        c.anim(c.$('.pick'), POP, { duration: 500, delay: 60, easing: E.spring });
        var chips = c.$$('.chip'), t0 = 450;
        chips.forEach(function (ch, i) { c.anim(ch, drop, { duration: 560, delay: t0 + i * 110, easing: E.spring }); });
        return c.anim(c.$('.chip-pill'), drop, { duration: 560, delay: t0 + 110, easing: E.spring }).then(function () {
          return c.anim(c.$('.chip-pill'), [{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: .4 }, { transform: 'scale(1)' }], { duration: 300, easing: E.spring });
        });
      },
      c: function (c) {
        var E = c.E;
        c.anim(c.$('.ttl'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: E.expo });
        c.anim(c.$('.hint'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100 });
        c.anim(c.$('.game'), POP, { duration: 500, delay: 100, easing: E.spring });
        return c.stagger(c.$$('.pick-row .plus'), [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 450, delay: 450, easing: E.spring }, 90);
      }
    },
    // The pick becomes a lime chip that tosses into the slip; confetti bursts at the badge.
    add: function (c, btn) {
      var from = btn.querySelector('.plus') || btn;
      var label = btn.dataset.leg.indexOf('Patriots') === 0 ? 'NE' : 'LAC';
      return c.fly(from, {
        dur: 600, endScale: .45, rotate: 300, easing: 'cubic-bezier(.6,-0.4,.9,.5)',
        clone: function () { var t = document.createElement('span'); t.className = 'token'; t.textContent = label; return t; }
      }).then(function () {
        c.markAdded(btn); c.bump();
        var r = c.rect(c.$('.slip-btn'));
        confetti(c, r.x + r.w / 2, r.y + r.h / 2);
        return c.wait(180).then(function () { return c.openSheet({ dur: 520, easing: c.E.springSoft }); });
      });
    }
  });
})();
