/**
 * App Store 공개 전후로 App Store 링크를 바꾼다.
 *
 * 공개 전(첫 심사 중)에는 App Store 버튼을 누를 수 없는 "iOS 출시 심사 중" 표시로 바꾸고,
 * 공개되면 App Store 링크로 건다. 공개 여부는 iTunes Lookup API로 확인한다.
 * 공개 전에는 결과가 0건이고, 공개되면 1건이 온다. 승인 뒤 수동 출시를 기다리는 동안에도 0건이다.
 * 조회 국가는 kr이다. 공개를 한 번 확인하면 localStorage에 기억해 그 브라우저에서는 다시 묻지 않는다.
 *
 * 조회에는 앱 ID만 실어 보낸다. 페이지 주소(#PIN · #가계부코드 포함)는 보내지 않는다.
 * 공개를 확인한 뒤에는 RELEASED를 true로 바꿔 조회를 끄면 된다.
 */
(function () {
    var APP_ID = '6829112661';
    var APP_STORE_URL = 'https://apps.apple.com/app/id' + APP_ID;
    var RELEASED = false;
    var STORAGE_KEY = 'pockee_ios_live';

    var PENDING_TEXT = {
        en: 'iOS app in review',
        ko: 'iOS 출시 심사 중',
        ja: 'iOS版は審査中',
        'zh-cn': 'iOS 版审核中',
        'zh-tw': 'iOS 版審核中',
        vi: 'Bản iOS đang được duyệt',
        ms: 'Versi iOS sedang disemak',
        hi: 'iOS ऐप समीक्षा में है',
        id: 'Versi iOS sedang ditinjau',
        pt: 'App para iOS em análise'
    };

    function readStored() {
        try {
            return window.localStorage.getItem(STORAGE_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    var live = RELEASED || readStored();
    var listeners = [];

    function markLive() {
        if (live) return;
        live = true;
        try {
            window.localStorage.setItem(STORAGE_KEY, '1');
        } catch (e) {
            // 저장이 막혀도 이번 페이지에서는 공개 상태로 보인다.
        }
        for (var i = 0; i < listeners.length; i++) {
            try { listeners[i](); } catch (e) { /* 한 페이지 콜백 오류가 다른 콜백을 막지 않게 한다. */ }
        }
        listeners = [];
    }

    if (!live && typeof window.fetch === 'function') {
        window.fetch('https://itunes.apple.com/lookup?id=' + APP_ID + '&country=kr', {
            credentials: 'omit',
            referrerPolicy: 'no-referrer'
        })
            .then(function (res) { return res.ok ? res.json() : null; })
            .then(function (data) {
                if (data && data.resultCount > 0) markLive();
            })
            .catch(function () {
                // 조회 실패 시 심사 중 표시를 유지한다.
            });
    }

    /**
     * App Store 링크 하나를 현재 상태로 맞춘다.
     * 공개 전: href를 지우고 누를 수 없게 한 뒤 심사 중 문구를 넣는다.
     * 공개 후: App Store 주소를 걸고, liveText가 있으면 원래 문구로 되돌린다.
     */
    function apply(link, lang, liveText) {
        if (live) {
            link.setAttribute('href', APP_STORE_URL);
            link.removeAttribute('aria-disabled');
            link.classList.remove('ios-pending');
            if (liveText) link.textContent = liveText;
        } else {
            link.removeAttribute('href');
            link.setAttribute('aria-disabled', 'true');
            link.classList.add('ios-pending');
            link.textContent = PENDING_TEXT[lang] || PENDING_TEXT.en;
        }
    }

    window.PockeeIos = {
        APP_STORE_URL: APP_STORE_URL,
        isLive: function () { return live; },
        apply: apply,
        // 공개가 확인되면 한 번 부른다. 이미 공개 상태면 부르지 않는다(처음 렌더가 이미 공개 상태로 그렸으므로).
        onLive: function (fn) {
            if (!live) listeners.push(fn);
        }
    };
})();
