## Features

- **Authentication**
  - Sign up with email verification
  - Login with access & refresh tokens (JWT)
  - Secure password change
  - Logout (single session or all devices)
  - Token invalidation for compromised sessions

- **Polar Checkout**
  - Create purchases with metadata tracking (userId & purchaseId)
  - Generate Polar checkout sessions with amount validation
  - Store pending purchases in MongoDB until payment completes
  - Recalculate the amount of GBs to be credited if the user changed charge amount

## Tech Stack

- **Backend:** Node.js, Express, TypeScript
- **Database:** MongoDB + Mongoose
- **Validation:** Zod
- **Auth:** JWT (Access & Refresh tokens), bcrypt
- **Payments:** Polar SDK
- **Other:** Nodemailer for activation emails

## Scripts

```bash
# Run development server
npm run dev
```
