# Getting the Aeromen app on iPhones

There is no APK-style file for iPhones. Apple only lets an app onto an iPhone through an Apple Developer account. For a staff app like this, that means **TestFlight**, Apple's free app for installing test and internal apps.

**Who does what**

| Step | Who | Time |
|---|---|---|
| 1. Get a D-U-N-S number | Aeromen (owner or partner) | Free, 1–2 weeks |
| 2. Join the Apple Developer Program | Aeromen | About ₹8,700 / year, 2–7 days to approve |
| 3. Add the developer to the team | Aeromen | 5 minutes |
| 4. Build and upload the iPhone app | Developer | About 1 hour |
| 5. Install on staff iPhones | Each staff member | 5 minutes each |

Do steps 1 and 2 early, because they wait on Dun & Bradstreet and Apple.

---

## Before you start, have these ready

- **Legal name exactly as registered:** Aeromen Clothing LLP. Spelling and punctuation must match everywhere.
- **Registered office address and a phone number** that someone answers during office hours. Apple and D&B may call to verify.
- **The LLP's website**, if it has one (for example aeromen.com). Apple checks that the business is real.
- **An iPhone or Mac** signed in with the Apple Account you'll use, with **two-factor authentication** turned on.
- **The person enrolling must have authority** to sign legal agreements for the LLP, such as a designated partner.

**Which email to use:** Apple prefers an email on the company's own domain (for example accounts@aeromen.com) for organisation accounts. A Gmail address usually works, but sometimes Apple asks for more proof. If the company has a domain email, use it.

---

## Step 1: Get a D-U-N-S number (free)

A D-U-N-S number is a 9-digit company ID from Dun & Bradstreet. Apple uses it to confirm the LLP is a real, registered business.

1. Open **developer.apple.com/enroll/duns-lookup** on a computer.
2. Sign in with the Apple Account the company will use.
3. Fill in the LLP's details: legal name, address, phone, and the contact person's name and work email.
4. Click **Continue**. Apple searches D&B's records:
   - **If a match is found:** note the D-U-N-S number and go to Step 2.
   - **If no match is found:** click **Submit** to ask D&B to create one. It's free through this Apple page. Don't pay anyone who offers to speed it up.
5. D&B sends an email when the number is ready. It usually takes **up to 5 working days**, but can take 2 weeks.
6. After you get the number, **wait 2 more working days** before enrolling. Apple needs time to receive it from D&B.

**Common problem:** if Apple later says the details don't match, the name or address in D&B differs from what you typed. Fix it with D&B first, using the link in their email.

---

## Step 2: Join the Apple Developer Program (organisation)

1. On an iPhone or Mac, install the **Apple Developer** app (free, from the App Store). It's the fastest way to enrol.
2. Open it → **Account** → **Enroll Now**.
3. Choose **Organization**, not Individual. An organisation account shows "Aeromen Clothing LLP" as the app's maker and lets you add team members.
4. Enter the D-U-N-S number, legal name, address and website.
5. Confirm that you have authority to bind the LLP to Apple's agreements.
6. Pay the yearly fee (about ₹8,700, shown in rupees at checkout) with a company card.
7. Apple reviews the request. They may **call the number you gave** to check details. Approval usually takes **2–7 days**.
8. You'll get a "Welcome to the Apple Developer Program" email when it's done.

**Renewal:** the membership renews every year. If it lapses, staff can't install new versions until it's renewed.

---

## Step 3: Add the developer to the team

The developer needs their own login on the team. **Never share the owner's Apple password.**

1. Go to **appstoreconnect.apple.com** and sign in with the company's Apple Account.
2. Open **Users and Access** → click **+**.
3. Enter the developer's name and email.
4. Role: **App Manager**. Also tick **Access to Certificates, Identifiers & Profiles**, so the developer can sign the app.
5. Click **Invite**. The developer accepts the email invite.

**App Store Connect API key** (lets the build tools upload without typing passwords each time):
1. Still in **Users and Access** → **Integrations** tab → **App Store Connect API** → **Team Keys** → **+**.
2. Name: `Expo builds`. Access: **App Manager**. Click **Generate**.
3. **Download the key file (.p8)**. Apple only lets you download it once.
4. Note the **Key ID** and the **Issuer ID** shown at the top of that page.
5. Send the .p8 file, Key ID and Issuer ID to the developer privately: in person, or through a password manager. Don't use WhatsApp or plain email.

---

## Step 4: Build and upload the iPhone app (developer)

The Android work already set up everything here: the Expo project, app name and icons. iPhones need two more settings in `app.json`, done just before the first iPhone build:
- `ios.config.usesNonExemptEncryption: false`, so Apple doesn't ask an export-compliance question on every upload
- a camera message for the permission pop-up ("Used to scan rack QR codes and product barcodes")

Then, on the developer's laptop:

```powershell
npx eas-cli@latest build -p ios --profile production
```
- Sign in with **your own** Apple Account (the one invited in Step 3) when asked.
- Let EAS create the certificate and provisioning profile. EAS stores them, so no Mac is needed.
- The build runs on Expo's Macs and takes about 15–30 minutes.

```powershell
npx eas-cli@latest submit -p ios
```
- Choose the build just made. EAS uploads it to App Store Connect and creates the app record if needed.
- Apple processes the upload in about 10–30 minutes, then it appears under **TestFlight**.

---

## Step 5: Install on staff iPhones (TestFlight)

There are two ways to invite people, and you can use both:

| | Internal testers | Public link (external testers) |
|---|---|---|
| Who | People added in Users and Access (owner, managers) | Anyone with the link (godown staff) |
| How many | Up to 100 | Up to 10,000 |
| Apple review | None | A short beta review of the first build of each version, usually within a day |
| Best for | Owner and managers | Floor staff, without adding each one to App Store Connect |

**Set up the public link (once):**
1. App Store Connect → the Aeromen app → **TestFlight** → **External Testing** → **+** to create a group, for example "Godown staff".
2. Add the build. Fill in "What to test" and the beta review details: a contact and a **demo login** for Apple's reviewer.
3. After Apple approves it, turn on **Public Link** and copy it.

**Each staff member then:**
1. Installs **TestFlight** from the App Store.
2. Opens the public link on their iPhone (or the email invite, for internal testers) → **Accept** → **Install**.
3. Opens **Aeromen** from the home screen and signs in with the email and password the admin gave them.

---

## Keeping it working

- **Small changes reach iPhones on their own.** Screen, text and logic changes are published with `eas update`, the same as Android. The app shows "New version ready · Restart". No TestFlight step is needed.
- **A new build is needed only for native changes**, for example a new phone feature such as Bluetooth printing. Staff get it as an update in TestFlight.
- **Each TestFlight build works for 90 days.** Upload a fresh build at least every 3 months, even if nothing changed. Staff then update in TestFlight. Set a calendar reminder.
- **Later, without the 90-day limit:** the app can be published as an **Unlisted App** on the App Store (hidden from search, installed by link), or as a **Custom App** for Aeromen only through Apple Business Manager. Both need a normal App Store review.

---

## Checklist for Aeromen

- [ ] D-U-N-S number received: ____________
- [ ] Apple Developer Program approved (organisation: Aeromen Clothing LLP)
- [ ] Developer invited in Users and Access as App Manager, with certificates access
- [ ] App Store Connect API key (.p8, Key ID, Issuer ID) handed over privately
- [ ] Yearly renewal date noted: ____________
