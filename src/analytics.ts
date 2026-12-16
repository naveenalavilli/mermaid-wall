type EventParameters = Record<string, string | number | boolean>

const ANALYTICS_ENABLED = import.meta.env.VITE_ANALYTICS_ENABLED !== 'false'
let eventLogger: ((name: string, parameters?: EventParameters) => void) | undefined

export async function initializeAnalytics(): Promise<void> {
  if (!ANALYTICS_ENABLED || !window.isSecureContext) return
  try {
    const [{ initializeApp }, analyticsModule] = await Promise.all([import('firebase/app'), import('firebase/analytics')])
    if (!await analyticsModule.isSupported()) return
    analyticsModule.setConsent({ ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' })
    const app = initializeApp({ projectId: 'a2techify-labs', appId: '1:375871667435:web:ef4c8664a31910dfe7d2ae', storageBucket: 'a2techify-labs.firebasestorage.app', apiKey: 'AIzaSyCd3xEjXqUOxkNNFN9jJp_JfZY1zJLpl2c', authDomain: 'a2techify-labs.firebaseapp.com', messagingSenderId: '375871667435', measurementId: 'G-4PT70EYGBZ' })
    const analytics = analyticsModule.getAnalytics(app)
    eventLogger = (name, parameters) => analyticsModule.logEvent(analytics, name, parameters)
    eventLogger('page_view', { page_title: 'Mermaid Wall' })
  } catch {
    // Analytics must never stop the editor from working.
  }
}

export function track(name: string, parameters?: EventParameters): void {
  eventLogger?.(name, parameters)
}
