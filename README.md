# Eagle Training Center

Website and Express application for the Eagle Training Center.

## Run locally

Install dependencies with `npm install`, copy `.env.example` to `.env`, add the delivery credentials, then start the server with `npm start`.

## Deploy to Vercel

Connect the GitHub repository and deploy from the `main` branch. Vercel serves the static site from `public/` and runs the Express app from `server.js`.

Add these environment variables in the Vercel project settings:

- `GMAIL_USER` and `GMAIL_APP_PASSWORD` for email delivery
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` for Telegram registration notifications
- `ADMIN_EMAIL` is optional; the application has a default recipient

At least one delivery method (email or Telegram) is required for registration notifications. The large orientation video remains in GitHub but is excluded from Vercel deployments.
