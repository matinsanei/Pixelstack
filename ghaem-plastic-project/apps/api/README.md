identity-core/
├── src/
│   ├── api/                # لایه ارتباطی (Routes & Controllers)
│   │   ├── auth.controller.js  # منطق اصلی اندپوینت‌ها
│   │   └── auth.routes.js      # تعریف اندپوینت‌ها (e.g., /register, /login)
│   │
│   ├── core/               # لایه ۱: هسته هویت
│   │   ├── user.model.js       # مدل و اسکیمای User برای دیتابیس
│   │   └── user.service.js     # تمام منطق مربوط به کاربر (ساخت، جستجو و...)
│   │
│   ├── security/           # لایه ۳: مدیریت توکن و امنیت
│   │   ├── token.service.js      # ساخت و اعتبارسنجی توکن‌های JWT
│   │   ├── password.service.js # هش کردن و مقایسه پسوردها (bcrypt)
│   │   └── session.service.js  # (در آینده) مدیریت سشن‌های فعال
│   │
│   ├── config/             # تنظیمات پروژه
│   │   ├── index.js            # بارگذاری متغیرهای محیطی (env)
│   │   └── database.js         # اتصال به پایگاه داده
│   │
│   └── utils/              # ابزارهای کمکی
│       ├── logger.js           # سیستم لاگ
│       └── errorHandler.js   # مدیریت خطاهای عمومی
│
├── .env                    # متغیرهای محیطی (پسورد دیتابیس، سکرت توکن و...)
├── package.json
└── server.js               # نقطه شروع اصلی سرور (راه‌اندازی Express)







# Identity Core: A Decoupled, Enterprise-Grade Authentication System

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
![Node.js](https://img.shields.io/badge/Node.js-20.x-green)
![Express.js](https://img.shields.io/badge/Express.js-4.x-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-blueviolet)

A standalone, modular, and secure identity management service built with Node.js, Express, and MongoDB. This project acts as a central authentication hub, decoupled from any specific backend (like e-commerce platforms such as Saleor), providing a rich set of modern authentication and security features.

---

## 🚀 Key Features

This Identity Core is packed with enterprise-level features to provide a secure and seamless user experience.

* **Multi-Method Authentication:** Securely handle user identity through multiple channels.
    * Classic Email & Password with secure hashing (bcrypt).
    * Google OAuth 2.0 Integration.
    * Phone Number & Password.
* **Modern Passwordless Flows:** Enhance user experience by eliminating the need for passwords.
    * **Magic Link Login:** One-time, expiring login links sent via email.
    * **OTP Login:** One-time codes sent via SMS for passwordless phone login.
* **Advanced Security Walls:** A multi-layered security approach to protect user accounts.
    * **Stateful Session Management:** Users can view and revoke their active sessions across all devices.
    * **Device Fingerprinting:** Detects and flags logins from new, untrusted devices.
    * **Rate Limiting:** Protects against brute-force and denial-of-service attacks on sensitive endpoints.
    * **Magic Link Restrictions:** Magic links can only be requested from trusted, previously logged-in devices.
* **Secure Account Lifecycle:**
    * **Email Verification:** Ensures users own the email address they register with before activating their account.
    * **Secure Token-Based System:** Uses short-lived Access Tokens and long-lived, database-backed Refresh Tokens with a Session Chain of Trust mechanism.
* **Decoupled Architecture:** Designed to work as a standalone microservice, communicating with any backend (e.g., Saleor) via its API, ensuring a clean separation of concerns.

---

## 🏛️ Architecture Deep Dive

The core principle of this project is **decoupling identity management from the main application logic**. Instead of building authentication into the backend (e.g., a Saleor plugin), we've created an independent service that sits between the frontend clients and the backend application.

```mermaid
graph TD
    A[Frontend Clients <br> (Web/Mobile)] --> B(Identity Core Service);
    B --> C{Application Backend <br> (e.g., Saleor API)};
    B --> D[Identity Database <br> (MongoDB)];
Core Concepts
The Unified User Model: The heart of the system is a single User document in our MongoDB database. This document contains a nested authMethods object, which links multiple authentication providers (Google, Email, Phone) to one unified user profile. This prevents duplicate accounts and provides a seamless experience.

Stateful Refresh Tokens: Unlike a purely stateless JWT system, our refresh tokens are tied to a session record in the database. This enables the "Session Chain of Trust"—if a session is revoked (user logs out), the corresponding refresh token becomes instantly invalid, preventing session hijacking.

Security as Layers: We've built security features as "walls" or layers. This allows for a defense-in-depth strategy where each layer provides a specific type of protection (Rate Limiting, Device ID, IP Analysis, etc.).

📁 Project Structure
The project is structured with a clear separation of concerns, making it modular and easy to maintain.

/
├── src/
│   ├── api/                # API Layer (Routes & Controllers)
│   ├── config/             # Environment variables and database connection
│   ├── core/               # Core business logic (User models and services)
│   ├── middlewares/        # Express middlewares (Auth, Rate Limiting)
│   ├── services/           # External service clients (Email, SMS, IP-Intel)
│   └── utils/              # Helper utilities (Logger, Error Handler)
├── .env.example            # Example environment file
├── server.js               # Main server entry point
└── package.json
⚡ Getting Started
Follow these steps to get the Identity Core service running locally.

Prerequisites
Node.js (v18.x or later)

MongoDB instance (local or cloud)

An active Saleor instance (for backend integration)

Credentials for Google OAuth, an SMS provider, and an SMTP service.

Installation & Setup
Clone the repository:

Bash

git clone <your-repo-url>
cd identity-core
Install dependencies:

Bash

npm install
Configure Environment Variables:
Create a .env file in the root directory by copying the .env.example file. Fill in the required values:

تکه‌کد

# Server & DB
PORT=3000
MONGO_URI="mongodb://localhost:27017/identity_core"

# JWT Secrets
JWT_ACCESS_SECRET="..."
JWT_REFRESH_SECRET="..."
JWT_EMAIL_VERIFICATION_SECRET="..."
JWT_MAGIC_LINK_SECRET="..."

# Saleor API
SALEOR_API_URL="http://localhost:8000/graphql/"
SALEOR_ADMIN_AUTH_TOKEN="..."
CHANNEL="default-channel"

# Google OAuth
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."

# SMS Service (e.g., sms.ir)
SMS_API_KEY="..."
SMS_SENDER_NUMBER="..."

# Email Service (SMTP)
EMAIL_HOST="..."
EMAIL_PORT=587
EMAIL_USER="..."
EMAIL_PASS="..."
EMAIL_FROM='"Your App" <no-reply@yourapp.com>'
Run the server:

Bash

npm start
The server should now be running on http://localhost:3000.

💪 Strengths of This Architecture
Decoupling & Reusability: The identity service is completely independent and can be reused across multiple frontends and backends.

Enhanced Security: The multi-layered approach provides robust protection against common web vulnerabilities. Stateful sessions and device fingerprinting offer security beyond standard JWT implementations.

Superior User Experience: Passwordless options like Magic Link and OTP login significantly reduce user friction.

Scalability & Maintainability: The clean, service-oriented architecture makes it easy to add new features, authentication methods, or security policies without refactoring the entire system.

🗺️ Future Improvements & Roadmap
This project provides a powerful foundation. The following enterprise-level features from the original architectural plan can be built on top of it:

Full Access Broker: Implement a complete policy engine for contextual access control (e.g., deny login from certain geolocations, require 2FA for specific actions).

High-Risk User Tagging: Develop a scoring system to automatically flag users based on suspicious behavior (e.g., multiple failed logins, rapid session changes).

Threat & Audit Engine: Create a dedicated logging service (e.g., using the ELK stack) to actively monitor security events and generate alerts for potential threats.

Time-Based Access Control (Temporal Windows): Add policies to restrict user access to specific times of the day.

📄 License
This project is licensed under the MIT License. See the LICENSE file for details.