import { Platform } from 'react-native'

export const PRIVACY_URL = 'https://maxgierlachowski.github.io/bunny-sip/privacy.html'
/** Apple's standard licence agreement until the site has its own terms page. */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=app.bunnysip'
export const storeName = Platform.OS === 'ios' ? 'App Store' : 'Google Play'
