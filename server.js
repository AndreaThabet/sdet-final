const express = require('express');
const { validateSearch, lookupCars } = require('./car-data');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// Limit how much data a client can send to the server.
app.use(express.json({ limit: '4kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Serve the home page, including when running on Vercel.
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Check that each car has valid information.
function validateCar(car, label) {
    if (!car || typeof car !== 'object' || Array.isArray(car)) {
        return label + ' is missing or invalid.';
    }
    if (typeof car.name !== 'string' || car.name.trim().length === 0) {
        return 'Enter a name for ' + label + '.';
    }
    if (car.name.length > 80) {
        return label + ' name must be 80 characters or less.';
    }
    const fields = [
        ['hp', 'horsepower', 1, 5000],
        ['torque', 'torque', 1, 10000],
        ['weight', 'weight', 100, 30000]
    ];
    for (const [key, name, min, max] of fields) {
        const value = car[key];
        if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
            return label + ' ' + name + ' must be a number between ' + min + ' and ' + max + '.';
        }
    }
    return null;
}

function calculateCar(car) {
    return {
        name: car.name.trim(),
        hp: car.hp,
        torque: car.torque,
        weight: car.weight,
        ratio: Math.round((car.hp / car.weight * 1000) * 100) / 100
    };
}

// Search the free GitHub vehicle dataset on the server.
app.post('/api/cars', async (req, res) => {
    if (!req.is('application/json') || !validateSearch(req.body)) {
        return res.status(400).json({ error: 'Enter a valid year, make and model (maximum 60 characters each).' });
    }
    try {
        res.json(await lookupCars(req.body));
    } catch (error) {
        res.status(502).json({ error: 'Could not load the GitHub vehicle database. Try again or enter specs manually.' });
    }
});

// Receive both cars, calculate the results and return JSON.
app.post('/api/compare', (req, res) => {
    if (!req.is('application/json')) {
        return res.status(400).json({ error: 'Send the car information as JSON.' });
    }
    const { car1, car2 } = req.body || {};
    const error = validateCar(car1, 'Car 1') || validateCar(car2, 'Car 2');
    if (error) {
        return res.status(400).json({ error });
    }
    const first = calculateCar(car1);
    const second = calculateCar(car2);
    let winner = 'tie';
    // Compare using the unrounded ratios.
    const difference = first.hp / first.weight - second.hp / second.weight;
    if (difference > 0.000000001) winner = 'car1';
    if (difference < -0.000000001) winner = 'car2';
    res.json({ car1: first, car2: second, winner });
});

// Return readable errors for oversized or malformed requests.
app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Request is too large.' });
    }
    if (err.type === 'entity.parse.failed' || err.status === 400) {
        return res.status(400).json({ error: 'Invalid JSON request.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
});

if (require.main === module) {
    app.listen(PORT, () => console.log('Server running at http://localhost:' + PORT));
}

module.exports = app;
