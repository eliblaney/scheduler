let ERROR_TOOSMALL = "Input is too short";
let ERROR_TOOLONG = "Input is too long";
let ERROR_EXISTS = "Event already exists";
let ERROR_UNASSIGNED = "Could not assign a date for event: ";

let events = [];
let optimizedEvents = [];

let dateToString = function(date, offsetSign = -1) {
    const offset = date.getTimezoneOffset()
    date = new Date(date.getTime() + offsetSign * (offset*60*1000))
    return date.toISOString().split('T')[0]
}
let today = new Date();
let todayString = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

let createCalendar = function() {
    let e = optimizeEvents();
    let et = transformCalendarEvents(e);
    $("#calendar").show();
    var calendarEl = document.getElementById('calendar');
    var calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',
        duration: { months: 4 },
        events: et
    });
    calendar.render();
}

let transformCalendarEvents = function(events) {
    return events.map(event => {
        return {
            title: event.name,
            start: event.date.toISOString().split('T')[0],
            end: event.date.toISOString().split('T')[0],
            allDay: true
        }
    })
}

let optimizeEvent = function(event, usedDates) {
    let optimalDate = null;
    let minDistance = Infinity;
    event.dates.forEach(date => {
        let dateStr = date.toISOString().split('T')[0];
        if (!usedDates.has(dateStr)) {
            let distance = Math.abs((date - today) / (1000 * 60 * 60 * 24));
            if (distance < minDistance) {
                minDistance = distance;
                optimalDate = date;
            }
        }
    });
    return optimalDate;
}

let optimizeEvents = function() {
    $("#error").hide();
    optimizedEvents = [];
    let usedDates = new Set();
    events.forEach(event => {
        let optimalDate = optimizeEvent(event, usedDates);
        if (optimalDate) {
            usedDates.add(optimalDate.toISOString().split('T')[0]);
            optimizedEvents.push({name: event.name, date: optimalDate});
        } else {
            event.dates.forEach(possibleDate => {
                let unoptimizedEvent = optimizedEvents.find(e => e.date.getTime() === possibleDate.getTime());
                let oldEvent = events.find(e => e.name === (unoptimizedEvent ? unoptimizedEvent.name : null));
                if (oldEvent) {
                    let newOptimalDate = optimizeEvent(oldEvent, usedDates);
                    if (newOptimalDate) {
                        usedDates.add(newOptimalDate.toISOString().split('T')[0]);
                        unoptimizedEvent.date = newOptimalDate;
                        usedDates.add(possibleDate.toISOString().split('T')[0]);
                        optimizedEvents.push({name: event.name, date: possibleDate});
                    } else {
                        $("#error").text(ERROR_UNASSIGNED + event.name).show();
                    }
                }
            });
        }
    });
    optimizedEvents.sort((a, b) => a.date - b.date);
    return optimizedEvents;
}

let loadEvents = function() {
    let storedEvents = localStorage.getItem("events");
    if (storedEvents) {
        events = JSON.parse(storedEvents);
        events.forEach(event => {
            event.dates = event.dates.map(d => new Date(d));
        });
        updateEvents();
    }
}

let saveEvents = function() {
    localStorage.setItem("events", JSON.stringify(events));
}

let addDate = function(id, date) {
    if (id < 0 || id >= events.length) {
        return;
    }
    events[id].dates = events[id].dates.filter(d => d.getTime() !== date.getTime());
    events[id].dates.push(date);
    saveEvents();
}

let renderDates = function(event, index) {
    let eventDates = $("<div>").addClass("event-dates").attr("id", "event-dates-" + index);
    event.dates.forEach(function(date) {
        let dateElem = $("<div>").addClass("event-date").text(`${date.getUTCMonth()+1}/${date.getUTCDate()}/${date.getUTCFullYear()}`);
        /*
        dateElem.on("click", function() {
            events[index].dates = events[index].dates.filter(d => d.getTime() !== date.getTime());
            let datesElem = $(this);
            datesElem.remove();
            updateEvents();
        });
        */
        eventDates.append(dateElem);
    });
    return eventDates;
}


let updateEvents = function() {
    $("#event-list").empty();
    if(events.length === 0) {
        $("#no-events").show();
        $("#calendar").hide();
        return;
    }
    $("#no-events").hide();

    events.forEach(function(event, index) {
        let eventElem = $("<div>").addClass("event-item").attr("id", "event-" + index);
        let eventName = $("<div>").addClass("event-name").text(event.name);

        let eventDates = renderDates(event, index);

        let newDateContainer = $("<div>").addClass("new-date-container");
        let newDateInput = $("<button>").addClass("new-date-input").attr("id", "new-date-input-" + index).text("Set dates");

        newDateInput.ready(function() {
            new Datepicker("#new-date-input-" + index, {
                multiple: true,
                onChange: dates => {
                    if (dates && dates.length) {
                        event.dates = dates;
                        saveEvents();
                        let el = renderDates(event, index);
                        $("#event-dates-" + index).replaceWith(el);
                        createCalendar();
                    }
                }
            });
        });
        newDateContainer.append(newDateInput);

        let deleteBtn = $("<button>").text("Delete event").addClass("delete-event-btn");
        deleteBtn.on("click", function() {
            if(confirm("Are you sure you want to delete this event?")) {
                events.splice(index, 1);
                saveEvents();
                updateEvents();
            }
        });

        let eventSettings = $("<div>").addClass("event-settings");
        eventSettings.append(newDateContainer).append(deleteBtn);
        eventElem.append(eventName).append(eventDates).append(eventSettings);
        $("#event-list").append(eventElem);
    });

    createCalendar();
}

let addEvent = function(val) {
    if (val.length < 3) {
        $("#error").text(ERROR_TOOSMALL).show();
        return
    }
    if (val.length > 32) {
        $("#error").text(ERROR_TOOLONG).show();
        return
    }
    if (events.find(e => e.name.toLowerCase() === val.toLowerCase())) {
        $("#error").text(ERROR_EXISTS).show();
        return;
    }
    $("#error").hide();
    $("#event-input").val("");
    events.push({name: val, dates: []});
    updateEvents();
    $("#no-events").hide();
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth'  })
}


$(document).ready(function() {
    $("#error").hide();
    loadEvents();

    $("#add-event-btn").on("click", function() {
        let query = $("#event-input").val();
        addEvent(query);
    })

    $("#event-input").on("keydown", function(e) {
        if (e.keyCode === 13) {
            let query = $(this).val();
            addEvent(query);
        }
    })
})
