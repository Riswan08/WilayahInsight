/* Tema Aurora: bilah atas menjadi kaca gelap saat halaman digulir melewati pita gradien. */
(function () {
  const bar = document.querySelector('.topbar'); if (!bar) return;
  const onScroll = () => bar.classList.toggle('scrolled', window.scrollY > 48);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
})();
