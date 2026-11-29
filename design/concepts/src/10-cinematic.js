(function () {
  var SCENES = { a: 'Scene 1 · Learn', b: 'Scene 2 · Our pick', c: 'Scene 3 · Games' };
  var BAR = .1; // letterbox height as a share of each half (about 42px)

  // Title card: big type eases back from a slight zoom, slowly, like an opening title.
  function titleCard(c, delay) {
    c.anim(c.$('.scene'), [{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: delay, easing: c.E.expo });
    return c.anim(c.$('.ttl'), [{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'none' }], { duration: 1100, delay: delay + 80, easing: c.E.expo });
  }
  function bars(c, from, to, ms, easing, delay) {
    return Promise.all(c.$$('.lb').map(function (b) {
      return c.anim(b, [{ transform: 'scaleY(' + from + ')' }, { transform: 'scaleY(' + to + ')' }], { duration: ms, delay: delay || 0, easing: easing || c.E.expo, fill: to ? 'forwards' : 'backwards' });
    }));
  }
  var RISE = [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }];

  G.register({
    id: '10', slug: 'cinematic', name: 'Cinematic', tag: 'film',
    why: ['Every screen change feels like a cut in a film.',
      'Letterbox bars open on the logo, the game row grows into the pick card, and the camera slowly pushes in before your pick flies to the slip.'],
    breaks: 'Barlow headlines, all-caps titles.',
    decorate: function (m, c) {
      c.scr.insertAdjacentHTML('beforeend', '<i class="lb t" aria-hidden="true"></i><i class="lb b" aria-hidden="true"></i>');
      c.$('.ttl').insertAdjacentHTML('beforebegin', '<p class="scene">' + SCENES[m] + '</p>');
      var pick = c.$('.pick');
      if (pick) pick.insertAdjacentHTML('afterbegin', '<i class="cin-bg" aria-hidden="true"></i>');
      var intro = c.$('.intro');
      if (intro) {
        var w = intro.querySelector('.intro-word');
        w.innerHTML = 'For the Streets';
        w.insertAdjacentHTML('afterend', '<i class="line" aria-hidden="true"></i><p class="sub">Betting Lab</p>');
      }
    },
    play: {
      a: function (c) {
        var E = c.E;
        // Bars start closed, open to a letterbox, hold, then slide fully away as the screen arrives.
        var lb = c.$$('.lb');
        lb.forEach(function (b) {
          c.anim(b, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(' + BAR + ')', offset: .4 }, { transform: 'scaleY(' + BAR + ')' }], { duration: 1500, easing: E.expo, fill: 'forwards' });
        });
        return c.intro(function (el) {
          c.anim(el.querySelector('.intro-mark'), [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, offset: .25 }, { opacity: 1, transform: 'none' }], { duration: 1200, easing: E.expo });
          c.anim(el.querySelector('.intro-word'), [{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 450, easing: E.expo });
          c.anim(el.querySelector('.line'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 900, delay: 650, easing: E.expo });
          c.anim(el.querySelector('.sub'), [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 850 });
          c.anim(el.querySelector('.skip'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 500 });
          return c.wait(1500);
        }).then(function () {
          lb.forEach(function (b) { b.getAnimations().forEach(function (a) { a.cancel(); }); });
          bars(c, BAR, 0, 700, E.apple);
          c.anim(c.$('.hd'), [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 100 });
          titleCard(c, 120);
          var items = [c.$('.hero')].concat(c.$$('.lesson'), [c.$('.calc')]);
          return c.stagger(items, RISE, { duration: 1000, delay: 380, easing: E.expo }, 110);
        });
      },
      b: function (c) {
        var E = c.E, pick = c.$('.pick'), bg = c.$('.cin-bg'), match = pick.querySelector('.match');
        // Shared element: start as a one-line game row (just the match line), then grow into the full card.
        var rowH = match.offsetTop + match.offsetHeight + 18, k = rowH / pick.offsetHeight;
        var rest = Array.prototype.slice.call(pick.children).filter(function (n) { return n !== bg && n !== match; });
        titleCard(c, 0);
        c.anim(match, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 200, easing: E.expo });
        c.anim(bg, [{ opacity: 0, transform: 'scaleY(' + k + ')' }, { opacity: 1, transform: 'scaleY(' + k + ')', offset: .3 }, { opacity: 1, transform: 'scaleY(' + k + ')' }], { duration: 700, delay: 200 });
        c.anim(bg, [{ transform: 'scaleY(' + k + ')' }, { transform: 'none' }], { duration: 850, delay: 900, easing: E.apple });
        return c.stagger(rest, [{ opacity: 0, transform: 'translateY(-' + 18 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1050, easing: E.expo }, 55);
      },
      c: function (c) {
        var E = c.E;
        titleCard(c, 0);
        c.anim(c.$('.hint'), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 400 });
        return c.anim(c.$('.game'), RISE, { duration: 1100, delay: 300, easing: E.expo });
      }
    },
    // Slow push-in on the pick (letterbox closes in), then the fly; the camera pulls back as the slip rises.
    add: function (c, btn) {
      var E = c.E, card = btn.closest('.card');
      var others = c.$$('[data-add]').filter(function (n) { return n !== btn && card.contains(n); });
      bars(c, 0, BAR, 700, E.apple);
      others.forEach(function (o) { c.anim(o, [{ opacity: 1 }, { opacity: .35 }], { duration: 700, fill: 'forwards' }); });
      var o = c.rect(btn), cr = c.rect(card);
      card.style.transformOrigin = (o.x + o.w / 2 - cr.x) + 'px ' + (o.y + o.h / 2 - cr.y) + 'px';
      return c.anim(card, [{ transform: 'none' }, { transform: 'scale(1.04)' }], { duration: 800, easing: E.expo, fill: 'forwards' }).then(function () {
        return c.fly(btn, { dur: 650 });
      }).then(function () {
        c.markAdded(btn); c.bump();
        others.forEach(function (n) { n.getAnimations().forEach(function (a) { a.cancel(); }); c.anim(n, [{ opacity: .35 }, { opacity: 1 }], 500); });
        card.getAnimations().forEach(function (a) { a.cancel(); });
        c.anim(card, [{ transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 700, easing: E.apple });
        c.$$('.lb').forEach(function (b) { b.getAnimations().forEach(function (a) { a.cancel(); }); });
        bars(c, BAR, 0, 600, E.apple);
        return c.openSheet({ dur: 650, easing: E.apple });
      });
    }
  });
})();
