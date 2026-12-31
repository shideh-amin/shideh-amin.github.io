(() => {
  const stage = document.querySelector('.stage');
  const frame = document.querySelector('.card-frame');
  const cover = document.querySelector('.cover-panel');
  const invitation = document.querySelector('.invite-panel');
  const invitationImage = invitation.querySelector('img');
  const toggle = document.getElementById('toggle');
  const video = document.getElementById('opening-video');
  let opening = false;
  let revealing = false;
  let fallbackTimer;

  function keepCardAtTop() {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  async function revealInvitation() {
    if (!opening || revealing) return;
    revealing = true;
    clearTimeout(fallbackTimer);
    try {
      await invitationImage.decode();
    } catch (error) {
      console.warn('Invitation image could not be decoded.', error.name);
    }
    keepCardAtTop();
    toggle.checked = true;
    frame.style.height = invitation.offsetHeight + 'px';
    stage.classList.add('is-revealing');
    setTimeout(() => {
      video.pause();
      stage.classList.remove('is-opening', 'is-revealing');
      frame.style.height = '';
      frame.removeAttribute('aria-busy');
      opening = false;
      revealing = false;
      keepCardAtTop();
      invitation.focus({ preventScroll: true });
    }, 350);
  }

  function openInvitation(event) {
    event.preventDefault();
    if (opening || toggle.checked) return;
    opening = true;
    keepCardAtTop();
    frame.style.height = frame.offsetHeight + 'px';
    frame.setAttribute('aria-busy', 'true');
    video.muted = true;
    video.currentTime = 0;
    stage.classList.add('is-opening');
    // A failed download or stalled video must still let guests open the card.
    fallbackTimer = setTimeout(revealInvitation, 15000);
    if (video.error) {
      revealInvitation();
      return;
    }
    video.play().catch(error => {
      console.warn('Opening video could not play.', error.name);
      revealInvitation();
    });
  }

  function closeInvitation(event) {
    event.preventDefault();
    if (opening) return;
    toggle.checked = false;
    video.currentTime = 0;
    cover.focus({ preventScroll: true });
  }

  cover.addEventListener('click', openInvitation);
  invitation.addEventListener('click', closeInvitation);
  [[cover, openInvitation], [invitation, closeInvitation]].forEach(([panel, action]) => {
    panel.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') action(event);
    });
  });
  video.addEventListener('ended', revealInvitation);
  video.addEventListener('error', revealInvitation);
  window.addEventListener('resize', () => {
    if (opening) frame.style.height = (toggle.checked ? invitation : cover).offsetHeight + 'px';
  });
})();
