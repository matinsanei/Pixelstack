# kotlinx-serialization ships consumer rules, but the reflection-free
# JSON.readValue on data classes needs the no-arg constructor path kept.
-keepattributes *Annotation*, InnerClasses
-keepclassmembers class kotlinx.serialization.json.** { *** Companion; }
-keepclasseswithmembers class cloud.artemify.mobile.** {
    kotlinx.serialization.KSerializer serializer(...);
}
# WebView plugin runtime receives component code via JS bridge.
-keepclassmembers class cloud.artemify.mobile.ui.PluginBlock$ArtaBridge { public *; }
