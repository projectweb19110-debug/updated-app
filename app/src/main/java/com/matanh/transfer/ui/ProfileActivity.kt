package com.matanh.transfer.ui

import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.Toolbar
import com.matanh.transfer.R
import com.matanh.transfer.util.ProfileStore
import org.json.JSONArray
import org.json.JSONObject

/**
 * Edit the website profile from the phone. Everything saved here is served by the
 * built-in web server at /api/profile, so the web page updates by itself.
 */
class ProfileActivity : AppCompatActivity() {

    private lateinit var ivPhoto: ImageView
    private lateinit var etName: EditText
    private lateinit var etBio: EditText
    private lateinit var etQuote: EditText
    private lateinit var contactsBox: LinearLayout
    private lateinit var sectionsBox: LinearLayout

    // key (used by the web page) to label (shown in the app)
    private val contactTypes = listOf(
        "phone" to "Phone",
        "whatsapp" to "WhatsApp",
        "email" to "Email",
        "instagram" to "Instagram",
        "github" to "GitHub",
        "linkedin" to "LinkedIn",
        "telegram" to "Telegram",
        "youtube" to "YouTube",
        "website" to "Website",
        "location" to "Location"
    )

    private val pickPhoto =
        registerForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
            if (uri != null) {
                if (ProfileStore.savePhoto(this, uri)) {
                    refreshPhoto()
                    Toast.makeText(this, R.string.profile_photo_updated, Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this, R.string.profile_photo_failed, Toast.LENGTH_SHORT).show()
                }
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_profile)

        val toolbar: Toolbar = findViewById(R.id.toolbar)
        setSupportActionBar(toolbar)
        supportActionBar?.setDisplayHomeAsUpEnabled(true)
        supportActionBar?.title = getString(R.string.profile_title)

        ivPhoto = findViewById(R.id.ivProfilePhoto)
        etName = findViewById(R.id.etName)
        etBio = findViewById(R.id.etBio)
        etQuote = findViewById(R.id.etQuote)
        contactsBox = findViewById(R.id.contactsContainer)
        sectionsBox = findViewById(R.id.sectionsContainer)

        findViewById<Button>(R.id.btnChangePhoto).setOnClickListener { pickPhoto.launch("image/*") }
        findViewById<Button>(R.id.btnRemovePhoto).setOnClickListener {
            ProfileStore.deletePhoto(this)
            refreshPhoto()
        }
        findViewById<Button>(R.id.btnAddContact).setOnClickListener { addContactRow("phone", "") }
        findViewById<Button>(R.id.btnAddSection).setOnClickListener { addSectionRow("", "") }
        findViewById<Button>(R.id.btnSaveProfile).setOnClickListener { saveProfile() }

        val profile = ProfileStore.load(this)
        etName.setText(profile.optString("name"))
        etBio.setText(profile.optString("bio"))
        etQuote.setText(profile.optString("quote"))

        val contacts = profile.optJSONArray("contacts") ?: JSONArray()
        for (i in 0 until contacts.length()) {
            val c = contacts.optJSONObject(i) ?: continue
            addContactRow(c.optString("type"), c.optString("value"))
        }
        val sections = profile.optJSONArray("sections") ?: JSONArray()
        for (i in 0 until sections.length()) {
            val s = sections.optJSONObject(i) ?: continue
            addSectionRow(s.optString("title"), s.optString("body"))
        }
        refreshPhoto()
    }

    override fun onSupportNavigateUp(): Boolean {
        finish()
        return true
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun refreshPhoto() {
        val f = ProfileStore.photoFile(this)
        if (f.exists()) {
            val bmp = BitmapFactory.decodeFile(f.absolutePath)
            if (bmp != null) {
                ivPhoto.setImageBitmap(bmp)
                return
            }
        }
        ivPhoto.setImageResource(R.drawable.ic_file_generic)
        ivPhoto.setPadding(dp(30), dp(30), dp(30), dp(30))
    }

    /** Row = [type spinner] [value] [x] */
    private fun addContactRow(type: String, value: String) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dp(8) }
        }
        val spinner = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@ProfileActivity,
                android.R.layout.simple_spinner_dropdown_item,
                contactTypes.map { it.second }
            )
            val idx = contactTypes.indexOfFirst { it.first == type }
            setSelection(if (idx >= 0) idx else 0)
            layoutParams = LinearLayout.LayoutParams(dp(130), ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val input = EditText(this).apply {
            setText(value)
            hint = getString(R.string.profile_contact_value_hint)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            setSingleLine(true)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val remove = TextView(this).apply {
            text = "✕"
            textSize = 18f
            setPadding(dp(12), dp(8), dp(12), dp(8))
            setOnClickListener { contactsBox.removeView(row) }
        }
        row.addView(spinner)
        row.addView(input)
        row.addView(remove)
        contactsBox.addView(row)
    }

    /** Card = [title] [text] [Remove] */
    private fun addSectionRow(title: String, body: String) {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_file_item)
            setPadding(dp(14), dp(10), dp(14), dp(10))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dp(10) }
        }
        val etTitle = EditText(this).apply {
            setText(title)
            hint = getString(R.string.profile_section_title_hint)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            setSingleLine(true)
        }
        val etBody = EditText(this).apply {
            setText(body)
            hint = getString(R.string.profile_section_body_hint)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                    InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            minLines = 3
            gravity = Gravity.TOP
        }
        val remove = Button(this).apply {
            text = getString(R.string.profile_remove_section)
            setOnClickListener { sectionsBox.removeView(card) }
        }
        card.addView(etTitle)
        card.addView(etBody)
        card.addView(remove)
        sectionsBox.addView(card)
    }

    private fun saveProfile() {
        val contacts = JSONArray()
        for (i in 0 until contactsBox.childCount) {
            val row = contactsBox.getChildAt(i) as? LinearLayout ?: continue
            val spinner = row.getChildAt(0) as? Spinner ?: continue
            val input = row.getChildAt(1) as? EditText ?: continue
            val value = input.text.toString().trim()
            if (value.isEmpty()) continue
            contacts.put(
                JSONObject()
                    .put("type", contactTypes[spinner.selectedItemPosition].first)
                    .put("value", value)
            )
        }
        val sections = JSONArray()
        for (i in 0 until sectionsBox.childCount) {
            val card = sectionsBox.getChildAt(i) as? LinearLayout ?: continue
            val title = (card.getChildAt(0) as? EditText)?.text?.toString()?.trim().orEmpty()
            val body = (card.getChildAt(1) as? EditText)?.text?.toString()?.trim().orEmpty()
            if (title.isEmpty() && body.isEmpty()) continue
            sections.put(JSONObject().put("title", title).put("body", body))
        }
        val profile = JSONObject()
            .put("name", etName.text.toString().trim().ifEmpty { ProfileStore.DEFAULT_NAME })
            .put("bio", etBio.text.toString().trim())
            .put("quote", etQuote.text.toString().trim())
            .put("contacts", contacts)
            .put("sections", sections)
        ProfileStore.save(this, profile)
        Toast.makeText(this, R.string.profile_saved, Toast.LENGTH_SHORT).show()
        finish()
    }
}
