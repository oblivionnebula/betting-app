(function () {
  var FADE = [{ opacity: 0 }, { opacity: 1 }];
  // Text appears line by line: opacity only, 90ms apart.
  function lines(c, els, delay) {
    return c.stagger(els.filter(Boolean), FADE, { duration: 500, delay: delay || 0, easing: 'ease-out' }, 90);
  }
  function kids(el) { return el ? Array.prototype.slice.call(el.children) : []; }

  G.register({
    id: '08', slug: 'one-lime', name: 'One Lime', tag: 'ultra-minimal',
    why: ['Black, white, and exactly one lime thing on screen, so your eye always knows where to go.',
      'The flask appears alone, then glides into the header; when you add a pick, the lime thing itself travels into your slip.'],
    breaks: '',
    decorate: function (m, c) {
      var intro = c.$('.intro');
      if (intro) intro.insertAdjacentHTML('afterbegin', '<i class="cover" aria-hidden="true"></i>');
    },
    play: {
      a: function (c) {
        var E = c.E, el = c.$('.intro'), mark = el.querySelector('.intro-mark'), cover = el.querySelector('.cover');
        var hf = c.$('.hd .brand svg'), started = false, done = false;
        hf.style.opacity = '0';
        var a = c.rect(mark), b = c.rect(hf);
        var dx = (b.x + b.w / 2) - (a.x + a.w / 2), dy = (b.y + b.h / 2) - (a.y + a.h / 2), k = b.w / a.w;
        function reveal() {
          if (started) return; started = true;
          var items = [c.$('.ttl'), c.$('.hero h2'), c.$('.hero p')].concat(c.$$('.lesson'), kids(c.$('.calc')));
          lines(c, items, 120);
        }
        function finish() {
          if (done) return; done = true;
          hf.style.opacity = ''; el.remove(); reveal();
        }
        el.addEventListener('click', finish, { once: true });
        c.anim(el.querySelector('.skip'), FADE, { duration: 400, delay: 300 });
        // 1) the flask alone fades in (900ms); 2) FLIP into the header (600ms) while the black cover lifts.
        return c.anim(mark, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'ease-out' }).then(function () {
          if (done) return;
          reveal();
          c.anim(el.querySelector('.skip'), [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
          c.anim(cover, [{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: E.apple, fill: 'forwards' });
          return c.anim(mark, [{ transform: 'none' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }], { duration: 600, easing: E.apple, fill: 'forwards' });
        }).then(finish);
      },
      b: function (c) {
        return lines(c, [c.$('.ttl')].concat(kids(c.$('.pick'))));
      },
      c: function (c) {
        return lines(c, [c.$('.ttl'), c.$('.hint'), c.$('.game .match'), c.$('.wx'), c.$('.sec')].concat(c.$$('.pick-row'), [c.$('.game .way'), c.$('.game .ex')]));
      }
    },
    // The lime "hand-off": the one lime thing flies to the slip, the screen goes monochrome, then the badge lights.
    add: function (c, btn) {
      var lime = btn.classList.contains('ours') ? btn : c.$('.pick .ourpick');
      var from = lime || btn;
      var p = c.fly(from, { dur: 700, endScale: .12, easing: 'cubic-bezier(.45,0,.2,1)' });
      if (lime) lime.classList.add('mono');
      return p.then(function () { return c.wait(120); }).then(function () {
        c.markAdded(btn); c.bump();
        return c.wait(260).then(function () { return c.openSheet({ dur: 500 }); });
      });
    }
  });
})();
