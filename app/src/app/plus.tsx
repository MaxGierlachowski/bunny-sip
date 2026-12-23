import { Redirect } from 'expo-router'
import { PlusScreen } from '@/features/plus/plus-screen'
import { PURCHASES } from '@/lib/flags'

/** Old links and widgets land on Today while purchases are off. */
export default PURCHASES ? PlusScreen : () => <Redirect href="/" />
