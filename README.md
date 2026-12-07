# SmartGuard AI Agent

SmartGuard is a browser-based smart vehicle safety dashboard. It simulates vehicle and driver telemetry, evaluates risk, and presents alerts and recommendations through a set of coordinated agents.

## Features

- Dashboard with live gauges, sensor readings, risk status, and event notifications.
- Seven agents for driver safety, vehicle health, predictive maintenance, accident response, emergency vehicles, road intelligence, and fleet ownership.
- Selectable driving scenarios, including drowsy driving, engine overheating, and accident detection.
- Map view for road intelligence and emergency-vehicle monitoring.
- Context-aware AI chat for vehicle status, alerts, and maintenance questions.
- Optional spoken warnings and sound effects.

## Run Locally

The app uses JavaScript modules. Serve the project over HTTP instead of opening `index.html` directly.

With Python installed, run this from the project directory:

```powershell
py -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). You can also use the VS Code Live Server extension.

## AI Configuration

AI responses require a Groq API key. Open **Settings** in the app and enter your key. The app stores it in this browser's local storage; do not commit API keys or use a personal production key in a public deployment. The rest of the dashboard and its simulations can be explored without configuring AI.

The page loads Chart.js and Leaflet from public CDNs, so those features require an internet connection.

## Project Structure

- `index.html` - app layout and view containers
- `css/` - dashboard, chat, agent, and component styles
- `js/agents/` - vehicle safety and intelligence agents
- `js/core/` - event handling, orchestration, risk, and decision logic
- `js/data/` - simulated sensors, scenarios, and trend analysis
- `js/services/` - AI, audio, speech, and notification services
- `js/ui/` - dashboard, map, chat, chart, and alert views

## Important

This project is a simulation and demonstration prototype. Sensor readings and scenarios are simulated; the software is not certified for vehicle control, emergency response, or real-world safety decisions.