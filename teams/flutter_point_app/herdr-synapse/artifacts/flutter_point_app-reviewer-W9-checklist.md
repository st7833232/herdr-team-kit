# W-9（S4）預審與驗收核對清單

預審時間：W-9 進行中（工作區 diff，`android/` 8 個檔；`ios/` 尚未改動）。

## 已預審、目前符合
| 項目 | 結果 | 證據 |
|---|---|---|
| applicationId | 仍是 `com.example.flutter_point_app`；namespace 相同；三個 Manifest 都拿掉了 `package=` | `android/app/build.gradle` defaultConfig、namespace |
| release 簽章的四個鍵 | 都從 key.properties 讀取，內容和舊版相同 | `signingConfigs.release` |
| buildTypes.release | 有 keystore 時使用 `signingConfigs.release`；舊版先設 debug 再被 release 覆蓋，最後結果相同 | diff |
| 守衛（B1） | 判斷的是 **storeFile 指向的檔案**是否存在，不是判斷 key.properties | `hasReleaseKeystore` |
| 沒有 keystore 時建 release | 會在 `taskGraph.whenReady` 丟出 GradleException 擋下，不會默默改用 debug 簽 | build.gradle 結尾 |
| 腳本格式 | 保留 Groovy（D7），只改成宣告式 `plugins {}` | settings.gradle |
| 版本 | AGP 9.1.0、Kotlin 2.4.0、Gradle 9.3.1、JVM 17，和計畫第 4 節、範本一致 | settings.gradle、wrapper、compileOptions |
| versionCode／versionName | 從 `flutter.versionCode`／`versionName` 讀，也就是 pubspec 的 `1.0.0+1`，和舊版來源相同 | defaultConfig |
| 換行符 | 都是 LF，和舊版一致 | `file` |

## 送審時要附的證據
1. `flutter build apk --debug` 的 exit 0 log（目前 `W-9-build-apk.txt` 結尾還有 permission_handler_android 要求 compileSdk 37 的訊息，看起來仍在處理中）。
2. `aapt dump badging app-debug.apk`：
   - `package: name='com.example.flutter_point_app'`
   - 列出 `launchable-activity`
   - `sdkVersion`、`targetSdkVersion`
3. **MainActivity 確實編進 APK**：app 的 plugins 沒有直接套 Kotlin plugin（範本也是這樣寫），而 `gradle.properties` 設了 `android.builtInKotlin=false`。請附 `unzip -p app-debug.apk 'classes*.dex' | strings | grep -c 'com/example/flutter_point_app/MainActivity'` 大於 0 的結果。
   - 失敗情境：建置成功，但 MainActivity 沒有被編譯進去，App 一啟動就 ClassNotFoundException。這要到 W-10 上模擬器才會發現。
4. 簽章靜態證據（計畫 S4）：轉換前後 `signingConfigs.release`、`buildTypes.release` 的 grep 對照。上面的 diff 已能看出，請附在 summary。
5. 沒有 keystore 時跑 `flutter build apk --release`，要看到「找不到 release keystore」的錯誤訊息（證明不會默默用 debug 簽）。
6. iOS（Q1、#107）：
   - 建立 Podfile。
   - `IPHONEOS_DEPLOYMENT_TARGET` 從 11.0 調到範本的最低值。
   - `flutter build ios --no-codesign` exit 0。
   - ios/ 的 diff。
7. `android/.kotlin/` 是建置產生的暫存目錄（目前未追蹤），請加進 `android/.gitignore`，不要讓它進版控。

## 需要回報 Manager／使用者的行為改變
- **minSdk 從 21 變成 24**：`flutter.minSdkVersion` 在 Flutter 3.47 是 24（`flutter_tools/gradle/src/main/kotlin/FlutterExtension.kt:26`）。
  - 影響：Android 5.0–6.0（API 21–23）的手機和平板，**裝不了新版 App**。
  - 這是升到最新 Flutter 就躲不掉的限制，但使用者應該知道，特別是現場如果有舊平板。
- **compileSdk**：要依 plugin 要求調到 37（build log 已提示），請以 `flutter.compileSdkVersion` 或明確寫 37 的方式處理，並在 summary 說明。
