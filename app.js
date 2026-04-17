document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('start-date').value = today;
});

document.getElementById('calc-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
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

    // Guardar el día de inicio como referencia
    timeline.push({ 
        date: formatDateString(currentDate), 
        type: 'inicio', 
        label: 'Inicio', 
        dayObj: new Date(currentDate) 
    });

    while (businessDaysCount < businessDaysLimit) {
        currentDate.setDate(currentDate.getDate() + 1);
        const dateStr = formatDateString(currentDate);
        const dayOfWeek = currentDate.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; 
        
        const holidayMatch = holidaysData.find(h => h.date === dateStr);
        let isConsideredHoliday = false;
        let holidayName = "";

        if (holidayMatch) {
            const hasMatchingType = holidayMatch.types.some(type => selectedTypes.includes(type));
            if (hasMatchingType) {
                isConsideredHoliday = true;
                holidayName = holidayMatch.localName;
            }
        }

        if (isConsideredHoliday) {
            timeline.push({ date: dateStr, type: 'feriado', label: holidayName, dayObj: new Date(currentDate) });
        } else if (isWeekend) {
            timeline.push({ date: dateStr, type: 'finde', label: 'Fin de Semana', dayObj: new Date(currentDate) });
        } else {
            businessDaysCount++;
            timeline.push({ date: dateStr, type: 'habil', label: `Día #${businessDaysCount}`, dayObj: new Date(currentDate) });
        }
    }

    renderCalendarView(currentDate, timeline);
}

function renderCalendarView(finalDate, timeline) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('final-date-text').textContent = finalDate.toLocaleDateString('es-VE', options);

    const container = document.getElementById('calendar-container');
    container.innerHTML = ''; 

    // Convertir el timeline en un diccionario para búsqueda rápida O(1)
    const timelineDict = {};
    timeline.forEach(item => timelineDict[item.date] = item);

    // Encontrar qué meses abarcan las fechas calculadas
    const startMonthObj = new Date(timeline[0].dayObj.getFullYear(), timeline[0].dayObj.getMonth(), 1);
    const endMonthObj = new Date(timeline[timeline.length - 1].dayObj.getFullYear(), timeline[timeline.length - 1].dayObj.getMonth(), 1);

    let currentMonthObj = new Date(startMonthObj);

    // Iterar por cada mes involucrado
    while (currentMonthObj <= endMonthObj) {
        const year = currentMonthObj.getFullYear();
        const monthIndex = currentMonthObj.getMonth();
        
        const monthDiv = createMonthCalendar(year, monthIndex, timelineDict);
        container.appendChild(monthDiv);

        currentMonthObj.setMonth(currentMonthObj.getMonth() + 1);
    }

    document.getElementById('results').classList.remove('hidden');
}

function createMonthCalendar(year, monthIndex, timelineDict) {
    const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    
    const wrapper = document.createElement('div');
    wrapper.className = 'month-container';

    // Título del mes
    const header = document.createElement('h3');
    header.className = 'month-header';
    header.textContent = `${monthNames[monthIndex]} ${year}`;
    wrapper.appendChild(header);

    // Días de la semana (Dom a Sab)
    const daysHeader = document.createElement('div');
    daysHeader.className = 'days-header';
    ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].forEach(d => {
        const span = document.createElement('span');
        span.textContent = d;
        daysHeader.appendChild(span);
    });
    wrapper.appendChild(daysHeader);

    // Cuadrícula del calendario
    const grid = document.createElement('div');
    grid.className = 'calendar-grid';

    const firstDayOfMonth = new Date(year, monthIndex, 1).getDay(); // 0 (Dom) a 6 (Sab)
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    // Rellenar espacios vacíos antes del día 1
    for (let i = 0; i < firstDayOfMonth; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'calendar-day empty';
        grid.appendChild(emptyCell);
    }

    // Rellenar los días del mes
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayData = timelineDict[dateStr];

        const cell = document.createElement('div');
        cell.className = 'calendar-day';

        const dayNumber = document.createElement('span');
        dayNumber.className = 'day-number';
        dayNumber.textContent = day;
        cell.appendChild(dayNumber);

        if (dayData) {
            cell.classList.add(`day-${dayData.type}`);
            const info = document.createElement('span');
            info.className = 'day-info';
            // Mostrar texto cortado si es muy largo
            info.textContent = dayData.label.length > 15 ? dayData.label.substring(0,12) + '...' : dayData.label;
            info.title = dayData.label; // Tooltip nativo
            cell.appendChild(info);
        }

        grid.appendChild(cell);
    }

    wrapper.appendChild(grid);
    return wrapper;
}