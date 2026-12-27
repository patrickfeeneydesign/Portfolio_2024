/* A Cast of Characters: choose a card from the hand, turn the big one over to read it. */
(() => {
  const big = document.getElementById('big'), [front, back] = big.querySelectorAll('img');
  const cards = [...document.querySelectorAll('.hand button')];
  const show = i => {
    const n = String(i).padStart(2, '0'), name = cards[i].getAttribute('aria-label');
    big.classList.remove('turned');
    front.src = `assets/cards/${n}-front.svg`; front.alt = name;
    back.src = `assets/cards/${n}-back.svg`; back.alt = 'About ' + name;
    cards.forEach((c, k) => c.setAttribute('aria-current', k === i));
    if (matchMedia('(max-width: 760px)').matches) big.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  big.addEventListener('click', () => big.classList.toggle('turned'));
  cards.forEach((c, i) => c.addEventListener('click', () => {
    if (i === cards.length - 1) return show(1 + Math.floor(Math.random() * (cards.length - 2)));
    if (c.getAttribute('aria-current') === 'true') big.classList.toggle('turned'); else show(i);
  }));
  show(0);
})();
