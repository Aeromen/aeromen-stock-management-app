# Aeromen Stock: what to set up, and in what order

Everything outside the app code that's needed to go live on **Android and iPhone**. The project is **mobile only**: no website or web admin. Admin work (adding people, roles, godowns) happens inside the app, on the Users and roles screen.

All accounts use the client's email (aeromenclothingllp@gmail.com), and the client pays the running costs, as agreed in the quotation.

---

## 0. Where things stand

| Item | Status |
|---|---|
| Expo account, organisation `aeromen`, project linked | Done |
| Android signing key (stored by Expo) | Done |
| First Android APK build | Running on EAS |
| Firebase project `aeromen-stock-app` | Created. Next steps in section 3 |
| AWS account (322983839600, Mumbai) | Exists. The keys on this laptop (`aeromen-api-user`) can only reach S3; see section 4.1 |
| WhatsApp | Client already uses **AiSensy**, so we reuse it (section 5) |
| Apple Developer account | Not started. Needs the D-U-N-S number first. Full steps for the client: [IOS-SETUP.md](IOS-SETUP.md) |
| Logic ERP ticket | Sent or about to be sent (see the quotation doc) |

**Start these early, because they wait on other people:**
1. **D-U-N-S number** for the LLP (free, 1–2 weeks). Apple needs it for an organisation account. Step-by-step for the client in [IOS-SETUP.md](IOS-SETUP.md).
2. **Apple Developer Program**, organisation account, about ₹8,700 / year.
3. **AiSensy:** ask the client to approve a "sale bill" message template (section 5).
4. **Logic ERP** answer on API or export access.

---

## 1. The design in one picture

```
 Phone app (Expo, iOS + Android)
   │ local database on the phone (SQLite): scans save instantly, even offline
   │ syncs in the background
 PowerSync ⇄ Postgres (RDS, Mumbai) ⇄ API server (Node, Mumbai)
                                        ├─ Logic sync job, every 1–2 h
                                        ├─ AiSensy: WhatsApp bills and OTP
                                        ├─ SES: email bills
                                        ├─ S3: bill PDFs, photos
                                        └─ Bedrock: AI assistant
 Push notifications: Expo Push → Firebase (Android) and Apple (iPhone)
```

**Why it's fast:** the phone reads and writes its own database, so scanning and searching never wait for the internet. Sync happens in the background. The servers are in Mumbai, close to the godown.

---

## 2. Login and roles: why there's no Cognito

**Cognito** is AWS's login service. It is not a database. It stores emails and passwords and hands out login tokens. Roles, godowns and permissions would still live in our own Postgres database either way.

Aeromen doesn't need it:
- **No public sign-up.** The admin creates every account in the app.
- **One place for everything.** The API keeps users, password hashes, roles and godown access in the same Postgres database as the stock.
- **Simpler to run.** One less AWS service to set up and pay for.

**How it works:**
1. The admin adds a person in **Me → Users and roles**: name, email, password, one role and the godowns they work in.
2. The person signs in. The API checks the password (stored only as a secure hash) and returns a signed token with their role and godowns.
3. The app shows only what that role allows. **The API checks the same permissions on every request**, so hiding a button is not the only protection.
4. **Later, phone OTP login:** send the code through AiSensy as a WhatsApp authentication message. That avoids SMS and its DLT registration.

**Roles are built to grow.** Each module (Warehouse dispatch today, Sales and HR later) adds its own permissions to the same list. The admin then ticks them on a role. Nothing else changes.

---

## 3. Firebase (only for Android push notifications)

Firebase is needed **only** so Android phones can receive push notifications, such as "new order assigned to you". iPhones don't need Firebase; Expo talks to Apple directly. Skip Analytics, Gemini and the other suggestions on the Firebase home page.

1. In Firebase, open project **aeromen-stock-app** and click the **Android** icon ("Add app").
2. **Package name:** `com.aeromen.stock` (must match exactly). Nickname: Aeromen Stock. Leave SHA-1 empty. Click **Register app**.
3. **Download `google-services.json`.** Put it in `C:\dev\aeromen-app\` and tell Claude; it will be wired into `app.json`. Skip the remaining "add SDK" steps; Expo handles them.
4. **Project settings (gear) → Service accounts → Generate new private key.** A JSON file downloads. **Don't send it in chat or commit it.** Upload it to Expo:
   ```powershell
   npx eas-cli@latest credentials -p android
   ```
   Choose: production or preview profile → **Google Service Account** → **Manage your Google Service Account Key for Push Notifications (FCM V1)** → upload the file.
5. Do nothing more until notifications are built.

---

## 4. AWS

### 4.1 Access for setup (do first)
The AWS keys on this laptop belong to the user **`aeromen-api-user`**. It was made for the client's website and can only use S3 (the four website buckets are there). It can't create databases or servers, which is right for a website key.

To let Claude create the services from the command line, make a separate admin login:
1. Sign in to the AWS console with the root account (client's email). **Turn on MFA for root** if it isn't already.
2. **IAM → Users → Create user** `aeromen-stock-admin`. Attach the policy **AdministratorAccess**.
3. Open the user → **Security credentials → Create access key** → "Command Line Interface".
4. On this laptop, save it as a separate profile so the website key stays untouched:
   ```powershell
   aws configure --profile aeromen-stock
   ```
   Region `ap-south-1`, output `json`. Type the keys into this prompt yourself; don't paste them in chat.
5. **Billing → Budgets → Create budget:** ₹5,000 per month with email alerts at 80% and 100%.

After the app is live, delete this admin access key or turn it off.

### 4.2 What gets created (Mumbai, ap-south-1)

Sized for one company with a few dozen staff phones. Every step can grow later without changing the app.

| Service | What for | Setup |
|---|---|---|
| **RDS PostgreSQL** `db.t4g.micro`, 20 GB | Stock, orders, users, roles | Not public. 14-day automatic backups. Parameter `rds.logical_replication = 1` for PowerSync. Password in Secrets Manager |
| **EC2** `t4g.small` (one server) | API server, PowerSync service and Logic sync job, in Docker | Elastic IP; HTTPS through Caddy (free certificate); security group allows only 443 |
| **S3** bucket `aeromen-stock-files` | Bill PDFs, photos | Block all public access. The app gets short-lived links from the API |
| **SES** | Email bills | Verify the sending domain or address; request production access |
| **Bedrock** | AI assistant | Enable Anthropic Claude models in Mumbai (or the APAC cross-region profile). Only the API calls it |
| **Secrets Manager** | Database password, AiSensy key, Logic login | Read by the API at start-up |
| **CloudWatch** | Logs and alarms | Alarms: server down, database CPU above 80%, sync job failed |
| **AWS Backup** | Extra copy of database and S3 | Daily, 30 days |

**Why one EC2 server and not containers and load balancers:** a load balancer and NAT gateway alone cost about ₹4,000 a month before any work is done. At Aeromen's size, one small server is fast enough. If usage grows, the same Docker setup moves to ECS without app changes.

**A domain** such as `api.aeromen.com` points to the server. The client already owns their website domain, so a subdomain is free.

---

## 5. WhatsApp through AiSensy

The client already pays for AiSensy, so bills go out through it. No new Meta setup is needed.

1. In AiSensy, create a **template** in the **Utility** category, for example: "Dear {{1}}, your bill {{2}} for ₹{{3}} is attached. Thank you, Aeromen." Add a **Document** header so the PDF goes with it. Meta approves it within a day.
2. AiSensy → **Manage → API Key**. Put the key in AWS Secrets Manager, never in the app.
3. Create an **API campaign** in AiSensy linked to that template. The server sends each bill by calling AiSensy's API with the party's number, the values and the PDF link.
4. **Later, OTP login:** a second template in the **Authentication** category.

**Cost:** AiSensy's plan, which the client already has, plus Meta's charge per message. Utility messages in India cost roughly ₹0.15–0.20 each; check AiSensy's current price list.

---

## 6. Phone builds (Expo EAS)

| What | Command | Notes |
|---|---|---|
| Android APK for staff | `npx eas-cli@latest build -p android --profile preview` | Download link and QR code. No Play Store needed |
| iPhone via TestFlight | `npx eas-cli@latest build -p ios --profile production`, then `npx eas-cli@latest submit -p ios` | Needs the Apple account. Up to 100 internal testers. Each build lasts 90 days |
| Small fixes without reinstalling | `npx eas-cli@latest update` | After `expo-updates` is added |

**Expo's free plan** is enough to start: about 15 Android and 15 iPhone builds a month, with some queue time. The paid plan ($19 / month) removes the wait; it isn't needed now.

---

## 7. Monthly running cost (paid by the client)

Rough figures at today's prices, for one company with about 20–40 staff phones. Confirm in the AWS Pricing Calculator before quoting the client.

| Item | Per month |
|---|---|
| RDS Postgres (t4g.micro, 20 GB, backups) | ₹1,500 – 2,000 |
| EC2 server (t4g.small) and its storage | ₹1,200 – 1,500 |
| S3, SES, Secrets Manager, CloudWatch, Backup | ₹300 – 600 |
| Bedrock AI (small Claude model, a few hundred questions a day) | ₹300 – 1,500, depends on use |
| **AWS total** | **about ₹3,500 – 5,500** |
| AiSensy WhatsApp | Existing plan + about ₹0.15–0.20 per bill |
| Firebase (push), Expo free plan, PowerSync (self-hosted), Sentry free plan | ₹0 |

**Once only, or yearly:**
- Apple Developer Program: about ₹8,700 / year.
- Google Play Console (only if the Play Store is used later): $25 once.

If the account still has AWS free-tier credit, the first months cost less.

---

## 8. Order of work

| Step | What |
|---|---|
| 1 | Admin AWS profile and budget (4.1). Firebase `google-services.json` (section 3). Start D-U-N-S |
| 2 | Claude creates RDS, EC2, S3 and secrets. API with login, users, roles and godowns |
| 3 | PowerSync: the app works on real data, offline |
| 4 | Logic sync job and mismatch report |
| 5 | Orders, picking, packing slip compare, bills through AiSensy and SES |
| 6 | AI assistant, push notifications, TestFlight for iPhones, staff trial in the godown |

---

## 9. Keys to collect (keep in a password manager, never in chat or code)

- AWS: the `aeromen-stock` admin profile on this laptop. Database password in Secrets Manager
- Firebase: `google-services.json` (can go in the project) and the FCM service account key (upload to Expo only)
- Apple: team ID and App Store Connect API key, for `eas submit`
- AiSensy: API key and approved template names
- Logic ERP: API or database details, from their answer to the ticket
