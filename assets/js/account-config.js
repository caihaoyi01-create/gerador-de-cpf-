// Account bridge switches. Overwritten at build time by ops/build-pages.sh from
// CPF_APP_ORIGIN / CPF_ACCOUNT_ENABLED / CPF_PRESETS_ENABLED (Pages env vars).
// Both features default to OFF: the page then makes no request to the app.
window.CPF_ACCOUNT_CONFIG=Object.freeze({appOrigin:"https://app.geradordecpf.app",accountEnabled:false,presetsEnabled:false});
