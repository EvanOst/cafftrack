/* Shared date, data, migration and onboarding functions. */
const V15_COLORS = Object.freeze({blue:'#659fcb',purple:'#a282d2',pink:'#e39ac2',teal:'#59abb0',coral:'#e39b86',gold:'#caa45b'});

function v15ClockText(slot){
    slot=Math.max(0,Math.min(47,Number(slot)||0));
    const h=Math.floor(slot/2),m=slot%2? '30':'00';
    return `${h%12||12}:${m} ${h<12?'AM':'PM'}`;
}

function v15LegacySlot(entry){
    const t=String(entry?.timeOfDay||'').toLowerCase();
    return t==='morning'?18:t==='afternoon'?26:t==='night'?34:null;
}

function v15EntrySlot(entry){
    if(Number.isInteger(entry?.timeSlot)&&entry.timeSlot>=0&&entry.timeSlot<=47)return entry.timeSlot;
    return v15LegacySlot(entry);
}

function v15Period(slot){const h=Math.floor(slot/2);return h<12?'morning':h<18?'afternoon':'night';}

const CAFFTRACK_DEVELOPER_TOOLS = false;

const MAX_CAFFEINE_PER_DRINK = 999;

let booting = true;

let data;

let devDate = null;

function loadData() {
    return CTBackup.load() || {days:{},commitment:null,myDrinks:[]};
}

function saveData() {
    if (!booting) CTBackup.save(data);
}

function appDate() {
    return devDate
        ? new Date(devDate)
        : new Date();
}

function dateKey(date) {
    const y = date.getFullYear();

    const m = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const d = String(
        date.getDate()
    ).padStart(2, "0");

    return `${y}-${m}-${d}`;
}

function getDay(offset = 0) {
    const date = appDate();

    date.setDate(
        date.getDate() + offset
    );

    return date;
}

function getDayData(
    key = dateKey(appDate())
) {
    if (!data.days[key]) {
        data.days[key] = {
            caffeine: 0,
            drinks: 0,
            entries: []
        };
    }

    if (!Array.isArray(data.days[key].entries)) {
        data.days[key].entries = [];
    }

    return data.days[key];
}

function hasCommitted() {
    return !!data.commitment;
}

function commitmentDate() {
    if (!data.commitment) {
        return null;
    }

    return new Date(
        data.commitment + "T00:00:00"
    );
}

function closeCommitment() {
    const screen =
        document.getElementById(
            "commitmentScreen"
        );

    if (screen) {
        screen.classList.add("hidden");
    }
}

function showCommitment() {
    if (hasCommitted()) {
        closeCommitment();
        return;
    }

    const screen =
        document.getElementById(
            "commitmentScreen"
        );

    if (screen) {
        screen.classList.remove("hidden");
    }
}

function freeDays() {
    if (!hasCommitted()) {
        return 0;
    }

    const start =
        commitmentDate();

    const end =
        new Date(appDate());

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    let total = 0;

    const cursor =
        new Date(start);

    while (cursor <= end) {
        const key =
            dateKey(cursor);

        const caffeine =
            Number(
                data.days[key]?.caffeine ||
                0
            );

        if (caffeine === 0) {
            total++;
        }

        cursor.setDate(
            cursor.getDate() + 1
        );
    }

    return total;
}

function caffeineFreeStreak() {
    if (!hasCommitted()) {
        return 0;
    }

    let streak = 0;

    const date =
        new Date(appDate());

    const start =
        commitmentDate();

    date.setHours(0, 0, 0, 0);
    start.setHours(0, 0, 0, 0);

    while (date >= start) {
        const key =
            dateKey(date);

        const day =
            data.days[key];

        if (
            day &&
            Number(day.caffeine) > 0
        ) {
            break;
        }

        streak++;

        date.setDate(
            date.getDate() - 1
        );
    }

    return streak;
}

function bestStreak() {
    if (!hasCommitted()) {
        return 0;
    }

    const start =
        commitmentDate();

    const end =
        new Date(appDate());

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    let current = 0;
    let best = 0;

    const cursor =
        new Date(start);

    while (cursor <= end) {
        const key =
            dateKey(cursor);

        const caffeine =
            Number(
                data.days[key]?.caffeine ||
                0
            );

        if (caffeine === 0) {
            current++;
            best =
                Math.max(
                    best,
                    current
                );
        }

        else {
            current = 0;
        }

        cursor.setDate(
            cursor.getDate() + 1
        );
    }

    return best;
}

function sevenDayTotal() {
    let total = 0;

    for (let i = -6; i <= 0; i++) {
        const key =
            dateKey(
                getDay(i)
            );

        total +=
            Number(
                data.days[key]?.caffeine ||
                0
            );
    }

    return total;
}

function previousSevenDayTotal() {
    let total = 0;

    for (let i = -13; i <= -7; i++) {
        const key =
            dateKey(
                getDay(i)
            );

        total +=
            Number(
                data.days[key]?.caffeine ||
                0
            );
    }

    return total;
}

function weeklyAverage() {
    return Math.round(
        sevenDayTotal() / 7
    );
}

function validTrackingDate(key) {
    return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) &&
      key >= '1900-01-01' && key <= dateKey(appDate()) &&
      dateKey(new Date(key+'T12:00:00')) === key;
}

function inferredTrackingStart() {
    const actual = Object.entries(data.days || {}).filter(([key,day]) =>
      validTrackingDate(key) && (day.entries?.length || Number(day.caffeine)>0 || Number(day.drinks)>0)).map(([key])=>key);
    const first = [data.commitment,...actual].filter(validTrackingDate).sort()[0] || dateKey(appDate());
    return new Date(first+'T00:00:00');
}

function historyTrackingStart() {
    const override = data.ct2?.trackingStart;
    return CAFFTRACK_DEVELOPER_TOOLS && validTrackingDate(override) ? new Date(override+'T00:00:00') : inferredTrackingStart();
}

function historyDaysSinceCommitment() {
    const first = historyTrackingStart(), now = appDate();
    const utcDay = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.max(0, Math.floor((utcDay(now) - utcDay(first)) / 86400000));
}

function saveName(name) {
    data.ct2 = {...data.ct2, profileName:name.trim()};
    if (hasCommitted()) saveData();
}

function toggleOnboardingGoal() {
    const mode = document.querySelector('input[name="onboardGoal"]:checked')?.value || 'track';
    const extra = document.getElementById('ct7-goal-fields');
    const amount = document.getElementById('onboardGoalAmount');
    if (extra) extra.hidden = mode !== 'limit';
    if (amount) amount.required = mode === 'limit';
    document.getElementById('ct7-validation')?.replaceChildren();
}

function commitWithName() {
    const input = document.getElementById('commitmentName');
    const name = input?.value?.trim() || '';
    const error = document.getElementById('ct7-validation');
    if (!name) {
        if (error) error.textContent = 'Please enter your name.';
        input?.focus();
        return;
    }

    const mode = document.querySelector('input[name="onboardGoal"]:checked')?.value || 'track';
    const amountInput = document.getElementById('onboardGoalAmount');
    let goal = null;
    if (mode === 'limit') {
        const raw = amountInput?.value?.trim() || '';
        goal = Number(raw);
        if (!raw || !Number.isInteger(goal) || goal < 0 || goal > 9999) {
            if (error) error.textContent = 'Enter a daily limit between 0 and 9,999 mg.';
            amountInput?.focus();
            return;
        }
    }

    // First-launch preferences use the CaffTrack 2.0 data model.
    // Never clear historical drinks, colors, goals, or other user preferences.
    const prefs = data.ct2 && typeof data.ct2 === 'object' ? data.ct2 : {};
    const day = dateKey(new Date());
    const existingEvents = Array.isArray(prefs.goalEvents) ? prefs.goalEvents : [];
    const goalEvents = existingEvents.filter(event => event?.date !== day);
    goalEvents.push({ date: day, goal });
    data.ct2 = { ...prefs, goal, goalEvents, goalPromptSeen: true };

    data.ct2.profileName = name;
    data.commitment = day;
    saveData();
    closeCommitment();
    return true;
}

function normalizeData() {
    if (
        !data ||
        typeof data !== "object"
    ) {
        data = {
            days: {},
            commitment: null,
            myDrinks: []
        };
    }

    if (!Array.isArray(data.myDrinks)) {
        data.myDrinks = [];
    }

    if (
        !data.days ||
        typeof data.days !== "object"
    ) {
        data.days = {};
    }

    if (
        !Object.prototype
            .hasOwnProperty
            .call(
                data,
                "commitment"
            )
    ) {
        data.commitment = null;
    }

    Object.keys(data.days)
        .forEach(key => {
            const day =
                data.days[key];

            if (
                !day ||
                typeof day !== "object"
            ) {
                data.days[key] = {
                    caffeine: 0,
                    drinks: 0,
                    entries: []
                };

                return;
            }

            if (
                !Array.isArray(
                    day.entries
                )
            ) {
                day.entries = [];
            }

            day.entries.forEach(
                entry => {
                    if (!entry.id) {
                        entry.id =
                            Date.now()
                                .toString() +
                            Math.random();
                    }

                    entry.name =
                        String(
                            entry.name ||
                            "Caffeine"
                        );

                    entry.amount =
                        Number(
                            entry.amount ||
                            0
                        );

                    if (
                        ![
                            "morning",
                            "afternoon",
                            "night"
                        ].includes(
                            entry.timeOfDay
                        )
                    ) {
                        delete entry.timeOfDay;
                    }
                }
            );

            if (
                day.entries.length > 0
            ) {
                day.caffeine =
                    day.entries.reduce(
                        (
                            total,
                            entry
                        ) =>
                            total +
                            Number(
                                entry.amount ||
                                0
                            ),
                        0
                    );

                day.drinks =
                    day.entries.length;
            }

            else {
                day.caffeine =
                    Number(
                        day.caffeine ||
                        0
                    );

                day.drinks =
                    Number(
                        day.drinks ||
                        0
                    );
            }
        });
}

function getMyDrinks() {
    if (!Array.isArray(data.myDrinks)) {
        data.myDrinks = [];
    }

    return data.myDrinks;
}

function addHistoryDrinksToMyDrinks() {
    if (data.historyDrinksMigrated) {
        return;
    }

    const drinks = getMyDrinks();

    const existingNames =
        new Set(
            drinks.map(drink =>
                normalizeDrinkName(drink.name)
            )
        );

    const historyDrinks = new Map();

    Object.entries(data.days || {})
        .sort(([a], [b]) => b.localeCompare(a))
        .forEach(([dayKey, day]) => {
            if (!Array.isArray(day.entries)) {
                return;
            }

            [...day.entries]
                .reverse()
                .forEach(entry => {
                    const name =
                        String(entry.name || "").trim();

                    const normalized =
                        normalizeDrinkName(name);

                    const amount =
                        Number(entry.amount);

                    if (
                        !normalized ||
                        historyDrinks.has(normalized) ||
                        !Number.isInteger(amount) ||
                        amount < 1 ||
                        amount > MAX_CAFFEINE_PER_DRINK
                    ) {
                        return;
                    }

                    historyDrinks.set(
                        normalized,
                        {
                            name,
                            amount
                        }
                    );
                });
        });

    let added = false;

    historyDrinks.forEach(
        (drink, normalized) => {
            if (existingNames.has(normalized)) {
                return;
            }

            drinks.push({
                id:
                    Date.now().toString() +
                    Math.random(),

                name:
                    drink.name,

                amount:
                    drink.amount,

                createdAt:
                    Date.now()
            });

            existingNames.add(normalized);
            added = true;
        }
    );

    data.historyDrinksMigrated = true;

saveData();
}

function normalizeDrinkName(name) {
    return String(name || "")
        .trim()
        .toLowerCase();
}

function registerServiceWorker() {
    if (
        "serviceWorker" in navigator &&
        location.protocol !== "file:"
    ) {
        window.addEventListener(
            "load",
            () => {
                navigator.serviceWorker
                    .register(
                        "./service-worker.js",
                        { updateViaCache: "none" }
                    )
                    .catch(error => {
                        console.error(
                            "Service worker registration failed.",
                            error
                        );
                    });
            }
        );
    }
}

document.addEventListener("DOMContentLoaded", registerServiceWorker);
