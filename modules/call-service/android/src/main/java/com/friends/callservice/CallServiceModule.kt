package com.friends.callservice

import android.content.Context
import android.content.Intent
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import io.github.expo.modules.v2.ExpoModule
import io.github.expo.modules.v2.JS
import io.github.expo.modules.v2.Module
import io.github.expo.modules.v2.react.androidContext

@ExpoModule("CallService")
class CallServiceModule : Module() {
  /** Start (or update) the foreground service. Returns false if Android refused it. */
  @JS
  fun start(title: String, text: String): Boolean {
    val intent = Intent(androidContext, CallService::class.java)
      .putExtra(CallService.EXTRA_TITLE, title)
      .putExtra(CallService.EXTRA_TEXT, text)
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) androidContext.startForegroundService(intent)
      else androidContext.startService(intent)
      true
    } catch (e: Exception) {
      false
    }
  }

  /** Call audio through the loudspeaker (on) or back to normal (off). A connected headset or Bluetooth
   *  device always wins: then the sound stays there. Returns true if the loudspeaker is in use. */
  @JS
  fun setSpeaker(on: Boolean): Boolean {
    val am = androidContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    return try {
      if (!on) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) am.clearCommunicationDevice()
        @Suppress("DEPRECATION")
        am.isSpeakerphoneOn = false
        am.mode = AudioManager.MODE_NORMAL
        return false
      }
      am.mode = AudioManager.MODE_IN_COMMUNICATION
      val outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
      val headsetTypes = mutableSetOf(
        AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
        AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, AudioDeviceInfo.TYPE_USB_HEADSET,
      )
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) headsetTypes.add(AudioDeviceInfo.TYPE_BLE_HEADSET)
      if (outputs.any { it.type in headsetTypes }) return false
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val speaker = am.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
        if (speaker != null && am.setCommunicationDevice(speaker)) return true
      }
      @Suppress("DEPRECATION")
      am.isSpeakerphoneOn = true
      true
    } catch (e: Exception) {
      false
    }
  }

  @JS
  fun stop() {
    androidContext.stopService(Intent(androidContext, CallService::class.java))
  }
}
