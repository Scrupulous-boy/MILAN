package life.milan.app

import android.app.Activity
import android.os.Bundle

class PayReturnActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        StorageNav.lastResult.value = intent?.data?.getQueryParameter("r") ?: ""
        if (isTaskRoot) packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }
        finish()
    }
}
