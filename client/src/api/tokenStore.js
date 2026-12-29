/**
 * Holds the short-lived JWT access token strictly in JS memory.
 * Never persisted to localStorage or sessionStorage.
 */
let accessToken = null;
let authFailureListener = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token || null;
}

export function clearAccessToken() {
  accessToken = null;
}

export function onAuthFailure(listener) {
  authFailureListener = listener;
  return () => {
    if (authFailureListener === listener) {
      authFailureListener = null;
    }
  };
}

export function emitAuthFailure() {
  clearAccessToken();
  if (typeof authFailureListener === 'function') {
    authFailureListener();
  }
}
