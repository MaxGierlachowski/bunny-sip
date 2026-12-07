package app.bunnysip.wear

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.dp

// Colours from PLAN section 3 (dark), on the watch's black background.
val Water = Color(0xFF6EC1FF)
val WaterDeep = Color(0xFF3F95E8)
val Pink = Color(0xFFFF9DBB)
val Ink = Color(0xFF3B2F3A)
val Fur = Color(0xFFF6EEF2)
val Muted = Color(0xFFA89BA6)
val Card = Color(0xFF221E2C)
val Carrot = Color(0xFFFFB066)
val Mint = Color(0xFF6FDCA1)

/** The hero: the bunny sits next to a glass whose water level is today's progress (like the phone's Today scene). */
@Composable
fun BunnyScene(progress: Float, mood: Mood, modifier: Modifier = Modifier) {
    val level by animateFloatAsState(progress, spring(dampingRatio = 0.7f, stiffness = 170f), label = "water")
    Canvas(modifier) {
        val bunnyWidth = size.width * 0.56f
        drawBunny(mood, Rect(0f, 0f, bunnyWidth, size.height))
        drawGlass(level, Rect(bunnyWidth + size.width * 0.04f, size.height * 0.18f, size.width, size.height))
    }
}

private fun DrawScope.drawGlass(level: Float, box: Rect) {
    val inset = box.width * 0.12f
    val glass = Path().apply {
        moveTo(box.left, box.top)
        lineTo(box.right, box.top)
        lineTo(box.right - inset, box.bottom)
        lineTo(box.left + inset, box.bottom)
        close()
    }
    drawPath(glass, Color.White.copy(alpha = 0.08f))
    if (level > 0f) clipPath(glass) {
        val surface = box.bottom - box.height * level.coerceIn(0f, 1f) * 0.92f
        val wave = box.height * 0.04f
        val water = Path().apply {
            moveTo(box.left, surface)
            quadraticTo(box.left + box.width * 0.25f, surface - wave, box.center.x, surface)
            quadraticTo(box.left + box.width * 0.75f, surface + wave, box.right, surface)
            lineTo(box.right, box.bottom)
            lineTo(box.left, box.bottom)
            close()
        }
        drawPath(water, Brush.verticalGradient(listOf(Water, WaterDeep), startY = surface, endY = box.bottom))
        val bubble = box.width * 0.05f
        if (box.bottom - surface > bubble * 6) {
            drawCircle(Color.White.copy(alpha = 0.45f), bubble, Offset(box.center.x + bubble * 2, box.bottom - bubble * 3))
            drawCircle(Color.White.copy(alpha = 0.3f), bubble * 0.7f, Offset(box.center.x - bubble, box.bottom - bubble * 6))
        }
    }
    val stroke = 2.dp.toPx()
    drawPath(glass, Color.White.copy(alpha = 0.6f), style = Stroke(stroke))
    // Glass reflection along the left wall.
    drawLine(
        Color.White.copy(alpha = 0.35f),
        Offset(box.left + inset * 0.6f, box.top + box.height * 0.12f),
        Offset(box.left + inset * 1.1f, box.bottom - box.height * 0.2f),
        strokeWidth = stroke * 1.5f,
        cap = StrokeCap.Round,
    )
}

private fun DrawScope.drawBunny(mood: Mood, box: Rect) {
    val r = minOf(box.width, box.height) * 0.34f
    val c = Offset(box.center.x, box.bottom - r * 1.02f)
    val line = Stroke(r * 0.09f, cap = StrokeCap.Round)

    // Ears: up and perky, drooping when sleepy.
    val earTilt = if (mood == Mood.Sleepy) 38f else 14f
    for (side in listOf(-1f, 1f)) {
        val base = Offset(c.x + side * r * 0.42f, c.y - r * 0.7f)
        rotate(side * earTilt, pivot = base) {
            val ear = Size(r * 0.55f, r * 1.35f)
            drawOval(Fur, Offset(base.x - ear.width / 2, base.y - ear.height), ear)
            val inner = Size(ear.width * 0.5f, ear.height * 0.72f)
            drawOval(Pink, Offset(base.x - inner.width / 2, base.y - ear.height * 0.85f), inner)
        }
    }
    drawCircle(Fur, r, c)

    // Blush and nose.
    for (side in listOf(-1f, 1f)) {
        drawOval(Pink.copy(alpha = 0.7f), Offset(c.x + side * r * 0.62f - r * 0.16f, c.y + r * 0.18f), Size(r * 0.32f, r * 0.18f))
    }
    drawOval(Pink, Offset(c.x - r * 0.09f, c.y + r * 0.08f), Size(r * 0.18f, r * 0.12f))

    // Eyes.
    val eyeY = c.y - r * 0.08f
    for (side in listOf(-1f, 1f)) {
        val eye = Offset(c.x + side * r * 0.38f, eyeY)
        val e = r * 0.13f
        when (mood) {
            Mood.Sleepy -> drawArc(Ink, 0f, 180f, false, Offset(eye.x - e, eye.y - e), Size(e * 2, e * 2), style = line)
            Mood.Celebrating -> drawArc(Ink, 200f, 140f, false, Offset(eye.x - e, eye.y - e * 0.4f), Size(e * 2, e * 2), style = line)
            else -> drawCircle(Ink, e, eye)
        }
    }

    // Mouth.
    val mouth = Offset(c.x, c.y + r * 0.32f)
    when (mood) {
        Mood.Sleepy -> drawLine(Ink, mouth.copy(x = mouth.x - r * 0.08f), mouth.copy(x = mouth.x + r * 0.08f), line.width, StrokeCap.Round)
        Mood.Thirsty -> drawCircle(Ink, r * 0.07f, mouth, style = Stroke(line.width * 0.8f))
        Mood.Happy, Mood.Celebrating -> {
            val w = if (mood == Mood.Celebrating) r * 0.34f else r * 0.24f
            drawArc(Ink, 20f, 140f, false, Offset(mouth.x - w / 2, mouth.y - w * 0.7f), Size(w, w), style = line)
        }
    }

    // Little extras that carry the mood without colour alone: a droplet when thirsty, sparkles when celebrating.
    when (mood) {
        Mood.Thirsty -> drawDrop(Offset(c.x + r * 1.05f, c.y - r * 0.55f), r * 0.22f)
        Mood.Celebrating -> {
            drawSparkle(Offset(c.x - r * 1.05f, c.y - r * 0.9f), r * 0.2f, Carrot)
            drawSparkle(Offset(c.x + r * 1.1f, c.y - r * 0.4f), r * 0.16f, Mint)
        }
        else -> Unit
    }
}

private fun DrawScope.drawDrop(tip: Offset, radius: Float) {
    val drop = Path().apply {
        moveTo(tip.x, tip.y)
        quadraticTo(tip.x + radius, tip.y + radius * 1.2f, tip.x, tip.y + radius * 2f)
        quadraticTo(tip.x - radius, tip.y + radius * 1.2f, tip.x, tip.y)
        close()
    }
    drawPath(drop, Water)
}

private fun DrawScope.drawSparkle(center: Offset, radius: Float, color: Color) {
    val width = radius * 0.35f
    drawLine(color, center.copy(y = center.y - radius), center.copy(y = center.y + radius), width, StrokeCap.Round)
    drawLine(color, center.copy(x = center.x - radius), center.copy(x = center.x + radius), width, StrokeCap.Round)
}
