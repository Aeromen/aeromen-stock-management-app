# Running Aeromen Stock on Android

The app is built with Expo (SDK 58) and React Native. It is UI only for now. All data is demo data in `src/data/mock.ts`, and nothing calls a server.

**Project location: `C:\dev\aeromen-app`.** Always build from here. On Windows, the Android C++ build fails when the folder path is long (the old Desktop folder failed with `ninja: error: mkdir ... No such file or directory`).

**Demo login**
- Email: `aeromenclothingllp@gmail.com`
- Password: `aeromen1234`

**Other demo logins** (same password as above)

| Email | Who | Use it to |
| --- | --- | --- |
| `manager@aeromen.in` | Vikram, warehouse manager | Give pickers their pieces for A, B and C, set party category and hold |
| `neha@aeromen.in` | Neha, packing slip maker | Make manual and automatic slips. Only the admin login approves them |
| `ravi@aeromen.in`, `karan@aeromen.in`, `salim@aeromen.in` | Pickers | Pick a slip and mark it ready |

Demo slips live in memory: closing the app fully starts the demo data again. To follow one slip through several
people, sign out and in without closing the app.

The packing slip rules are in `src/lib/slip-rules.ts`. Check them with `node scripts/test-slip-rules.mts`.

The logins are in `src/lib/access.ts` and will be replaced by real sign-in later.

## What you need (already on this laptop)

| Tool | Version |
| --- | --- |
| Node.js | 22 |
| Java JDK | 17 (`JAVA_HOME` set) |
| Android SDK | `C:\Android\Sdk` (`ANDROID_HOME` set) |
| Emulator | `Pixel_9` or `Medium_Phone_API_36.0` in Android Studio's Device Manager |

## One-time Windows setup (already done on this laptop)

The Android build compiles C++ code with very long file paths, so Windows needs two things:

1. **Long paths turned on** (run once in PowerShell as Administrator, then restart):
   ```powershell
   New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
   ```
2. **CMake 4.1.2** (Android Studio → SDK Manager → SDK Tools → CMake), and the build pointed at it in `android\local.properties`:
   ```
   sdk.dir=C\:\\Android\\Sdk
   cmake.dir=C\:\\Android\\Sdk\\cmake\\4.1.2
   ```
   `npx expo prebuild --clean` deletes the `android` folder. If you run it, create this file again before building.

## Option A: run from the terminal (fastest)

Run these in PowerShell:

```powershell
cd C:\dev\aeromen-app
```

```powershell
npm install
```

```powershell
npx expo run:android
```

- First, start an emulator from Android Studio (**Device Manager → ▶ Pixel_9**), or plug in a phone with USB debugging turned on.
- The first build takes 5 to 15 minutes. It creates the `android/` folder, installs the app and starts Metro, the JavaScript server.
- After that, when you change the code, just save the file. The app reloads by itself.

On later days you don't need to rebuild. Start Metro and open the app that is already installed:

```powershell
npx expo start --dev-client
```

Then press `a` in that terminal to open the app on Android.

You only need to run `npx expo run:android` again after installing a package that contains native code.

## Option B: run from Android Studio

1. Run `npx expo run:android` once (Option A) so the `android/` folder exists.
2. In Android Studio, choose **File → Open** and select `C:\dev\aeromen-app\android`. Wait for **Gradle sync** to finish.
3. In a terminal, start Metro. Android Studio builds the app, but the JavaScript is served by Metro:
   ```powershell
   npx expo start --dev-client
   ```
4. In Android Studio, pick your emulator or phone at the top, then press the green **Run ▶** button.

## Testing on a real phone

1. Open **Settings → About phone** and tap **Build number** 7 times to turn on Developer options.
2. Open **Developer options** and turn on **USB debugging**. Connect the phone by USB and allow the prompt on the phone.
3. Check that the phone is listed:
   ```powershell
   adb devices
   ```
4. Run `npx expo run:android`. If the phone shows a red "Unable to load script" screen, run:
   ```powershell
   adb reverse tcp:8081 tcp:8081
   ```

Use a real phone for scanning. The emulator camera can't read real labels, so the scanner has a **Test scan** button for trying it on the emulator.

## Making an APK to share

The quick way, for internal testing:

```powershell
cd android
```

```powershell
.\gradlew assembleRelease
```

The APK is saved at `android\app\build\outputs\apk\release\app-release.apk`. Share it over WhatsApp or Drive, and install it after allowing "Install unknown apps".

This build is signed with the debug key. Before giving it to staff, build it with EAS (`npx eas-cli@latest build -p android --profile preview`, with `buildType: apk`) or set up your own keystore. Every update must be signed with the same key.

## Screens in this version

| Screen | File |
| --- | --- |
| Login (static credentials) | `src/app/login.tsx` |
| Home: live stock, quick actions, free-up-space hints, activity | `src/app/(tabs)/home.tsx` |
| Rack map: colour-coded bins per godown | `src/app/(tabs)/racks.tsx` |
| Sales orders | `src/app/(tabs)/orders.tsx` |
| Order: rough packing slip, pick-from bins, picker, slip matching, bill sent | `src/app/order/[id].tsx` |
| Scanner: put away / bin QR / find item (centre button) | `src/app/scan.tsx` |
| Find stock: search, locations, Logic mismatch | `src/app/search.tsx` |
| Bin detail: contents, "in other bins", move suggestions | `src/app/bin/[id].tsx` |
| Product detail: every location and the Logic quantity | `src/app/product/[id].tsx` |
| Transfer between bins | `src/app/transfer.tsx` |
| AI assistant (answers from local data for now) | `src/app/assistant.tsx` |
| Account, sync status, sign out | `src/app/(tabs)/profile.tsx` |

## If something goes wrong

| Problem | Fix |
| --- | --- |
| `SDK location not found` | Create `android\local.properties` containing `sdk.dir=C:\\Android\\Sdk` |
| Build complains about the Java version | In Android Studio, open **Settings → Build Tools → Gradle → Gradle JDK** and choose JDK 17 |
| App shows a red "Unable to load script" screen | Make sure `npx expo start --dev-client` is running, then run `adb reverse tcp:8081 tcp:8081` |
| Odd errors after changing packages | Run `npx expo prebuild --clean`, then `npx expo run:android` |
| `ninja: error: mkdir(...)` or other CMake/NDK path errors | The folder path is too long for Windows. Build from `C:\dev\aeromen-app`, not from the Desktop folder |

## Updating the demo stock from a new Logic export

The app's items and Logic quantities come from Logic's "Current Stock Account Item Wise" Excel export. To load a newer one:

```powershell
cd C:\dev\aeromen-app
python scripts\import-logic-stock.py "C:\path\to\Aeromen Ready Stock Item Wise.xlsx"
```

This rewrites `src\data\logic-stock.json`, and the app reloads by itself if Metro is running. It needs Python with `openpyxl` (`pip install openpyxl`). Rack locations are still simulated until the backend exists.
