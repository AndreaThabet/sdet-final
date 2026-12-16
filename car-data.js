const fs = require('node:fs/promises');
const path = require('node:path');
const DATA_URL = 'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/csv/engines.csv';
const DATA_FILE = path.join(__dirname, 'data', 'engines.csv');
let cachedRows;
let pending;

// Read CSV, including quoted fields containing commas or line breaks.
function parseCsv(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') {
            if (quoted && text[i + 1] === '"') { field += '"'; i++; }
            else quoted = !quoted;
        } else if (c === ',' && !quoted) {
            row.push(field); field = '';
        } else if ((c === '\n' || c === '\r') && !quoted) {
            if (c === '\r' && text[i + 1] === '\n') i++;
            row.push(field);
            if (row.some(value => value !== '')) rows.push(row);
            row = []; field = '';
        } else field += c;
    }
    if (quoted) throw new Error('Invalid CSV data');
    if (row.length || field) rows.push([...row, field]);
    const headers = rows.shift()?.map(s => s.replace(/^\uFEFF/, '').trim()) || [];
    const required = ['make', 'model', 'generation', 'gen_year_start', 'gen_year_end', 'engine_label', 'power_hp', 'torque_nm', 'curb_weight_kg'];
    if (!required.every(key => headers.includes(key))) throw new Error('Unexpected vehicle database format');
    return rows.filter(row => row.length === headers.length).map(row => Object.fromEntries(headers.map((key, i) => [key, row[i]])));
}

// Prefer a downloaded local copy. Otherwise load the public GitHub CSV once.
async function loadRows() {
    if (cachedRows) return cachedRows;
    if (!pending) pending = (async () => {
        let text;
        try { text = await fs.readFile(DATA_FILE, 'utf8'); }
        catch (error) {
            if (error.code !== 'ENOENT') throw error;
            const response = await fetch(DATA_URL, { signal: AbortSignal.timeout(20000) });
            if (!response.ok) throw new Error('GitHub returned ' + response.status);
            text = await response.text();
        }
        const rows = parseCsv(text);
        if (!rows.length) throw new Error('Vehicle database is empty');
        cachedRows = rows;
        return rows;
    })().finally(() => { pending = undefined; });
    return pending;
}

function normalize(value) {
    return String(value || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
}
function validateSearch(search) {
    return !!search && Number.isInteger(search.year) && search.year >= 1900 && search.year <= 2100 &&
        ['make', 'model'].every(key => typeof search[key] === 'string' && search[key].length <= 60 && normalize(search[key]).length > 0);
}
function positive(value, factor = 1) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.round(number * factor * 10) / 10 : null;
}
function searchRows(rows, search) {
    const make = normalize(search.make), model = normalize(search.model);
    const candidates = rows.filter(row => {
        if (normalize(row.make) !== make && normalize(row.make_group) !== make) return false;
        const start = Number(row.gen_year_start);
        const end = row.gen_year_end?.trim() ? Number(row.gen_year_end) : Infinity;
        return start > 0 && search.year >= start && search.year <= end;
    });
    const exact = candidates.filter(row => normalize(row.model) === model);
    const matches = exact.length ? exact : candidates.filter(row =>
        normalize(row.model).includes(model) || normalize(row.generation).includes(model) || normalize(row.engine_label).includes(model));
    return matches.slice(0, 150).map(row => ({
        name: `${search.year} ${row.make} ${row.model}`.slice(0, 80),
        variant: [row.generation, row.engine_label, row.transmission, row.drivetrain].filter(Boolean).join(' — '),
        hp: positive(row.power_hp), // HP as recorded by source; check regional rating convention.
        torque: positive(row.torque_nm, 0.737562149), // Nm to lb-ft
        weight: positive(row.curb_weight_kg, 2.204622622) // kg to lb
    }));
}
async function lookupCars(search) {
    return { cars: searchRows(await loadRows(), search), source: 'vehicle-makes-models' };
}
module.exports = { parseCsv, searchRows, validateSearch, lookupCars, DATA_URL, DATA_FILE };
