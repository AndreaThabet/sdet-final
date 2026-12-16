# Car Performance Comparison — GitHub vehicle data

A student-level HTML/CSS/JavaScript and Express project. No API key or paid account is required.

## Run on your Mac or PC
1. Install Node.js 22 from https://nodejs.org/ if needed.
2. Extract this ZIP and open the `car-comparison-github` folder in VS Code.
3. In Terminal > New Terminal, run `npm install`, then `npm start`.
4. Open http://localhost:3000 in a browser. Do not open the HTML file directly or use Live Server.
5. Try Load example > Compare cars to check the comparison route. For real car searches, enter year, make and model, click Find car, and select an engine variant. Fill in missing values manually. You can edit all specifications for tuned cars.

The first search downloads the public CSV from GitHub and caches parsed data for the current server process. Internet access to raw.githubusercontent.com is necessary unless you download a local copy. Optional: run `npm run download-data` before starting the server to save the original CSV in `data/engines.csv` for offline searches. Restart after updating the data. If raw GitHub is blocked, download the CSV using the Raw button at https://github.com/gor3a/vehicle-makes-models/blob/main/data/csv/engines.csv and save it in that location. No vehicle records are bundled in this ZIP.

## Deploy to Vercel
Create a public GitHub repository, upload the project contents (not the ZIP), and import the repository at https://vercel.com/new. Leave build/output settings at their detected defaults for Express and select Node 22 if needed. Deploy. Push subsequent changes to the connected production branch for automatic redeployment. Test the public URL on your phone and computer. No environment variables are needed. The app exports the Express instance from server.js; Vercel serves public assets. See https://vercel.com/docs/frameworks/backend/express.

## Testing
Run `npm test` after installing Express. For offline unit tests without dependencies: `node --test test/car-data.test.js`. Data tests use synthetic fixtures matching the documented CSV schema. Full server tests use Express. Live lookup requires GitHub access.

## Data and limitations
Data from https://github.com/gor3a/vehicle-makes-models and upstream https://www.autoevolution.com/ under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/). Source license: https://github.com/gor3a/vehicle-makes-models/blob/main/LICENSE-DATA. The original database is not modified or redistributed in this ZIP. The app filters records and converts Nm to lb-ft and kg to lb for display. If you include a downloaded copy in a public repository, retain this attribution and license information and keep it available under ODbL. Missing values remain blank, model generation years are not guaranteed to match US model years, and horsepower conventions vary by market. Check the exact variant and use comparable crank or wheel horsepower for both cars. The example button uses illustrative values, not retrieved factory data. The database is maintained externally; upstream availability and changes are outside our control.

## Routes
- POST /api/cars: JSON year (integer), make, model. Returns matching variants, with null for missing specs.
- POST /api/compare: JSON car1 and car2, each with name, hp, torque, weight. Returns power-to-weight values and a winner or tie. Invalid requests return a JSON error, including malformed and oversized request bodies.
