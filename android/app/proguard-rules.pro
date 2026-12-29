# GymDay 1.78 (idea 19): Google's code shrinker (R8) takes library code out that nothing in the app uses. That is all it is allowed to do here:
#   nothing is renamed (a report of a problem reads like the source, and the page's calls find their methods), and every class of GymDay's own stays whole.
# What a library needs kept, it says itself (its own rules come with it); the lines below add what is reached by name, from the page or from native code.
-dontobfuscate
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions,SourceFile,LineNumberTable

# GymDay
-keep class app.gymday.** { *; }
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }

# the voice library: its native code makes these objects and fills their fields by name
-keep class ai.moonshine.** { *; }
-keep class ai.onnxruntime.** { *; }

# Health Connect on Android 13 and older: records, and the messages between the two apps (read by field name)
-keep class androidx.health.connect.client.** { *; }
-keep class androidx.health.platform.client.** { *; }

# the phone's readers (barcodes, words on a photo) and what they start by name
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.internal.mlkit_** { *; }
-keep class com.google.android.gms.dynamite.** { *; }
-keep class com.google.android.libraries.barhopper.** { *; }
-keep class com.google.photos.vision.barhopper.** { *; }

# notifications from clubs
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.cloudmessaging.** { *; }

# what is written about in a library but not part of the app
# (Moonshine's sample screens and its downloader use OkHttp and AndroidX parts that GymDay doesn't take along and never calls: build.gradle.kts, isTransitive = false)
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**

# for the check after the build (tools: gymday-1.78-build.md): what went, what stayed
-printusage build/r8/usage.txt
-printseeds build/r8/seeds.txt
-printconfiguration build/r8/config.txt
