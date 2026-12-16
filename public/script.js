const form = document.getElementById('compareForm');
const results = document.getElementById('results');
const errorBox = document.getElementById('error');
const compareButton = document.getElementById('compareButton');
let requestNumber = 0;

function getCar(number) {
    return {
        name: document.getElementById('name' + number).value,
        hp: document.getElementById('hp' + number).valueAsNumber,
        torque: document.getElementById('torque' + number).valueAsNumber,
        weight: document.getElementById('weight' + number).valueAsNumber
    };
}

function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    results.hidden = true;
}

function displayCar(car, number) {
    document.getElementById('resultName' + number).textContent = car.name;
    document.getElementById('resultHp' + number).textContent = car.hp.toLocaleString();
    document.getElementById('resultTorque' + number).textContent = car.torque.toLocaleString();
    document.getElementById('resultWeight' + number).textContent = car.weight.toLocaleString();
    document.getElementById('resultRatio' + number).textContent = car.ratio.toFixed(2);
    document.getElementById('barName' + number).textContent = car.name + ' — ' + car.ratio.toFixed(2) + ' hp / 1,000 lbs';
}

function displayResults(data) {
    displayCar(data.car1, 1);
    displayCar(data.car2, 2);
    let message = 'Both cars have the same power-to-weight ratio.';
    if (data.winner !== 'tie') {
        message = data[data.winner].name + ' has the better power-to-weight ratio.';
    }
    document.getElementById('winner').textContent = message;
    const max = Math.max(data.car1.ratio, data.car2.ratio, 0.01);
    document.getElementById('bar1').style.width = (data.car1.ratio / max * 100) + '%';
    document.getElementById('bar2').style.width = (data.car2.ratio / max * 100) + '%';
    results.hidden = false;
}

// Send form data to the Express server without reloading the page.
form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const current = ++requestNumber;
    errorBox.hidden = true;
    results.hidden = true;
    compareButton.disabled = true;
    compareButton.textContent = 'Comparing...';
    try {
        const response = await fetch('/api/compare', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ car1: getCar(1), car2: getCar(2) })
        });
        const data = await response.json();
        if (current !== requestNumber) return;
        if (!response.ok) {
            showError(data.error || 'Unable to compare the cars.');
        } else {
            displayResults(data);
        }
    } catch (error) {
        if (current === requestNumber) showError('Could not connect to the server. Please try again.');
    } finally {
        if (current === requestNumber) {
            compareButton.disabled = false;
            compareButton.textContent = 'Compare cars';
        }
    }
});

function clearResults() {
    requestNumber++;
    results.hidden = true;
    errorBox.hidden = true;
    compareButton.disabled = false;
    compareButton.textContent = 'Compare cars';
}

// Fill the form with example values for a quick demonstration.
document.getElementById('exampleButton').addEventListener('click', function () {
    clearResults();
    const examples = [
        { name: '2017 Audi TTS', hp: 370, torque: 400, weight: 3200 },
        { name: 'BMW M240i', hp: 450, torque: 480, weight: 3900 }
    ];
    examples.forEach(function (car, index) {
        for (const key in car) {
            document.getElementById(key + (index + 1)).value = car[key];
        }
    });
});

form.addEventListener('reset', clearResults);
form.addEventListener('input', clearResults);

// Search by year, make and model, then select the exact variant.
for (const number of [1, 2]) {
    const field = key => document.getElementById(key + number);
    let matches = [];
    let lookupRequest = 0;
    function resetLookup() {
        lookupRequest++;
        matches = [];
        field('matches').replaceChildren(new Option('Search first', ''));
        field('matches').disabled = true;
        field('search').disabled = false;
        field('lookupStatus').textContent = '';
    }
    for (const key of ['year', 'make', 'model']) field(key).addEventListener('input', resetLookup);
    form.addEventListener('reset', resetLookup);
    document.getElementById('exampleButton').addEventListener('click', resetLookup);
    field('search').addEventListener('click', async function () {
        resetLookup();
        const current = lookupRequest;
        field('search').disabled = true;
        field('lookupStatus').textContent = 'Searching the free vehicle database...';
        try {
            const response = await fetch('/api/cars', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ year: field('year').valueAsNumber, make: field('make').value, model: field('model').value })
            });
            const data = await response.json();
            if (current !== lookupRequest) return;
            if (!response.ok) throw new Error(data.error || 'Search failed.');
            matches = data.cars;
            if (!matches.length) {
                field('lookupStatus').textContent = 'No matches. Try the base model name (for example TT) or enter specs manually.';
                return;
            }
            field('matches').replaceChildren(new Option('Choose a variant', ''));
            matches.forEach((car, index) => field('matches').add(new Option(car.name + (car.variant ? " — " + car.variant : ""), String(index))));
            field('matches').disabled = false;
            field('lookupStatus').textContent = 'Select the correct engine and drivetrain. Fill in any missing specs manually.';
        } catch (error) {
            if (current === lookupRequest) field('lookupStatus').textContent = error.message;
        } finally {
            if (current === lookupRequest) field('search').disabled = false;
        }
    });
    field('matches').addEventListener('change', function () {
        if (this.value === '') return;
        const car = matches[Number(this.value)];
        if (!car) return;
        for (const key of ['name', 'hp', 'torque', 'weight']) field(key).value = car[key] ?? '';
        clearResults();
    });
}
