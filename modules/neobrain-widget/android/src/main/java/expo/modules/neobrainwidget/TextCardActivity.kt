package expo.modules.neobrainwidget

import android.app.Activity
import android.content.SharedPreferences
import android.os.Build
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.EditText
import android.widget.TextView

/**
 * Carte texte par-dessus l'accueil (un widget Android ne peut pas contenir de champ de texte).
 * Annuler garde le brouillon ; seul Envoyer envoie. Micro et caméra gardent le texte.
 */
class TextCardActivity : Activity(), SharedPreferences.OnSharedPreferenceChangeListener {
  private lateinit var input: EditText
  private lateinit var send: TextView
  private lateinit var error: TextView
  private var finished = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.nb_text_card)
    window.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT)
    window.setGravity(Gravity.BOTTOM)
    window.setDimAmount(0.55f)
    setFinishOnTouchOutside(true)

    input = findViewById(R.id.nb_input)
    send = findViewById(R.id.nb_card_send)
    error = findViewById(R.id.nb_card_error)

    if (WidgetStore.textResult(this) != "sending") WidgetStore.setTextResult(this, null)
    input.setText(WidgetStore.draft(this))
    input.setSelection(input.text.length)
    input.requestFocus()
    input.addTextChangedListener(object : TextWatcher {
      override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
      override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
      override fun afterTextChanged(s: Editable?) = updateButton()
    })

    findViewById<View>(R.id.nb_cancel).setOnClickListener { close() }
    send.setOnClickListener { doSend() }
    findViewById<View>(R.id.nb_card_mic).setOnClickListener {
      // Le texte reste en brouillon, le vocal démarre dans le widget.
      saveDraft()
      val i = android.content.Intent(this, VoiceService::class.java).setAction(VoiceService.ACTION_RECORD)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(i) else startService(i)
      finishCard()
    }
    findViewById<View>(R.id.nb_card_cam).setOnClickListener {
      // Le texte devient la note des photos.
      val note = input.text.toString().trim()
      WidgetStore.setDraft(this, "")
      startActivity(WidgetRenderer.photoIntent(this, note))
      finishCard()
    }
    render()
  }

  override fun onResume() {
    super.onResume()
    WidgetStore.prefsForListening(this).registerOnSharedPreferenceChangeListener(this)
    render()
  }

  override fun onPause() {
    WidgetStore.prefsForListening(this).unregisterOnSharedPreferenceChangeListener(this)
    if (!finished && WidgetStore.textResult(this) != "sending") saveDraft()
    super.onPause()
  }

  override fun onSharedPreferenceChanged(p: SharedPreferences?, key: String?) {
    if (key == "textResult") runOnUiThread { render() }
  }

  private fun doSend() {
    val text = input.text.toString().trim()
    if (text.isEmpty()) return
    saveDraft()
    val i = SendService.textIntent(this, text)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(i) else startService(i)
  }

  private fun render() {
    val r = WidgetStore.textResult(this)
    when {
      r == "sent" -> { WidgetStore.setTextResult(this, null); finishCard() }
      r == "sending" -> {
        input.isEnabled = false
        send.isEnabled = false
        send.text = "Envoi…"
        error.visibility = View.GONE
      }
      else -> {
        input.isEnabled = true
        send.text = if (r?.startsWith("failed:") == true) "Réessayer" else "Envoyer"
        error.visibility = if (r?.startsWith("failed:") == true) View.VISIBLE else View.GONE
        if (r?.startsWith("failed:") == true) error.text = "Pas envoyé · " + r.removePrefix("failed:")
        updateButton()
      }
    }
  }

  private fun updateButton() {
    if (WidgetStore.textResult(this) == "sending") return
    val on = input.text.toString().isNotBlank()
    send.isEnabled = on
    send.setBackgroundResource(if (on) R.drawable.nb_bg_pill_voice else R.drawable.nb_bg_pill_dim)
    send.setTextColor(getColor(if (on) R.color.nb_on_voice else R.color.nb_mute))
  }

  private fun saveDraft() {
    WidgetStore.setDraft(this, input.text.toString())
    WidgetStore.refresh(this)
  }

  private fun close() {
    if (WidgetStore.textResult(this) != "sending") saveDraft()
    finishCard()
  }

  private fun finishCard() {
    finished = true
    WidgetStore.refresh(this)
    finish()
  }
}
