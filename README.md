# Pantry to Plate

Lets create an app that's help with everyday cooking ,where features could include people being able to input the dish being made and ask for specific time to let it cook or another feature being they input ingredients and what they have available in the kitchen (including equipment's e.g. knife and all) then you surf the internet for possible dishes they can make with what they have

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e7c55338-3c2a-4e38-b36d-46caf1e30afb).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Capacitor static build

Run `npm run build` to generate a client-side SPA package in `dist`, with
`dist/index.html` as its entry point. Set `webDir: "dist"` in your Capacitor
configuration, then run `npx cap sync` in your local Capacitor project.
No Capacitor project or native platforms are created by this build configuration.

The build renders only the shared SPA shell, not account-specific pages. Temporary
server compilation is used to generate that shell and removed after packaging;
only client assets and public files are copied into `dist`.

Use `npm run build:web` for the existing hosted web deployment, which includes
the server functions and scheduled timer handler. Local development is unchanged.
Firebase sign-in and direct Firestore syncing still need internet access. AI,
server-written XP, Owner activation, and background timer scheduling require the
hosted backend; static packaging alone does not configure remote server calls,
cross-origin permissions, or native notification support.

## ❤️ Support the Developer

If you love **Pantry to Plate** and want to support its ongoing development, you can send tips directly using the details below:

### 🇳🇬 Direct Bank Transfer (Nigeria)
* **Bank Name:** Opay / First Bank of Nigeria
* **Account Number:** 9068482561(opay) 3193069371(Firstbank)
* **Account Name:** OLABODE OLUWATOBILOBA JESSE

### 🪙 Crypto Donations (Global)
* **USDT (TRON Network / TRC-20):** TLPUSo5hDjhCHH1Df8vHw4Nrs1bNZFAeLu

### 🎁 Digital Gift Cards (International)
You can send digital gift card codes directly to my email at: **jesseolabode2011@gmail.com**
*(Highly appreciated: Amazon, Google Play, Apple, or Steam gift cards!)*

Thank you so much for backing independent apps! 🙏
