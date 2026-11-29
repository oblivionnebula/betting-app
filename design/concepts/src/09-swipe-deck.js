(function () {
  var GHOSTS = '<i class="dk-ghost g2" aria-hidden="true"></i><i class="dk-ghost g1" aria-hidden="true"></i>';
  var LABELS = '<span class="sw-lbl sw-add" aria-hidden="true">ADD</span><span class="sw-lbl sw-nx" aria-hidden="true">NEXT</span>';
  var DEAL = [{ opacity: 0, transform: 'translateY(16px) scale(.9)' }, { opacity: 1, transform: 'none' }];
  var THRESH = 110;

  function deckify(card) {
    card.insertAdjacentHTML('beforebegin', '<div class="deck">' + GHOSTS + '</div>');
    card.previousElementSibling.appendChild(card);
    card.insertAdjacentHTML('afterbegin', LABELS);
    return card.parentNode;
  }
  function labels(card, x) {
    card.querySelector('.sw-lbl.sw-add').style.opacity = Math.max(0, Math.min(1, x / THRESH));
    card.querySelector('.sw-lbl.sw-nx').style.opacity = Math.max(0, Math.min(1, -x / THRESH));
  }

  // Drag with spring-back. Right past the threshold = add (same as tapping the button), left = next.
  function draggable(c, card, addBtn, onLeft) {
    var sx = 0, sy = 0, dx = 0, id = null, on = false;
    card.addEventListener('pointerdown', function (e) {
      card._swallow = false;
      if (card.dataset.busy) return;
      sx = e.clientX; sy = e.clientY; dx = 0; on = false; id = e.pointerId;
    });
    card.addEventListener('pointermove', function (e) {
      if (id !== e.pointerId) return;
      var s = c.frame.s, mx = (e.clientX - sx) / s, my = (e.clientY - sy) / s;
      if (!on) {
        if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) {
          on = true; card.classList.add('dragging');
          card.getAnimations().forEach(function (a) { a.cancel(); });
          try { card.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
        } else if (Math.abs(my) > 10) id = null;
        return;
      }
      dx = mx;
      card.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 20) + 'deg)';
      labels(card, dx);
    });
    function up(e) {
      if (id !== e.pointerId) return;
      id = null;
      if (!on) return;
      on = false; card._swallow = true; card.classList.remove('dragging');
      if (dx > THRESH && addBtn && !addBtn.classList.contains('added')) {
        card.dataset.swipeX = dx;
        addBtn.click();
        if (c.reduced) springBack(false);
      } else if (dx < -THRESH && onLeft) {
        onLeft(card.style.transform);
      } else springBack(true);
    }
    function springBack(animate) {
      var cur = card.style.transform, x = dx;
      card.style.transform = ''; labels(card, 0);
      if (!animate || c.reduced || !cur) return;
      c.anim(card, [{ transform: cur }, { transform: 'translateX(' + (-x * .06) + 'px) rotate(' + (-x / 300) + 'deg)', offset: .55 }, { transform: 'none' }], { duration: 560, easing: c.E.springSoft });
      var a = card.querySelector('.sw-lbl.sw-add'), n = card.querySelector('.sw-lbl.sw-nx');
      c.anim(a, [{ opacity: Math.max(0, x / THRESH) }, { opacity: 0 }], 200);
      c.anim(n, [{ opacity: Math.max(0, -x / THRESH) }, { opacity: 0 }], 200);
    }
    card.addEventListener('pointerup', up);
    card.addEventListener('pointercancel', up);
    // A drag must not also count as a tap on whatever was under the finger.
    card.addEventListener('click', function (e) {
      if (card._swallow && e.isTrusted) { card._swallow = false; e.stopPropagation(); e.preventDefault(); }
    }, true);
  }

  // Flick the top card away, then deal it back on top (it's the only practice pick).
  function next(c, card, from) {
    var hint = c.$('.deck-hint');
    var msg = function () { hint.textContent = 'That’s our only practice pick for now, so it’s back on top.'; };
    if (c.reduced) { card.style.transform = ''; labels(card, 0); msg(); c.anim(hint, [{ opacity: 0 }, { opacity: 1 }], 150); return; }
    card.dataset.busy = '1';
    card.style.transform = ''; labels(card, 0);
    var nx = card.querySelector('.sw-lbl.sw-nx');
    c.anim(card, [{ transform: from || 'none' }, { transform: 'translateX(-470px) rotate(-12deg)' }], { duration: 320, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' });
    c.anim(nx, [{ opacity: 1 }, { opacity: 1 }], { duration: 320 }).then(function () {
      card.getAnimations().forEach(function (a) { a.cancel(); });
      msg();
      c.anim(hint, [{ opacity: 0 }, { opacity: 1 }], 300);
      return c.anim(card, DEAL, { duration: 560, delay: 80, easing: c.E.springSoft });
    }).then(function () { delete card.dataset.busy; });
  }

  // Little nudge so a first-timer sees the card can be dragged.
  function nudge(c, card, delay) {
    c.anim(card.querySelector('.sw-lbl.sw-add'), [{ opacity: 0 }, { opacity: .55, offset: .4 }, { opacity: 0 }], { duration: 760, delay: delay });
    return c.anim(card, [{ transform: 'none' }, { transform: 'translateX(26px) rotate(1.3deg)', offset: .4 }, { transform: 'none' }], { duration: 760, delay: delay, easing: c.E.springSoft });
  }
  function dealIn(c, deck, card) {
    var E = c.E, g = deck.querySelectorAll('.dk-ghost');
    c.anim(g[0], [{ opacity: 0, transform: 'translateY(60px) scale(.9)' }, { opacity: 1, transform: 'translateY(16px) scale(.9)' }], { duration: 520, delay: 60, easing: E.springSoft });
    c.anim(g[1], [{ opacity: 0, transform: 'translateY(60px) scale(.95)' }, { opacity: 1, transform: 'translateY(8px) scale(.95)' }], { duration: 520, delay: 140, easing: E.springSoft });
    return c.anim(card, [{ opacity: 0, transform: 'translateY(70px) rotate(-4deg) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 640, delay: 220, easing: E.springSoft });
  }

  G.register({
    id: '09', slug: 'swipe-deck', name: 'Swipe Deck', tag: 'card stack',
    why: ['Picks feel like cards in your hand.',
      'Drag a pick and it tilts and springs back; flick it right into your slip or left for the next one. Buttons do the same, so swiping is never required.'],
    breaks: '',
    decorate: function (m, c) {
      var mark = c.$('.intro-mark');
      if (mark) {
        mark.insertAdjacentHTML('beforebegin', '<div class="dk">' + GHOSTS + '</div>');
        mark.previousElementSibling.appendChild(mark);
      }
      if (m === 'b') {
        var card = c.$('.pick'), deck = deckify(card);
        deck.insertAdjacentHTML('afterend', '<div class="deck-ctl"><button type="button" class="next">← Next</button><p class="deck-hint">Drag the card: right adds it to your slip, left shows the next one.</p></div>');
        draggable(c, card, card.querySelector('.btn.add'), function (from) { next(c, card, from); });
        c.$('.next').addEventListener('click', function () { if (!card.dataset.busy) next(c, card); });
      }
      if (m === 'c') {
        var game = c.$('.game'), d2 = deckify(game);
        d2.insertAdjacentHTML('afterend', '<div class="deck-ctl"><p class="deck-hint">Or drag the card right to add our pick.</p></div>');
        draggable(c, game, game.querySelector('.pick-row.ours'));
      }
    },
    play: {
      a: function (c) {
        var E = c.E;
        return c.intro(function (el) {
          var g = el.querySelectorAll('.dk-ghost');
          c.anim(el.querySelector('.dk'), [{ opacity: 0, transform: 'translateY(30px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: E.springSoft });
          c.anim(g[0], [{ transform: 'none' }, { transform: 'translateX(-38px) rotate(-12deg)' }], { duration: 700, delay: 380, easing: E.springSoft, fill: 'both' });
          c.anim(g[1], [{ transform: 'none' }, { transform: 'translateX(38px) rotate(12deg)' }], { duration: 700, delay: 450, easing: E.springSoft, fill: 'both' });
          c.anim(el.querySelector('.intro-mark'), [{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.04)', offset: .4 }, { transform: 'none' }], { duration: 600, delay: 400, easing: E.springSoft });
          c.anim(el.querySelector('.intro-word'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 620, easing: E.expo });
          c.anim(el.querySelector('.skip'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300 });
          return c.wait(1400);
        }).then(function () {
          c.anim(c.$('.hd'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
          c.stagger([c.$('.ttl'), c.$('.hero')], [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: E.expo }, 60);
          // Lesson cards start as a fanned stack (-4 / 0 / 4deg) on the middle card, then deal out into the list.
          var ls = c.$$('.lesson'), mid = ls[1].offsetTop, rot = [-4, 0, 4];
          ls.forEach(function (l, i) { l.style.zIndex = String(3 - i); });
          c.anim(c.$('.calc'), [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 520, easing: E.springSoft });
          return Promise.all(ls.map(function (l, i) {
            var dy = mid - l.offsetTop;
            return c.anim(l, [
              { opacity: 0, transform: 'translateY(' + (dy + 40) + 'px) rotate(' + rot[i] + 'deg) scale(.92)' },
              { opacity: 1, transform: 'translateY(' + dy + 'px) rotate(' + rot[i] + 'deg) scale(.97)', offset: .3 },
              { opacity: 1, transform: 'none' }
            ], { duration: 820, delay: 120 + i * 70, easing: E.springSoft });
          }));
        });
      },
      b: function (c) {
        c.anim(c.$('.ttl'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: c.E.expo });
        c.anim(c.$('.deck-ctl'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 700 });
        var card = c.$('.pick');
        return dealIn(c, c.$('.deck'), card).then(function () { return nudge(c, card, 250); });
      },
      c: function (c) {
        c.anim(c.$('.ttl'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: c.E.expo });
        c.anim(c.$('.hint'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 100 });
        c.anim(c.$('.deck-ctl'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 700 });
        var card = c.$('.game');
        return dealIn(c, c.$('.deck'), card).then(function () { return nudge(c, card, 250); });
      }
    },
    // The whole card shrinks into the slip; the card is dealt back on top, now marked "In your slip".
    add: function (c, btn) {
      var card = btn.closest('.card'), swiped = card.dataset.swipeX != null;
      var start = swiped ? card.style.transform : 'none';
      delete card.dataset.swipeX;
      card.dataset.busy = '1';
      card.getAnimations().forEach(function (a) { a.cancel(); });
      card.style.transform = ''; labels(card, 0);
      var r = c.rect(card), s = c.rect(c.slipBtn());
      var tx = s.x + s.w / 2 - (r.x + r.w / 2), ty = s.y + s.h / 2 - (r.y + r.h / 2);
      var cl = card.cloneNode(true);
      cl.querySelectorAll('[data-add]').forEach(function (n) { n.removeAttribute('data-add'); });
      cl.classList.add('dk-fly');
      Object.assign(cl.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', transform: '' });
      cl.querySelector('.sw-lbl.sw-add').style.opacity = '1';
      c.$('.fx').appendChild(cl);
      card.style.opacity = '0';
      var end = 'translate(' + tx + 'px,' + ty + 'px) scale(.06) rotate(16deg)';
      var kf = swiped ? [{ transform: start }, { transform: end, opacity: 1, offset: .85 }, { transform: end, opacity: 0 }]
        : [{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.03) rotate(-1deg)', offset: .18 }, { transform: end, opacity: 1, offset: .88 }, { transform: end, opacity: 0 }];
      return c.anim(cl, kf, { duration: swiped ? 520 : 680, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }).then(function () {
        cl.remove();
        c.markAdded(btn); c.bump();
        card.style.opacity = '';
        c.anim(card, DEAL, { duration: 560, easing: c.E.springSoft }).then(function () { delete card.dataset.busy; });
        return c.wait(200).then(function () { return c.openSheet({ dur: 520, easing: c.E.springSoft }); });
      });
    }
  });
})();
