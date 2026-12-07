const STYLE_ID = 'leafbloom-gt-style';
const CONTAINER_ID = 'google_translate_element';

export function getSavedWebLanguage() {
  if (typeof document === 'undefined') return 'en';
  const match = document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([a-z]+)/);
  return match && match[1] === 'hi' ? 'hi' : 'en';
}

export function initWebTranslate() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .goog-te-banner-frame,
      .goog-te-balloon-frame,
      iframe.VIpgJd-ZVi9od-ORHb-OEVmcd,
      iframe.skiptranslate,
      .VIpgJd-ZVi9od-aZ2wEe-wOHMyf,
      #${CONTAINER_ID} {
        display: none !important;
        visibility: hidden !important;
      }
      body {
        top: 0 !important;
        position: static !important;
      }
      font {
        background-color: transparent !important;
        box-shadow: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  if (!document.getElementById(CONTAINER_ID)) {
    const div = document.createElement('div');
    div.id = CONTAINER_ID;
    div.style.display = 'none';
    document.body.appendChild(div);
  }

  if (window.__leafBloomTranslateLoaded) return;
  window.__leafBloomTranslateLoaded = true;

  window.__leafBloomTranslateInit = () => {
    if (!window.google?.translate?.TranslateElement) return;
    new window.google.translate.TranslateElement(
      {
        pageLanguage: 'en',
        includedLanguages: 'en,hi',
        autoDisplay: false,
      },
      CONTAINER_ID
    );
  };

  const script = document.createElement('script');
  script.src = 'https://translate.google.com/translate_a/element.js?cb=__leafBloomTranslateInit';
  script.async = true;
  document.body.appendChild(script);
}

function setCookie(val) {
  const host = window.location.hostname;
  document.cookie = `googtrans=${val}; path=/`;
  if (host && host.includes('.')) {
    document.cookie = `googtrans=${val}; path=/; domain=.${host}`;
  }
}

export function setWebLanguage(lang) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const target = lang === 'hi' ? 'hi' : 'en';
  setCookie(`/en/${target}`);

  const applyToCombo = (tries = 0) => {
    const combo = document.querySelector('.goog-te-combo');
    if (combo) {
      combo.value = target;
      combo.dispatchEvent(new Event('change'));
      return;
    }
    if (tries < 20) {
      setTimeout(() => applyToCombo(tries + 1), 150);
    }
  };

  applyToCombo();
}

export function noTranslateRef(node) {
  if (node && node.classList) {
    node.classList.add('notranslate');
    node.setAttribute('translate', 'no');
  }
}