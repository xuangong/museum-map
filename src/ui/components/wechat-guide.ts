export const MOBILE_WECHAT = `/MicroMessenger/i.test(navigator.userAgent) && /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent)`
export const SCROLL_GUIDE_KEY = "mmPendingScrollGuide"

export function wechatGuideContent(message: string) {
  return `
    <svg viewBox="0 0 130 99" aria-hidden="true" fill="currentColor">
      <path d="M3 95C55 88 107 66 111 7C112 4 115 5 115 9C111 68 53 93 3 95Z"/>
      <path d="M89 34Q101 13 112 4Q115 2 116 6Q119 21 127 33Q117 25 113 9Q102 19 89 34Z"/>
      <path d="M45 88Q80 77 98 54Q83 76 45 88Z"/>
    </svg>
    <div>点击右上角<span>『···』</span></div>
    <div>${message}</div>`
}

// Consume before showing, including on mismatched or stale navigations.
export const SCROLL_GUIDE_SCRIPT = `
  try {
    var pending = sessionStorage.getItem('${SCROLL_GUIDE_KEY}');
    if (pending) {
      sessionStorage.removeItem('${SCROLL_GUIDE_KEY}');
      var intent = JSON.parse(pending);
      var age = Date.now() - intent.at;
      if (intent.url === location.href && age >= 0 && age < 120000 && ${MOBILE_WECHAT}) {
        var guide = document.querySelector('.wechat-guide');
        var scrollPage = document.querySelector('.juan');
        scrollPage.inert = true;
        guide.hidden = false;
        guide.focus({ preventScroll: true });
        function dismiss() {
          guide.hidden = true;
          scrollPage.inert = false;
        }
        guide.addEventListener('click', dismiss);
        window.addEventListener('pagehide', dismiss);
        guide.addEventListener('keydown', function(e){
          if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            dismiss();
          }
        });
      }
    }
  } catch (_) { /* Storage can be disabled. The scroll remains readable. */ }
`
