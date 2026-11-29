G.register({
  id: '01', slug: 'calm-glass', name: 'Calm Glass', tag: 'Apple-calm',
  why: ['Quiet, expensive, nothing shouts; depth does the work.',
    'Frosted glass and slow springs. Scroll the opening screen: the header glass darkens as cards slide under it.'],
  breaks: 'blur and see-through layers (DESIGN.md says flat).',
  decorate: function (m, c) {
    var body = c.$('.body'), shade = c.$('.hd-shade');
    body.addEventListener('scroll', function () { shade.style.opacity = Math.min(1, body.scrollTop / 140); }, { passive: true });
    var mark = c.$('.intro-mark');
    if (mark) mark.insertAdjacentHTML('beforeend', '<i class="cover"></i>' + c.H.flask.replace('class="flask"', 'class="flask ghost"'));
  },
  play: {
    a: function (c) {
      var E = c.E;
      return c.intro(function (el) {
        c.anim(el.querySelector('.cover'), [{ transform: 'translateY(0)' }, { transform: 'translateY(-101%)' }], { duration: 700, delay: 100, easing: E.apple, fill: 'both' });
        c.anim(el.querySelector('.intro-word'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 560, easing: E.apple });
        c.anim(el.querySelector('.skip'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300 });
        return c.wait(1250);
      }).then(function () {
        c.anim(c.$('.hd'), [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: E.apple });
        var items = [c.$('.ttl'), c.$('.hero')].concat(c.$$('.lesson'), [c.$('.calc')]);
        return c.stagger(items, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 90, easing: E.apple }, 60);
      });
    },
    b: function (c) {
      var E = c.E, pill = c.$('.chip-pill'), step = pill.offsetWidth + 6;
      c.anim(c.$('.ttl'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: E.apple });
      c.anim(c.$('.pick'), [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 80, easing: E.apple });
      return c.anim(pill, [{ transform: 'translateX(' + -step + 'px)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 350, delay: 520, easing: E.springSoft });
    },
    c: function (c) {
      var E = c.E;
      c.anim(c.$('.ttl'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: E.apple });
      c.anim(c.$('.hint'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 60, easing: E.apple });
      return c.anim(c.$('.game'), [{ opacity: 0, transform: 'translateY(16px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 120, easing: E.apple });
    }
  },
  add: function (c, btn) {
    return c.fly(btn, { dur: 550 }).then(function () {
      c.markAdded(btn); c.bump();
      return c.openSheet({ dur: 450, easing: c.E.apple });
    });
  }
});
