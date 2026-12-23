import { Redirect } from 'expo-router'
import { ShopScreen } from '@/features/plus/shop-screen'
import { PURCHASES } from '@/lib/flags'

/** Old links and widgets land on Today while purchases are off. */
export default PURCHASES ? ShopScreen : () => <Redirect href="/" />
