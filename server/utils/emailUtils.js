const disposableDomains = new Set([
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'tempmail.com',
  'temp-mail.org',
  'trashmail.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'fakeinbox.com',
  'throwawaymail.com',
  'mailcatch.com',
  'tempail.com',
  'mytemp.email',
  'emailondeck.com',
  'getairmail.com',
  'mohmal.com',
  'mintemail.com',
  'discard.email',
  'spamgourmet.com',
  'mailnesia.com',
  'crazymailing.com',
  'burnermail.io',
  'throwaway.email',
  'disposablemail.com',
  'mail-temporaire.fr',
  'guerrillamailblock.com',
  'emailfake.com',
]);

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isValidEmail(email) {
  return typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isDisposableEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  const atIndex = normalizedEmail.lastIndexOf('@');
  if (atIndex < 0) {
    return false;
  }

  const domain = normalizedEmail.slice(atIndex + 1);
  return [...disposableDomains].some(
    (disposableDomain) => domain === disposableDomain || domain.endsWith(`.${disposableDomain}`),
  );
}
