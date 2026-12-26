package expo.modules.liquidglass

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.SoundPool

/**
 * The soft drop that comes with a message at the top. It is a notification
 * sound to the phone: its volume is the notification volume, and it stays
 * quiet on silent and vibrate (during a service). Music goes on under it.
 */
object DropSound {
  private const val VOLUME = 0.6f

  private var pool: SoundPool? = null
  private var sound = 0
  private var audio: AudioManager? = null

  fun prepare(context: Context) {
    release()
    val app = context.applicationContext
    val purpose = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val player = SoundPool.Builder().setMaxStreams(1).setAudioAttributes(purpose).build()
    audio = app.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    sound = player.load(app, R.raw.drop, 1)
    pool = player
  }

  fun play() {
    if (audio?.ringerMode != AudioManager.RINGER_MODE_NORMAL) return
    pool?.play(sound, VOLUME, VOLUME, 1, 0, 1f)
  }

  fun release() {
    pool?.release()
    pool = null
  }
}
