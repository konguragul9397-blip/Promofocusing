# Preserve WebView JavaScript bridge methods in release APK builds
-keepclassmembers class com.promofocus.study.MainActivity$FocusJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface,Annotation
