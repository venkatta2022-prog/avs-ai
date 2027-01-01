# AVS AI

A static chat interface backed by a small Node.js server that streams replies from the OpenAI Responses API. The API key is read by the server and is never sent to the browser.

## Requirements

- Node.js 20.6 or newer
- An OpenAI API key with access to the selected model

## Run locally

1. Copy `.env.example` to `.env`.
2. Replace the sample `OPENAI_API_KEY` value with your key.
3. Start the server:

   ```bash
   node --env-file=.env server.js
   ```

4. Open <http://127.0.0.1:4173>.

The chat streams live responses from OpenAI. Change `OPENAI_MODEL` in `.env` to use another model available to your API account. Keep `.env` private; it is excluded by `.gitignore`.

## Install on Android

After deploying the HTTPS app, open its URL in Chrome and choose **Install app** or **Add to Home screen** from the browser menu. The app shell is cached for offline launch; AI messages still require an internet connection and the deployed backend.

For an Android APK source project, see [`android/README.md`](android/README.md). An APK can be built after the AVS AI HTTPS URL is deployed and added to `android/gradle.properties`.

## Deploy to Render

1. Push this project to a GitHub repository that your Render account can access.
2. In Render, create a **Blueprint** from that repository and apply `render.yaml`.
3. In the new service's environment settings, add `OPENAI_API_KEY` as a secret, then deploy.
4. Open the `onrender.com` URL shown in the service dashboard.

The server allows up to 10 chat requests per client IP per minute. Public deployment can still incur API usage; set spending limits in your OpenAI account as well.

## Public UI preview

The GitHub Pages workflow publishes a static interface preview from the `main` branch. It does not host the Node.js backend, so real AI replies remain unavailable until the Render service is deployed.
