# MILAN: remove unused library code, keep MILAN's own code exactly as written
-dontobfuscate
-keep class life.milan.app.** { *; }
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod, SourceFile, LineNumberTable
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**

# MILAN-CALLS: WebRTC uses JNI
-keep class org.webrtc.** { *; }
-dontwarn org.webrtc.**
