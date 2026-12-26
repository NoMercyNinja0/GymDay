// 1.55: the exercise clips and pictures (www/media, about 330 MB) as a Play Asset Delivery pack, installed with the app
// ("install-time"). Google Play takes at most 200 MB for an app bundle's base module and up to 1.5 GB for each asset pack
// (https://support.google.com/googleplay/android-developer/answer/9859372). On the phone an install-time pack's files are
// among the app's own assets (AssetManager), at the same paths, so the page finds them where it always did. The test APK made
// from the bundle (packageReleaseUniversalApk) has them inside it, as before.
plugins {
    id("com.android.asset-pack")
}

assetPack {
    packName.set("media")
    dynamicDelivery {
        deliveryType.set("install-time")
    }
}
