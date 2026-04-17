document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('start-date').value = today;

    // Listener para cerrar el panel lateral
    document.getElementById('close-card').addEventListener('click', cerrarPanelLateral);
});

document.getElementById('calc-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    cerrarPanelLateral(); // Cerrar el panel si se calcula de nuevo
    
    const startDateInput = document.getElementById('start-date').value;
    const daysToAdd = parseInt(document.getElementById('business-days').value);
    
    const selectedTypes = ['Public'];
    document.querySelectorAll('.checkbox-group input:checked').forEach(cb => {
        if (cb.value !== 'Public') selectedTypes.push(cb.value);
    });

    const submitBtn = document.getElementById('submit-btn');
    const loadingDiv = document.getElementById('loading');
    const resultsDiv = document.getElementById('results');

    submitBtn.disabled = true;
    loadingDiv.classList.remove('hidden');
    resultsDiv.classList.add('hidden');

    try {
        const startYear = new Date(startDateInput).getFullYear();
        const [holidaysYear1, holidaysYear2] = await Promise.all([
            fetchHolidays(startYear),
            fetchHolidays(startYear + 1)
        ]);

        const allHolidays = [...holidaysYear1, ...holidaysYear2];
        calcularPeriodo(startDateInput, daysToAdd, allHolidays, selectedTypes);
    } catch (error) {
        alert("Hubo un error al obtener los feriados.");
        console.error(error);
    } finally {
        submitBtn.disabled = false;
        loadingDiv.classList.add('hidden');
    }
});

async function fetchHolidays(year) {
    const response = await fetch(`https://date.nager.at/api/v3/publicholidays/${year}/VE`);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    return await response.json();
}

function formatDateString(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function calcularPeriodo(startDateStr, businessDaysLimit, holidaysData, selectedTypes) {
    const [year, month, day] = startDateStr.split('-');
    let currentDate = new Date(year, month - 1, day); 
    
    let businessDaysCount = 0;
    const timeline = [];

    timeline.push({ 
        date: formatDateString(currentDate), 
        type: 'inicio', 
        label: 'Día de Inicio', 
        dayObj: new Date(currentDate) 
    });

    while (businessDaysCount < businessDaysLimit) {
        currentDate.setDate(currentDate.getDate() + 1);
        const dateStr = formatDateString(currentDate);
        const dayOfWeek = currentDate.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; 
        
        const holidayMatch = holidaysData.find(h => h.date === dateStr);
        let isConsideredHoliday = false;

        if (holidayMatch) {
            const hasMatchingType = holidayMatch.types.some(type => selectedTypes.includes(type));
            if (hasMatchingType) {
                isConsideredHoliday = true;
            }
        }

        if (isConsideredHoliday) {
            timeline.push({ date: dateStr, type: 'feriado', label: holidayMatch.localName, dayObj: new Date(currentDate) });
        } else if (isWeekend) {
            timeline.push({ date: dateStr, type: 'finde', label: 'Fin de Semana', dayObj: new Date(currentDate) });
        } else {
            businessDaysCount++;
            timeline.push({ date: dateStr, type: 'habil', label: `Día Hábil #${businessDaysCount}`, dayObj: new Date(currentDate) });
        }
    }

    // PASAMOS holidaysData al render para poder identificar eventos no seleccionados
    renderCalendarView(currentDate, timeline, holidaysData);
}

function renderCalendarView(finalDate, timeline, holidaysData) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('final-date-text').textContent = finalDate.toLocaleDateString('es-VE', options);

    const container = document.getElementById('calendar-container');
    container.innerHTML = ''; 

    const timelineDict = {};
    timeline.forEach(item => timelineDict[item.date] = item);

    const startMonthObj = new Date(timeline[0].dayObj.getFullYear(), timeline[0].dayObj.getMonth(), 1);
    const endMonthObj = new Date(timeline[timeline.length - 1].dayObj.getFullYear(), timeline[timeline.length - 1].dayObj.getMonth(), 1);

    let currentMonthObj = new Date(startMonthObj);

    while (currentMonthObj <= endMonthObj) {
        const year = currentMonthObj.getFullYear();
        const monthIndex = currentMonthObj.getMonth();
        
        const monthDiv = createMonthCalendar(year, monthIndex, timelineDict, holidaysData);
        container.appendChild(monthDiv);

        currentMonthObj.setMonth(currentMonthObj.getMonth() + 1);
    }

    document.getElementById('results').classList.remove('hidden');
}

function createMonthCalendar(year, monthIndex, timelineDict, holidaysData) {
    const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    
    const wrapper = document.createElement('div');
    wrapper.className = 'month-container';

    const header = document.createElement('h3');
    header.className = 'month-header';
    header.textContent = `${monthNames[monthIndex]} ${year}`;
    wrapper.appendChild(header);

    const daysHeader = document.createElement('div');
    daysHeader.className = 'days-header';
    ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].forEach(d => {
        const span = document.createElement('span');
        span.textContent = d;
        daysHeader.appendChild(span);
    });
    wrapper.appendChild(daysHeader);

    const grid = document.createElement('div');
    grid.className = 'calendar-grid';

    const firstDayOfMonth = new Date(year, monthIndex, 1).getDay(); 
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    for (let i = 0; i < firstDayOfMonth; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'calendar-day empty';
        grid.appendChild(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayData = timelineDict[dateStr];
        const holidayMatch = holidaysData.find(h => h.date === dateStr);

        const cell = document.createElement('div');
        cell.className = 'calendar-day';
        
        const dayNumber = document.createElement('span');
        dayNumber.className = 'day-number';
        dayNumber.textContent = day;
        cell.appendChild(dayNumber);

        // Si hay un evento en la API, independientemente de si es feriado o no
        if (holidayMatch) {
            cell.classList.add('has-event'); // Esto añade el puntito amarillo
        }

        if (dayData) {
            cell.classList.add(`day-${dayData.type}`);
            const info = document.createElement('span');
            info.className = 'day-info';
            info.textContent = dayData.label.length > 15 ? dayData.label.substring(0,12) + '...' : dayData.label;
            cell.appendChild(info);
        }

        // Evento click para abrir el panel lateral
        cell.addEventListener('click', () => {
            // Remover la clase activa de cualquier otro día
            document.querySelectorAll('.calendar-day').forEach(el => el.classList.remove('active-day'));
            cell.classList.add('active-day');
            abrirPanelLateral(dateStr, dayData, holidayMatch);
        });

        grid.appendChild(cell);
    }

    wrapper.appendChild(grid);
    return wrapper;
}

function abrirPanelLateral(dateStr, dayData, holidayMatch) {
    const layout = document.getElementById('app-layout');
    const content = document.getElementById('card-content');
    
    // Formatear la fecha para mostrarla bonita
    const [y, m, d] = dateStr.split('-');
    const dateObj = new Date(y, m - 1, d);
    const dateFormatted = dateObj.toLocaleDateString('es-VE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    let html = `<h3>${dateFormatted}</h3>`;
    
    if (dayData) {
        html += `<span class="badge badge-${dayData.type}">${dayData.label}</span>`;
    } else {
        html += `<span class="badge">Fuera del cálculo</span><p>Este día no forma parte del período de días hábiles calculados.</p>`;
    }

    if (holidayMatch) {
        html += `
        <div class="event-details">
            <h4 style="margin-top: 0;">Evento en el calendario:</h4>
            <p><strong>${holidayMatch.localName}</strong></p>
            <p style="margin-bottom: 0;"><small>Tipo(s): ${holidayMatch.types.join(', ')}</small></p>
            ${dayData && dayData.type !== 'feriado' ? '<p style="color: #666;"><small><em>* Este evento no se configuró como un día no laborable en tu cálculo.</em></small></p>' : ''}
        </div>`;
    } else if (dayData && dayData.type === 'habil') {
        html += `<p>Día laborable regular sin eventos especiales.</p>`;
    }

    content.innerHTML = html;
    
    // Añadir la clase que despliega el menú (y Flexbox empuja el centro)
    layout.classList.add('has-sidebar');
}

function cerrarPanelLateral() {
    const layout = document.getElementById('app-layout');
    layout.classList.remove('has-sidebar');
    document.querySelectorAll('.calendar-day').forEach(el => el.classList.remove('active-day'));
}