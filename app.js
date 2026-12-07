/**
 * Pockee 랜딩 동작 스크립트.
 *
 * 언어 판정은 head 인라인 스크립트(window.PockeeLang)가 이미 끝낸 상태로 넘어온다.
 * 이 파일은 넘겨받은 언어로 텍스트·링크·메타·배너를 갱신하고 클릭 트래킹을 붙인다.
 * 문구와 언어 데이터는 i18n.js에 있다.
 */
const PLAY_STORE_BASE = 'https://play.google.com/store/apps/details?id=com.juncaffe.pockee';
const APP_STORE_URL = window.PockeeIos.APP_STORE_URL;
const SITE_URL = 'https://pockee.app/';

// iPadOS Safari는 Mac UA를 보내므로 터치 지점 수로 가린다.
const IS_APPLE_MOBILE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function normalizeLanguage(lang) {
    return window.PockeeLang.normalize(lang);
}

function getCurrentLanguage() {
    return window.POCKEE_CURRENT_LANG || window.POCKEE_INITIAL_LANG || window.PockeeLang.detect();
}

function getHeroBanner(lang) {
    return HERO_BANNER[lang] || DEFAULT_HERO_BANNER;
}

function getPockeeFxUrl(lang) {
    return `./calculator/calculator.html?lang=${lang}`;
}

function getPlayStoreUrl(position, lang) {
    const referrer = new URLSearchParams({
        utm_source: 'pockee_landing',
        utm_medium: 'web',
        utm_campaign: 'landing_page',
        utm_content: position || 'unknown',
        utm_term: lang || 'en'
    }).toString();

    return `${PLAY_STORE_BASE}&referrer=${encodeURIComponent(referrer)}`;
}

function updateTrackedLinks(lang) {
    // 스토어 버튼이 하나뿐인 자리(data-store-switch)는 iPhone·iPad에서 App Store로 보낸다.
    // App Store 공개 전에는 바꾸지 않고 Google Play로 둔다.
    if (IS_APPLE_MOBILE && window.PockeeIos.isLive()) {
        document.querySelectorAll('[data-store-switch]').forEach(link => {
            link.dataset.track = 'app_store_click';
            if (link.hasAttribute('aria-label')) {
                link.setAttribute('aria-label', 'Open Pockee on the App Store');
            }
        });
    }

    document.querySelectorAll('[data-track="play_store_click"]').forEach(link => {
        link.setAttribute('href', getPlayStoreUrl(link.dataset.position || 'unknown', lang));
    });

    // 공개 전에는 누를 수 없는 "심사 중" 표시, 공개 후에는 App Store 링크(ios-status.js).
    const dictionary = I18N[lang] || I18N.en;
    document.querySelectorAll('[data-track="app_store_click"]').forEach(link => {
        const key = link.getAttribute('data-i18n');
        window.PockeeIos.apply(link, lang, key ? dictionary[key] : null);
    });

    const fxUrl = getPockeeFxUrl(lang);
    document.querySelectorAll('[data-track="fx_page_click"]').forEach(link => {
        link.setAttribute('href', fxUrl);
    });
}

function pushTrackingEvent(eventName, params = {}) {
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', eventName, {
        source: params.source || 'pockee_landing',
        page: params.page || 'landing',
        lang: params.lang || getCurrentLanguage(),
        position: params.position || 'unknown'
    });
}

function initClickTracking() {
    document.querySelectorAll('[data-track]').forEach(element => {
        element.addEventListener('click', () => {
            pushTrackingEvent(element.dataset.track, {
                source: element.dataset.source,
                page: element.dataset.page,
                position: element.dataset.position,
                lang: getCurrentLanguage()
            });
        });
    });
}

function setMeta(name, content) {
    let element = document.querySelector(`meta[name="${name}"]`);
    if (!element) {
        element = document.createElement('meta');
        element.setAttribute('name', name);
        document.head.appendChild(element);
    }
    element.setAttribute('content', content);
}

function setPropertyMeta(property, content) {
    let element = document.querySelector(`meta[property="${property}"]`);
    if (!element) {
        element = document.createElement('meta');
        element.setAttribute('property', property);
        document.head.appendChild(element);
    }
    element.setAttribute('content', content);
}

function updateStructuredData(lang, meta) {
    const structuredData = {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Pockee',
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Android, iOS',
        offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD'
        },
        url: SITE_URL,
        downloadUrl: window.PockeeIos.isLive()
            ? [getPlayStoreUrl('structured_data', lang), APP_STORE_URL]
            : getPlayStoreUrl('structured_data', lang),
        description: meta.description
    };

    const element = document.getElementById('structuredData');
    if (element) {
        element.textContent = JSON.stringify(structuredData, null, 2);
    }
}

function updateMeta(lang) {
    const meta = PAGE_META[lang] || PAGE_META.en;

    document.documentElement.lang = meta.langAttr;
    document.title = meta.title;
    setMeta('description', meta.description);
    setMeta('keywords', meta.keywords);
    setPropertyMeta('og:title', meta.ogTitle);
    setPropertyMeta('og:description', meta.ogDescription);
    setMeta('twitter:title', meta.ogTitle);
    setMeta('twitter:description', meta.ogDescription);

    updateStructuredData(lang, meta);
}

function renderLanguage(lang) {
    const nextLang = normalizeLanguage(lang) || window.PockeeLang.detect();
    window.POCKEE_CURRENT_LANG = nextLang;

    const dictionary = I18N[nextLang] || I18N.en;

    document.querySelectorAll('[data-i18n]').forEach(element => {
        const key = element.getAttribute('data-i18n');
        if (dictionary[key]) {
            element.textContent = dictionary[key];
        }
    });

    const languageSelect = document.getElementById('languageSelect');
    if (languageSelect) {
        languageSelect.value = nextLang;
    }

    updateTrackedLinks(nextLang);

    const heroImage = document.getElementById('heroImage');
    if (heroImage) {
        heroImage.setAttribute('src', getHeroBanner(nextLang));
        heroImage.setAttribute('alt', dictionary.imageAlt || I18N.en.imageAlt);
    }

    updateMeta(nextLang);
}

function init() {
    renderLanguage(getCurrentLanguage());

    const languageSelect = document.getElementById('languageSelect');
    if (languageSelect) {
        languageSelect.addEventListener('change', event => {
            renderLanguage(event.target.value);
        });
    }

    initClickTracking();

    // 페이지를 연 뒤 App Store 공개가 확인되면 링크를 다시 건다.
    window.PockeeIos.onLive(() => renderLanguage(getCurrentLanguage()));
}

init();
