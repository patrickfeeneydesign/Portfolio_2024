/* The résumé opens landscape on computers and portrait on phones. */
(() => {
  const phone = matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)');
  const aim = () => document.querySelectorAll('a[href*="Patrick_Feeney_Resume"]').forEach(a => {
    a.setAttribute('href', a.getAttribute('href').replace(/(_Portrait)?\.pdf/, phone.matches ? '_Portrait.pdf' : '.pdf'));
  });
  aim();
  phone.addEventListener('change', aim);
})();
