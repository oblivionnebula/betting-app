(function () {
  var UP = [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }];
  // Wrap a title's words in masked lines so they can slide up from below.
  function maskTitle(el) {
    if (!el) return;
    el.innerHTML = el.textContent.split(' ').map(function (w) { return '<span class="ln"><span>' + w + '</span></span>'; }).join('');
  }
  G.register({
    id: '03', slug: 'editorial', name: 'Editorial', tag: 'magazine',
    why: ['Big type tells the story; it reads like a sports cover.',
      'Headlines slide up line by line, and the chance is set huge: "3 IN 5", counting up as you arrive.'],
    breaks: 'Barlow Condensed used beyond the wordmark (huge headlines and numbers).',
    decorate: function (m, c) {
      maskTitle(c.$('.ttl'));
      var intro = c.$('.intro');
      if (intro) {
        intro.querySelector('.intro-word').insertAdjacentHTML('afterend', '<i class="rule" aria-hidden="true"></i><p class="issue">Betting Lab</p>');
      }
      var chance = c.$('.chance');
      if (chance) chance.insertAdjacentHTML('beforebegin', '<p class="mega" aria-hidden="true"><span class="ln"><span><span class="mega-n num">3</span> in 5</span></span></p>');
    },
    play: {
      a: function (c) {
        var E = c.E;
        return c.intro(function (el) {
          c.anim(el.querySelector('.intro-mark'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: E.expo });
          c.stagger(Array.prototype.slice.call(el.querySelectorAll('.ln>span')), UP, { duration: 700, delay: 120, easing: E.expo }, 80);
          c.anim(el.querySelector('.rule'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 600, delay: 520, easing: E.expo });
          c.anim(el.querySelector('.issue'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 700 });
          c.anim(el.querySelector('.skip'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300 });
          return c.wait(1320);
        }).then(function () {
          c.anim(c.$('.hd'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
          c.stagger(c.$$('.ttl .ln>span'), UP, { duration: 700, delay: 60, easing: E.expo }, 80);
          var items = [c.$('.hero')].concat(c.$$('.lesson'), [c.$('.calc')]);
          return c.stagger(items, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 260, easing: E.expo }, 70);
        });
      },
      b: function (c) {
        var E = c.E;
        c.stagger(c.$$('.ttl .ln>span'), UP, { duration: 700, easing: E.expo }, 80);
        c.anim(c.$('.pick'), [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 140, easing: E.expo });
        c.anim(c.$('.mega .ln>span'), UP, { duration: 700, delay: 320, easing: E.expo });
        var n = c.$('.mega-n');
        c.prime(n, '1');
        return c.wait(420).then(function () { return c.count(n, 1, 3, 600, function (v) { return String(Math.floor(v + 0.15)); }); });
      },
      c: function (c) {
        var E = c.E;
        c.stagger(c.$$('.ttl .ln>span'), UP, { duration: 700, easing: E.expo }, 80);
        c.anim(c.$('.hint'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 200 });
        return c.anim(c.$('.game'), [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 180, easing: E.expo });
      }
    },
    // The pick slides right off the page like a turned page; the slip enters from the left.
    add: function (c, btn) {
      var r = c.rect(btn), fx = c.$('.fx'), page = document.createElement('div');
      page.className = 'fly-x';
      Object.assign(page.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', transformOrigin: '0 50%' });
      var cl = btn.cloneNode(true); cl.removeAttribute('data-add'); cl.style.width = '100%'; cl.style.margin = '0';
      page.appendChild(cl); fx.appendChild(page);
      btn.style.opacity = '0';
      return c.anim(page, [
        { transform: 'perspective(900px) translateX(0) rotateY(0deg)', opacity: 1 },
        { transform: 'perspective(900px) translateX(60px) rotateY(-28deg)', opacity: 1, offset: .35 },
        { transform: 'perspective(900px) translateX(440px) rotateY(-70deg)', opacity: 0 }
      ], { duration: 520, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).then(function () {
        page.remove(); btn.style.opacity = '';
        c.markAdded(btn);
        c.anim(btn, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
        c.bump();
        return c.openSheet({ sheet: [{ transform: 'translateX(-105%)' }, { transform: 'none' }], dur: 600, easing: c.E.expo });
      });
    }
  });
})();
