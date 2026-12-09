'use strict';

document.documentElement.classList.add('js');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const narrow = window.matchMedia('(max-width: 760px)');
const pad = value => String(value).padStart(2, '0');

/* ---------- Hero-reel ----------
   Kiest 16:9 (desktop) of 4:5 (telefoon), start zwart-wit en kleurt na de eerste cut in.
   De BT-teller telt mee met de cuts; klikken springt naar het volgende shot. */
const reel = document.querySelector('[data-reel]');
if (reel) {
  const video = reel.querySelector('video');
  const counter = reel.querySelector('[data-cut-number]');
  const indicator = reel.querySelector('.frame-indicator');
  const bar = reel.querySelector('.reel-progress i');
  const toggle = reel.querySelector('[data-reel-toggle]');
  const nextButton = reel.querySelector('.reel-action');
  const cuts = video.dataset.cuts.split(',').map(Number);
  let lastCut = -1;
  let userPaused = false;

  function chooseSource() {
    const kind = narrow.matches ? 'tall' : 'wide';
    const src = video.dataset[`src${kind === 'tall' ? 'Tall' : 'Wide'}`];
    const poster = video.dataset[`poster${kind === 'tall' ? 'Tall' : 'Wide'}`];
    reel.style.backgroundImage = `url("${poster}")`;
    if (video.getAttribute('src') === src) return;
    video.poster = poster;
    video.src = src;
    if (reducedMotion.matches) return;
    video.play().catch(() => {});
  }

  function cutIndex(time) {
    let index = 0;
    for (let i = 0; i < cuts.length; i += 1) if (time >= cuts[i]) index = i;
    return index;
  }

  function tick() {
    const index = cutIndex(video.currentTime);
    if (index !== lastCut) {
      lastCut = index;
      counter.textContent = pad(index + 1);
      indicator.classList.remove('bump');
      void indicator.offsetWidth;
      indicator.classList.add('bump');
      if (index >= 1) reel.classList.add('is-color');
    }
    if (video.duration) bar.style.transform = `scaleX(${video.currentTime / video.duration})`;
    if (!video.paused) requestAnimationFrame(tick);
  }

  video.addEventListener('play', () => requestAnimationFrame(tick));
  video.addEventListener('seeked', tick);

  nextButton.addEventListener('click', () => {
    const next = cuts[(cutIndex(video.currentTime) + 1) % cuts.length];
    video.currentTime = next + 0.02;
    reel.classList.add('is-color');
    if (!userPaused) video.play().catch(() => {});
  });

  function setPaused(paused) {
    userPaused = paused;
    if (paused) video.pause(); else video.play().catch(() => {});
    toggle.setAttribute('aria-label', paused ? 'Play the reel' : 'Pause the reel');
    toggle.querySelector('use').setAttribute('href', paused ? '#icon-play' : '#icon-pause');
  }
  toggle.addEventListener('click', () => setPaused(!video.paused));

  // Alleen afspelen als de reel in beeld is.
  new IntersectionObserver(([entry]) => {
    if (reducedMotion.matches || userPaused) return;
    if (entry.isIntersecting) video.play().catch(() => {}); else video.pause();
  }, { threshold: .15 }).observe(reel);

  if (reducedMotion.matches) {
    reel.classList.add('is-color');
    setPaused(true);
  }
  narrow.addEventListener('change', chooseSource);
  chooseSource();
}

/* ---------- Foto-galerijen in de tegels: tikken of vegen = volgende foto ---------- */
document.querySelectorAll('[data-gallery]').forEach(gallery => {
  const slides = Array.from(gallery.querySelectorAll('.frame-images > img, .frame-images > video'));
  const button = gallery.querySelector('.frame-action');
  const number = gallery.querySelector('[data-photo-number]');
  const status = gallery.querySelector('[data-photo-status]');
  const indicator = gallery.querySelector('.frame-indicator');
  let active = Math.max(0, slides.findIndex(slide => slide.classList.contains('current')));
  let dots = [];

  slides.forEach(slide => { if (slide.tagName === 'IMG') slide.draggable = false; });

  if (slides.length > 1) {
    const total = document.createElement('span');
    total.className = 'frame-total';
    total.textContent = `/ ${pad(slides.length)}`;
    indicator.firstElementChild.after(total);
    const track = document.createElement('span');
    track.className = 'frame-dots';
    track.setAttribute('aria-hidden', 'true');
    dots = slides.map(() => track.appendChild(document.createElement('i')));
    dots[active].classList.add('on');
    gallery.appendChild(track);
  } else {
    gallery.classList.add('is-single');
  }

  function showSlide(direction) {
    const previous = slides[active];
    previous.classList.remove('current');
    if (previous.tagName === 'VIDEO') previous.pause();
    active = (active + direction + slides.length) % slides.length;
    const current = slides[active];
    current.classList.add('current');
    if (current.tagName === 'VIDEO' && !reducedMotion.matches) current.play().catch(() => {});
    number.textContent = pad(active + 1);
    status.textContent = `Photo ${active + 1} of ${slides.length}. ${current.alt || current.getAttribute('aria-label') || ''}`;
    dots.forEach((dot, index) => dot.classList.toggle('on', index === active));
    const upcoming = slides[(active + 1) % slides.length];
    if (upcoming.loading === 'lazy') upcoming.loading = 'eager';
    indicator.classList.remove('bump');
    void indicator.offsetWidth;
    indicator.classList.add('bump');
  }

  button.hidden = false;
  let swiped = false;
  button.addEventListener('click', () => {
    if (swiped) { swiped = false; return; }
    if (slides.length > 1) showSlide(1);
  });
  button.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showSlide(event.key === 'ArrowRight' ? 1 : -1);
  });

  let startX = null;
  let startY = null;
  gallery.addEventListener('touchstart', event => {
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });
  gallery.addEventListener('touchend', event => {
    if (startX === null || slides.length < 2) return;
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    swiped = true;
    setTimeout(() => { swiped = false; }, 400);
    showSlide(dx < 0 ? 1 : -1);
  }, { passive: true });
});

/* On Screen-video speelt alleen als hij in beeld is. */
const inviewVideos = document.querySelectorAll('[data-inview-video]');
if (inviewVideos.length && !reducedMotion.matches) {
  const videoObserver = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting && target.classList.contains('current')) target.play().catch(() => {});
      else target.pause();
    });
  }, { threshold: .35 });
  inviewVideos.forEach(video => videoObserver.observe(video));
}

/* ---------- Binnenkomen bij scrollen ---------- */
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-in');
    revealObserver.unobserve(entry.target);
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: .08 });

document.querySelectorAll('.credits li').forEach((item, index) => item.style.setProperty('--i', index));

document.querySelectorAll('.work-section, .contact').forEach(section => {
  section.querySelectorAll('.work-card').forEach((item, index) => {
    item.style.setProperty('--stagger', `${Math.min(index, 9) * 60}ms`);
  });
  revealObserver.observe(section);
});

/* ---------- Credits: klik op een naam = naar die tegel, die even oplicht ---------- */
document.querySelectorAll('.credits a').forEach(link => {
  link.addEventListener('click', () => {
    const card = document.querySelector(link.getAttribute('href'));
    if (!card) return;
    card.closest('.work-section')?.classList.add('is-in');
    card.classList.remove('is-flash');
    void card.offsetWidth;
    card.classList.add('is-flash');
    setTimeout(() => card.classList.remove('is-flash'), 1800);
  });
});

/* ---------- Zwevende mailknop (telefoon): na de hero, niet bij contact ---------- */
const fab = document.querySelector('.mail-fab');
if (fab && reel) {
  let pastHero = false;
  let atContact = false;
  const sync = () => fab.classList.toggle('is-on', pastHero && !atContact);
  new IntersectionObserver(([entry]) => { pastHero = !entry.isIntersecting; sync(); }).observe(reel);
  new IntersectionObserver(([entry]) => { atContact = entry.isIntersecting; sync(); }).observe(document.querySelector('#contact'));
}
