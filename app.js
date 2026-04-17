document.addEventListener('DOMContentLoaded', () => {
    // Setear el input de fecha a hoy por defecto
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('start-date').value = today;
});

document.getElementById('calc-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const startDateInput = document.getElementById('start-date').value;
    const daysToAdd = parseInt(document.getElementById('business-days').value);
    
    // Obtener los tipos de feriados seleccionados (Public siempre va)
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
        // Consumir API para el año de inicio y el año siguiente
        const [holidaysYear1, holidaysYear2] = await Promise.all([
            fetchHolidays(startYear),
            fetchHolidays(startYear + 1)
        ]);

        const allHolidays = [...holidaysYear1, ...holidaysYear2];
        
        calcularPeriodo(startDateInput, daysToAdd, allHolidays, selectedTypes);
    } catch (error) {
        alert("Hubo un error al obtener los feriados. Intenta nuevamente.");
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
    // Formatea un objeto Date a "YYYY-MM-DD" respetando la zona horaria local
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function calcularPeriodo(startDateStr, businessDaysLimit, holidaysData, selectedTypes) {
    // Ajustar la fecha inicial para que no sufra desfases por la zona horaria
    const [year, month, day] = startDateStr.split('-');
    let currentDate = new Date(year, month - 1, day); 
    
    let businessDaysCount = 0;
    const timeline = [];

    // Bucle hasta alcanzar los días hábiles requeridos
    while (businessDaysCount < businessDaysLimit) {
        currentDate.setDate(currentDate.getDate() + 1); // Avanzar un día
        
        const dateStr = formatDateString(currentDate);
        const dayOfWeek = currentDate.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // 0 = Dom, 6 = Sab
        
        // Buscar si la fecha actual coincide con algún feriado en la API
        const holidayMatch = holidaysData.find(h => h.date === dateStr);
        
        // Verificar si el feriado encontrado coincide con los tipos seleccionados
        let isConsideredHoliday = false;
        let holidayName = "";

        if (holidayMatch) {
            // Un feriado puede tener múltiples "types". Comprobamos si hay intersección.
            const hasMatchingType = holidayMatch.types.some(type => selectedTypes.includes(type));
            if (hasMatchingType) {
                isConsideredHoliday = true;
                holidayName = holidayMatch.localName;
            }
        }

        // Determinar estado y guardar para el historial visual
        if (isConsideredHoliday) {
            timeline.push({ date: dateStr, type: 'feriado', label: `Feriado: ${holidayName}` });
        } else if (isWeekend) {
            timeline.push({ date: dateStr, type: 'finde', label: 'Fin de Semana' });
        } else {
            businessDaysCount++;
            timeline.push({ date: dateStr, type: 'habil', label: `Día Hábil #${businessDaysCount}` });
        }
    }

    renderResults(currentDate, timeline);
}

function renderResults(finalDate, timeline) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('final-date-text').textContent = finalDate.toLocaleDateString('es-VE', options);

    const daysList = document.getElementById('days-list');
    daysList.innerHTML = ''; // Limpiar resultados anteriores

    timeline.forEach(item => {
        const div = document.createElement('div');
        div.className = `day-item day-${item.type}`;
        
        // Dar formato a la fecha para la lista
        const [y, m, d] = item.date.split('-');
        const visualDate = new Date(y, m - 1, d).toLocaleDateString('es-VE');

        div.innerHTML = `<span>${visualDate}</span> <span>${item.label}</span>`;
        daysList.appendChild(div);
    });

    document.getElementById('results').classList.remove('hidden');
}