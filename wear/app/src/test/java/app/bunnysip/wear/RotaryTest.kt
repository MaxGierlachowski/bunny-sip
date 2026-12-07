package app.bunnysip.wear

import org.junit.Assert.assertEquals
import org.junit.Test

class RotaryTest {
    @Test
    fun `crown accumulates pixels into 50 ml steps`() {
        val stepper = RotaryStepper(lowRes = false, pxPerStep = 40f)
        var amount = 250
        amount = stepper.onRotate(amount, 25f)
        assertEquals(250, amount)
        amount = stepper.onRotate(amount, 25f) // 50 px in total: one step, 10 px left over
        assertEquals(300, amount)
        amount = stepper.onRotate(amount, 70f) // 80 px: two steps
        assertEquals(400, amount)
        amount = stepper.onRotate(amount, -120f) // back three steps
        assertEquals(250, amount)
    }

    @Test
    fun `bezel moves one step per detent`() {
        val stepper = RotaryStepper(lowRes = true)
        assertEquals(300, stepper.onRotate(250, 96f))
        assertEquals(200, stepper.onRotate(250, -3f))
        assertEquals(250, stepper.onRotate(250, 0f))
    }

    @Test
    fun `amount stays between 50 and 1000 ml`() {
        val stepper = RotaryStepper(lowRes = false, pxPerStep = 10f)
        assertEquals(50, stepper.onRotate(100, -500f))
        // The overshoot is dropped, so turning back responds right away.
        assertEquals(100, stepper.onRotate(50, 10f))
        assertEquals(1000, stepper.onRotate(950, 500f))
    }
}
