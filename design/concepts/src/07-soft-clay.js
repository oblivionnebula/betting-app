(function () {
  var RISE = [{ opacity: 0, transform: 'translateY(22px) scale(.97)' }, { opacity: 1, transform: 'none' }];
  // A soft press: the piece sinks (scale .94) while its inner-shade layer fades in, then springs back.
  function press(c, el, shade, delay, stay) {
    c.anim(el, [{ transform: 'none' }, { transform: 'scale(.94)', offset: .35 }, { transform: 'none' }], { duration: 380, delay: delay, easing: c.E.springSoft });
    if (shade) return c.anim(shade, stay ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: 380, delay: delay, fill: stay ? 'both' : 'backwards' });
    return c.wait(delay + 380);
  }
  // Squish like soft clay: squash down, stretch up, settle.
  function squish(c, el) {
    return c.anim(el, [
      { transform: 'none' },
      { transform: 'scale(1.04,.9)', offset: .3 },
      { transform: 'scale(.98,1.05)', offset: .65 },
      { transform: 'none' }
    ], { duration: 380, easing: 'cubic-bezier(.3,.7,.4,1)' });
  }

  G.register({
    id: '07', slug: 'soft-clay', name: 'Soft Clay', tag: 'soft 3D',
    why: ['Friendly and touchable: every button looks like you could press it.',
      'The logo lifts off the table, chips press in like real keys, and your pick squishes, then rolls into the slip.'],
    breaks: 'Soft shadows and raised “3D” surfaces (the app is flat today).',
    decorate: function (m, c) {
      c.$$('.chip').forEach(function (ch) { ch.insertAdjacentHTML('beforeend', '<i class="shade" aria-hidden="true"></i>'); });
      var mark = c.$('.intro-mark');
      if (mark) {
        mark.insertAdjacentHTML('beforebegin', '<div class="lift"><i class="sh-near" aria-hidden="true"></i><i class="sh-far" aria-hidden="true"></i></div>');
        mark.previousElementSibling.appendChild(mark);
      }
    },
    play: {
      a: function (c) {
        var E = c.E;
        return c.intro(function (el) {
          var mark = el.querySelector('.intro-mark');
          c.anim(mark, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(.96,.94)', offset: .3 }, { opacity: 1, transform: 'none' }], { duration: 380, easing: E.springSoft });
          // Lift: tile rises 26px; the tight contact shadow fades out, the wide soft one fades in.
          c.anim(mark, [{ transform: 'none' }, { transform: 'translateY(-26px)' }], { duration: 700, delay: 380, easing: E.spring, fill: 'forwards' });
          c.anim(el.querySelector('.sh-near'), [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.8)' }], { duration: 600, delay: 380, easing: E.apple, fill: 'forwards' });
          c.anim(el.querySelector('.sh-far'), [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 380, easing: E.apple, fill: 'both' });
          c.anim(el.querySelector('.intro-word'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 600, easing: E.springSoft });
          c.anim(el.querySelector('.skip'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300 });
          return c.wait(1400);
        }).then(function () {
          c.anim(c.$('.hd'), [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: E.springSoft });
          c.stagger([c.$('.ttl'), c.$('.hero')], RISE, { duration: 600, delay: 60, easing: E.springSoft }, 70);
          c.stagger(c.$$('.lesson .n'), [{ transform: 'scale(.5)' }, { transform: 'none' }], { duration: 560, delay: 380, easing: E.spring }, 90);
          return c.stagger(c.$$('.lesson').concat([c.$('.calc')]), RISE, { duration: 650, delay: 200, easing: E.springSoft }, 90);
        });
      },
      b: function (c) {
        var E = c.E;
        c.anim(c.$('.ttl'), RISE, { duration: 550, easing: E.springSoft });
        c.anim(c.$('.pick'), RISE, { duration: 650, delay: 80, easing: E.springSoft });
        var chips = c.$$('.chip'), t0 = 620;
        // Each chip presses in turn; Medium stays pressed (the lime pill appears as it sinks).
        chips.forEach(function (ch, i) { press(c, ch, ch.querySelector('.shade'), t0 + i * 170, false); });
        c.anim(c.$('.chip-pill'), [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(.94)', offset: .3 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: t0 + 170 + 90, easing: E.springSoft });
        return c.wait(t0 + 3 * 170 + 400);
      },
      c: function (c) {
        var E = c.E;
        c.anim(c.$('.ttl'), RISE, { duration: 550, easing: E.springSoft });
        c.anim(c.$('.hint'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 120 });
        c.anim(c.$('.game'), RISE, { duration: 650, delay: 100, easing: E.springSoft });
        return c.stagger(c.$$('.pick-row'), RISE, { duration: 600, delay: 320, easing: E.springSoft }, 90);
      }
    },
    // Squish, then a lime clay ball rolls along an arc into the slip; the slip button squashes as it lands.
    add: function (c, btn) {
      var label = btn.dataset.leg.indexOf('Patriots') === 0 ? 'NE' : 'LAC';
      var from = btn.querySelector('.plus') || btn;
      return squish(c, btn).then(function () {
        return c.fly(from, {
          dur: 620, endScale: .5, rotate: 540, easing: 'cubic-bezier(.5,-0.35,.85,.6)',
          clone: function () { var b = document.createElement('span'); b.className = 'ball'; b.textContent = label; return b; }
        });
      }).then(function () {
        c.markAdded(btn); c.bump();
        c.anim(c.slipBtn(), [{ transform: 'none' }, { transform: 'scale(1.18,.82)', offset: .3 }, { transform: 'scale(.94,1.06)', offset: .65 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
        return c.wait(140).then(function () { return c.openSheet({ dur: 600, easing: c.E.springSoft }); });
      });
    }
  });
})();
