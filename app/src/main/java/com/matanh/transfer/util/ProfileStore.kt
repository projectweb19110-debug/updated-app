package com.matanh.transfer.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/**
 * Website profile (name, bio, quote, photo, contacts, extra sections).
 * It is stored on the phone and edited ONLY from the app (ProfileActivity).
 * The web page just reads it from /api/profile and /api/profile/photo.
 */
object ProfileStore {
    private const val PREFS = "profile_prefs"
    private const val KEY = "profile_json"
    private const val PHOTO_FILE = "profile_photo.jpg"

    const val DEFAULT_NAME = "Devanshu"
    const val DEFAULT_BIO =
        "Developer & creator. Yahan se apne phone aur laptop ke beech files bina cable ke bhejo — fast, private, aur bilkul free."
    const val DEFAULT_QUOTE = "Imagination is more important than knowledge."

    fun load(ctx: Context): JSONObject {
        val raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
        val j = try {
            if (raw != null) JSONObject(raw) else JSONObject()
        } catch (e: Exception) {
            JSONObject()
        }
        if (!j.has("name")) j.put("name", DEFAULT_NAME)
        if (!j.has("bio")) j.put("bio", DEFAULT_BIO)
        if (!j.has("quote")) j.put("quote", DEFAULT_QUOTE)
        if (!j.has("contacts")) j.put("contacts", JSONArray())
        if (!j.has("sections")) j.put("sections", JSONArray())
        return j
    }

    fun save(ctx: Context, profile: JSONObject) {
        profile.put("updated", System.currentTimeMillis())
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(KEY, profile.toString()).apply()
    }

    fun photoFile(ctx: Context): File = File(ctx.filesDir, PHOTO_FILE)

    fun hasPhoto(ctx: Context): Boolean = photoFile(ctx).exists()

    fun deletePhoto(ctx: Context) {
        val f = photoFile(ctx)
        if (f.exists()) f.delete()
    }

    /** JSON served to the web page. */
    fun publicJson(ctx: Context): String {
        val j = load(ctx)
        val f = photoFile(ctx)
        if (f.exists()) {
            j.put("photoUrl", "/api/profile/photo?v=" + f.lastModified())
        } else {
            j.put("photoUrl", JSONObject.NULL)
        }
        return j.toString()
    }

    /** Crops the picked image to a centred square, fixes rotation, shrinks it to 600px and saves it. */
    fun savePhoto(ctx: Context, uri: Uri): Boolean {
        return try {
            val resolver = ctx.contentResolver
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
            val maxSide = maxOf(bounds.outWidth, bounds.outHeight)
            if (maxSide <= 0) return false
            var sample = 1
            while (maxSide / sample > 1600) sample *= 2

            val opts = BitmapFactory.Options().apply { inSampleSize = sample }
            val decoded = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) }
                ?: return false

            val orientation = try {
                resolver.openInputStream(uri)?.use {
                    ExifInterface(it).getAttributeInt(
                        ExifInterface.TAG_ORIENTATION,
                        ExifInterface.ORIENTATION_NORMAL
                    )
                } ?: ExifInterface.ORIENTATION_NORMAL
            } catch (e: Exception) {
                ExifInterface.ORIENTATION_NORMAL
            }
            val matrix = Matrix()
            when (orientation) {
                ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
                ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
                ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
            }

            val side = minOf(decoded.width, decoded.height)
            val x = (decoded.width - side) / 2
            val y = (decoded.height - side) / 2
            val square = Bitmap.createBitmap(decoded, x, y, side, side, matrix, true)
            val finalBmp =
                if (square.width > 600) Bitmap.createScaledBitmap(square, 600, 600, true) else square

            FileOutputStream(photoFile(ctx)).use { out ->
                finalBmp.compress(Bitmap.CompressFormat.JPEG, 90, out)
            }
            true
        } catch (e: Exception) {
            false
        } catch (e: OutOfMemoryError) {
            false
        }
    }
}
