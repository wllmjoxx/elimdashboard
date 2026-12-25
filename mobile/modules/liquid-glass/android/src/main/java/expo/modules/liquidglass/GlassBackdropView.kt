package expo.modules.liquidglass

import android.content.Context
import android.graphics.Canvas
import android.graphics.RenderNode
import android.os.Build
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * Holds the page that lies behind the glass. Its drawing is recorded once in
 * a RenderNode; the glass draws that same node again, so nothing is copied
 * to a bitmap and scrolling shows through without extra work on the CPU.
 */
class GlassBackdropView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  internal val node: RenderNode? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) RenderNode("glass-backdrop") else null

  internal var recorded = false
    private set

  override fun dispatchDraw(canvas: Canvas) {
    val node = node

    if (node == null || GlassLevel.current == GlassLevel.SOLID || !canvas.isHardwareAccelerated || width == 0 || height == 0) {
      recorded = false
      super.dispatchDraw(canvas)
      return
    }

    node.setPosition(0, 0, width, height)
    val recording = node.beginRecording()

    try {
      super.dispatchDraw(recording)
    } finally {
      node.endRecording()
    }

    recorded = true
    canvas.drawRenderNode(node)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    recorded = false
    node?.discardDisplayList()
  }
}
