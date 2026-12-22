package io.github.yuuarr.arrthistic

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.Settings
import android.view.View
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  // Ditanya sekali per buka aplikasi supaya tidak berulang bila pemilik menolak.
  private var sudahTanya = false

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    // Android 15+ selalu menggambar di bawah status bar, navigation bar, dan poni kamera.
    // Beri jarak sebesar bar itu (dan keyboard) supaya tombol tidak tertutup, juga saat HP diputar.
    val akar = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(akar) { v, insets ->
      val b = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime(),
      )
      v.setPadding(b.left, b.top, b.right, b.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  // Ukuran huruf sistem (mis. Samsung "Ukuran font" besar) tidak ikut memperbesar teks aplikasi,
  // karena tata letak editor dihitung untuk ukuran normal.
  override fun onWebViewCreate(webView: WebView) {
    webView.settings.textZoom = 100
    // Cubit tidak memperbesar seluruh halaman; zoom timeline dan pratinjau ditangani aplikasi.
    webView.settings.setSupportZoom(false)
    webView.settings.builtInZoomControls = false
    webView.settings.displayZoomControls = false
  }

  override fun onResume() {
    super.onResume()
    if (sudahTanya) return
    sudahTanya = true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      if (!Environment.isExternalStorageManager()) {
        try {
          startActivity(Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:$packageName")))
        } catch (e: Exception) {
          startActivity(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
        }
      }
    } else {
      ActivityCompat.requestPermissions(
        this,
        arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE),
        1,
      )
    }
  }
}
