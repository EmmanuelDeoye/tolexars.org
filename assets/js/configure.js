// Firebase Configuration for Tolexars Foundation
const firebaseConfig = {
    apiKey: "AIzaSyCW-ALNP0ZsUQocness1gvB-lsfvgfXGGk",
    authDomain: "tolexars-foundation.firebaseapp.com",
    databaseURL: "https://tolexars-foundation-default-rtdb.firebaseio.com",
    projectId: "tolexars-foundation",
    storageBucket: "tolexars-foundation.firebasestorage.app",
    messagingSenderId: "827105409630",
    appId: "1:827105409630:web:21f070d131cd55b07f12cf",
    measurementId: "G-3K2HJ0RLYH"
};
window.TLX_CONFIG = firebaseConfig;

// Testing on this computer only: open a page on localhost with ?emulator=1 to use the Firebase
// emulators instead of the live database (?emulator=0 switches back). It does nothing on the real site.
window.TLX_EMULATOR = (function () {
    if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return false;
    try {
        const p = new URLSearchParams(location.search).get('emulator');
        if (p === '1') sessionStorage.setItem('tlx-emu', '1');
        if (p === '0') sessionStorage.removeItem('tlx-emu');
        return sessionStorage.getItem('tlx-emu') === '1';
    } catch (e) { return false; }
})();

// Pages that load the Firebase SDK get it initialised here (the blog and team pages read without it).
if (typeof firebase !== 'undefined') {
    // Check if Firebase is already initialized (prevents duplicate initialization)
    if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(firebaseConfig);
    if (window.TLX_EMULATOR) {
        firebase.database().useEmulator('127.0.0.1', 9000);
        if (firebase.auth) firebase.auth().useEmulator('http://127.0.0.1:9099', { disableWarnings: true });
    }
}
