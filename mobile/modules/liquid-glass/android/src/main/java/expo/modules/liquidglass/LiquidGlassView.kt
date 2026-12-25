package expo.modules.liquidglass

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.max
import kotlin.math.min

/**
 * A pane of glass over a GlassBackdropView that sits beside it (or beside
 * one of its parents). See GlassLevel for the three ways it is drawn.
 */
class LiquidGlassView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var radius = 0f
    set(value) = update(field != value) { field = value }
  var blur = 5f
    set(value) = update(field != value) { field = value }
  var tint = Color.argb(90, 255, 255, 255)
    set(value) = update(field != value) { field = value }
  var solidTint = Color.argb(240, 245, 245, 247)
    set(value) = update(field != value) { field = value }
  var dark = false
    set(value) = update(field != value) { field = value }

  private val density = resources.displayMetrics.density
  private val node: RenderNode? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) RenderNode("liquid-glass") else null
  private var backdrop: GlassBackdropView? = null
  private var effect: Any? = null
  private var effectKey = ""

  private val here = IntArray(2)
  private val there = IntArray(2)
  private var shiftX = Int.MIN_VALUE
  private var shiftY = Int.MIN_VALUE

  private val bounds = RectF()
  private val outline = Path()
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private val rim = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }

  // The page behind can move without this view being told (a screen sliding
  // in, a sheet being dragged).
  private val beforeDraw = ViewTreeObserver.OnPreDrawListener {
    if (GlassLevel.current != GlassLevel.SOLID && isShown && locate()) invalidate()
    true
  }

  init {
    clipChildren = false
  }

  private inline fun update(changed: Boolean, set: () -> Unit) {
    set()
    if (changed) invalidate()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnPreDrawListener(beforeDraw)
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnPreDrawListener(beforeDraw)
    backdrop = null
    node?.discardDisplayList()
    super.onDetachedFromWindow()
  }

  /**
   * The page seen behind this glass: the topmost one that is on screen, in
   * the nearest group that has one. Glass that is itself part of a page only
   * looks inside that page, so two pages can never draw each other.
   */
  private fun findBackdrop(): GlassBackdropView? {
    var child: View = this
    var group = parent as? ViewGroup

    while (group != null) {
      for (index in group.childCount - 1 downTo 0) {
        val sibling = group.getChildAt(index)
        if (sibling !== child) search(sibling, DEPTH)?.let { return it }
      }

      if (group is GlassBackdropView) return null
      child = group
      group = group.parent as? ViewGroup
    }

    return null
  }

  private fun search(view: View, depth: Int): GlassBackdropView? {
    if (view.visibility != View.VISIBLE || view.width == 0) return null
    if (view is GlassBackdropView) return view
    if (view !is ViewGroup || depth == 0) return null

    for (index in view.childCount - 1 downTo 0) {
      search(view.getChildAt(index), depth - 1)?.let { return it }
    }

    return null
  }

  /** Looks again once the page is gone: another screen came in front. */
  private fun page(): GlassBackdropView? {
    val known = backdrop
    if (known != null && known.isAttachedToWindow && known.isShown) return known
    backdrop = findBackdrop()
    shiftX = Int.MIN_VALUE
    return backdrop
  }

  /** Where the page lies as seen from here; true when that changed. */
  private fun locate(): Boolean {
    val page = page() ?: return false
    getLocationInWindow(here)
    page.getLocationInWindow(there)
    val x = there[0] - here[0]
    val y = there[1] - here[1]
    if (x == shiftX && y == shiftY) return false
    shiftX = x
    shiftY = y
    return true
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (width > 0 && height > 0) {
      val saved = canvas.save()
      try {
        drawGlass(canvas)
      } catch (error: Exception) {
        GlassLevel.giveUp(error)
        canvas.restoreToCount(saved)
        canvas.save()
        fill.color = solidTint
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), fill)
      }
      canvas.restoreToCount(saved)
    }
    super.dispatchDraw(canvas)
  }

  private fun drawGlass(canvas: Canvas) {
    val corner = min(radius * density, min(width, height) / 2f)
    val page = page()
    val level = GlassLevel.current

    bounds.set(0f, 0f, width.toFloat(), height.toFloat())

    if (
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      level != GlassLevel.SOLID &&
      canvas.isHardwareAccelerated &&
      page != null && page.recorded
    ) {
      val lens = level == GlassLevel.LENS && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
      if (drawBackdrop(canvas, page, corner, lens)) return
    } else {
      fill.color = solidTint
      canvas.drawRoundRect(bounds, corner, corner, fill)
    }

    drawRim(canvas, corner)
  }

  /** True when the shader already drew the tint and the rim. */
  @RequiresApi(Build.VERSION_CODES.S)
  private fun drawBackdrop(canvas: Canvas, page: GlassBackdropView, corner: Float, lens: Boolean): Boolean {
    val node = node ?: return false
    val source = page.node ?: return false
    locate()

    // Room around the pane, so its edges blur and bend what is really there.
    val pad = ((blur * 2f + BEND) * density).toInt()
    node.setPosition(-pad, -pad, width + pad, height + pad)

    val recording = node.beginRecording()
    try {
      recording.translate((shiftX + pad).toFloat(), (shiftY + pad).toFloat())
      recording.drawRenderNode(source)
    } finally {
      node.endRecording()
    }

    val shaded = lens && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && useLens(node, corner, pad)
    if (!shaded) useBlur(node)

    if (shaded) {
      canvas.drawRenderNode(node)
      return true
    }

    outline.rewind()
    outline.addRoundRect(bounds, corner, corner, Path.Direction.CW)
    val saved = canvas.save()
    canvas.clipPath(outline)
    canvas.drawRenderNode(node)
    fill.color = tint
    canvas.drawRect(bounds, fill)
    canvas.restoreToCount(saved)
    return false
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun softened(): RenderEffect {
    val amount = max(blur * density, 1f)
    // Colours behind real glass stay lively; a plain blur turns them grey.
    val lively = ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(1.25f) })
    return RenderEffect.createColorFilterEffect(
      lively,
      RenderEffect.createBlurEffect(amount, amount, Shader.TileMode.CLAMP)
    )
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun useBlur(node: RenderNode) {
    val key = "blur-$blur-$dark"
    if (key != effectKey) {
      effect = softened()
      effectKey = key
    }
    node.setRenderEffect(effect as RenderEffect)
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun useLens(node: RenderNode, corner: Float, pad: Int): Boolean {
    if (lensRefused) return false
    val key = "lens-$width-$height-$corner-$blur-$tint-$dark"
    if (key != effectKey) {
      try {
        val shader = RuntimeShader(GlassShader.SOURCE)
        shader.setFloatUniform("size", width.toFloat(), height.toFloat())
        shader.setFloatUniform("pad", pad.toFloat())
        shader.setFloatUniform("corner", corner)
        shader.setFloatUniform("bevel", min(BEVEL * density, min(width, height) * 0.5f))
        shader.setFloatUniform("bend", BEND * density)
        shader.setFloatUniform("unit", density)
        shader.setFloatUniform("glow", if (dark) 0.55f else 1f)
        shader.setColorUniform("tint", tint)
        effect = RenderEffect.createChainEffect(
          RenderEffect.createRuntimeShaderEffect(shader, "content"),
          softened()
        )
        effectKey = key
      } catch (error: RuntimeException) {
        // A graphics driver that refuses the shader still gets the blur.
        Log.w("LiquidGlass", "Lens not available", error)
        lensRefused = true
        return false
      }
    }
    node.setRenderEffect(effect as RenderEffect)
    return true
  }

  /** Light caught by the edge, brightest at the top left. */
  private fun drawRim(canvas: Canvas, corner: Float) {
    val line = density
    val strength = if (dark) 0.42f else 0.95f
    fun white(alpha: Float) = Color.argb((alpha * strength * 255).toInt(), 255, 255, 255)

    rim.strokeWidth = line
    rim.shader = LinearGradient(
      0f, 0f, width.toFloat(), height.toFloat(),
      intArrayOf(white(1f), white(0.25f), white(0.12f), white(0.6f)),
      floatArrayOf(0f, 0.35f, 0.7f, 1f),
      Shader.TileMode.CLAMP
    )
    bounds.inset(line / 2, line / 2)
    canvas.drawRoundRect(bounds, corner - line / 2, corner - line / 2, rim)
  }

  private companion object {
    /** Do not try the shader again on every frame. */
    @Volatile
    var lensRefused = false

    const val DEPTH = 24 // how deep a page may sit in a navigator
    const val BEVEL = 32f // width of the curved rim, dp
    const val BEND = 22f // how far the rim looks inwards, dp
  }
}
