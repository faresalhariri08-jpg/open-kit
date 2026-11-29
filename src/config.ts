function https(candidate: string | undefined) {
  try {
    const url = new URL(candidate || '')
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch {
    return ''
  }
}

function email(candidate: string | undefined) {
  return candidate && /^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(candidate) ? candidate : ''
}

export const config = {
  contactEmail: email(import.meta.env.VITE_CONTACT_EMAIL || 'faresalhariri08@gmail.com'),
  supportUrl: https(import.meta.env.VITE_SUPPORT_URL),
  affiliate: { url: https(import.meta.env.VITE_AFFILIATE_URL), name: (import.meta.env.VITE_AFFILIATE_NAME || '').trim() },
  sponsor: { url: https(import.meta.env.VITE_SPONSOR_URL), name: (import.meta.env.VITE_SPONSOR_NAME || '').trim() },
  ad: { url: https(import.meta.env.VITE_AD_URL), name: (import.meta.env.VITE_AD_NAME || '').trim() },
}
