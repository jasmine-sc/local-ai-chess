# ♟️ Retro 8-Bit Chess & Spellcaster Adventure

Welcome to **8-Bit Chess & Spellcaster Adventure**! This is a client-side modern React application built on top of Vite and Tailwind CSS. It features custom 8-bit retro gaming visuals, a built-in nostalgic audio synthesizer, local move evaluation hints, game state saving, and integration with local LLMs (like **Google Gemma** via LM Studio) for live, tactical commentary and opponent responses.

Follow the instructions below to set up, run, and deploy the application on your local PC.

---

## 🚀 Quick Start (Local Development Mode)

### Prerequisites
Make sure you have the following installed on your machine:
- [Node.js](https://nodejs.org/) (Version 18.x or above recommended)
- `npm` (usually bundled with Node.js) or `yarn` / `pnpm`

### Step 1: Install Dependencies
Extract the project folder or clone the source files to a directory on your local computer. Open your terminal in that folder and run:
```bash
npm install
```
*This installs all required packages, including React, Tailwind CSS, Lucide icons, and the headless UI controls.*

### Step 2: Set Up Local AI Opponent (Highly Recommended)
This game leverages a local LLM server to power the Gemma computer player's voice, thoughts, and spells. 

1. Download and install **[LM Studio](https://lmstudio.ai/)** or your preferred local LLM runner (like Ollama or KoboldCPP).
2. Download/load a model from the **Gemma** family (e.g., `Gemma-2` or `Gemma-3` Instruct).
3. In LM Studio, click the **Local Server** icon (on the left menu panel).
4. Start the server (default port is usually `1234` -> `http://localhost:1234`).
5. Ensure your model is selected at the top dropdown in LM Studio so it can serve chat requests.

### Step 3: Run the App
Launch the Vite development server locally by executing:
```bash
npm run dev
```

Your terminal will print a local address (typically `http://localhost:3000` or similar). Open this URL in any modern web browser to play!

---

## ⚙️ In-Game Configuration

Once the app is open in your browser, you can configure the following via the slide-out **Retro Settings Panel**:
- **LM Studio Endpoint URL**: Change the base address if running your LLM server on a custom port or separate computer on your Wi-Fi network (e.g., `http://localhost:1234`).
- **AI Model Name**: Set the identifier match for the model currently loaded in your LM Studio server.
- **AI Play Side**: Choose whether the Gemma AI plays White or Black, or toggle Sound FX on/off.
- **Smart Hints Engine**: Toggle real-time candidate move hints highlighting.

---

## 📦 Production Build & Local Deployment

If you want to build the optimized client files for hosting or sharing offline, you can run:

```bash
npm run build
```

This command creates a `dist/` folder containing static, fully compiled HTML, JS, and CSS files.

### Deploying the build locally
You can serve the static build on any ultra-lightweight web server or even host it on GitHub Pages. To test the production build locally:

1. Install a global static server:
   ```bash
   npm install -g serve
   ```
2. Spin it up pointing to your build directory:
   ```bash
   serve -s dist
   ```
3. Open `http://localhost:3000` to preview your offline-ready production build.

---

## 🛠️ Troubleshooting

- **No sound / Sound not playing**: Modern browsers block audio playing until a user interactively clicks on the interface. Simply click anywhere on the page or board once to allow the Web Audio context to start.
- **AI Turn times out or defaults to fallback moves**:
  - Double check that your LM Studio Local Server is **ON** and actively listening.
  - Verify if your local router or browser is blocking CORS requests.
  - You can lower the response delay by ensuring your computer's CPU or GPU hardware acceleration is properly utilized inside LM Studio.
