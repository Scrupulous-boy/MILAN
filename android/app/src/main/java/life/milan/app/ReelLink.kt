package life.milan.app

import android.app.Activity
import android.os.Bundle
import androidx.compose.runtime.mutableStateOf

object ReelNav { val target = mutableStateOf("") }

class ReelLinkActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent?.data?.lastPathSegment ?: ""
        if (Regex("^[A-Za-z0-9_-]{1,80}$").matches(id)) ReelNav.target.value = id
        if (isTaskRoot) packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }
        finish()
    }
}
